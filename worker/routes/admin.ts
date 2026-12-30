import { Hono } from 'hono';
import { z } from 'zod';
import {
  buildTournamentSnapshot,
  computeGroupStandings,
  parseTournamentConfig,
  shouldClearGroupOverrides,
  validateMatchUpdate,
  type AuditLogRecord,
  type MatchRecord,
} from '../../shared/tournament-engine';
import { requireCoachAuth, requireCsrfHeader } from '../auth';
import {
  buildTxGuardStatements,
  isTxGuardConstraintError,
  loadRawTournamentData,
} from '../db';
import type { Env } from '../env';

export const adminRoutes = new Hono<{ Bindings: Env }>();

adminRoutes.use('*', requireCsrfHeader);
adminRoutes.use('*', requireCoachAuth);

const matchUpdateSchema = z.object({
  status: z.enum(['UPCOMING', 'LIVE', 'FINISHED']),
  scoreA: z.number().int().min(0).max(99).nullable(),
  scoreB: z.number().int().min(0).max(99).nullable(),
  tieBreakMethod: z.enum(['GOLDEN_GOAL', 'ROCK_PAPER_SCISSORS', 'PENALTIES']).nullable().optional(),
  tieBreakWinnerId: z.string().min(1).nullable().optional(),
  expectedVersion: z.number().int().min(1),
  acknowledgeDownstreamImpact: z.boolean().optional(),
});

const resetSyncSchema = z.object({
  expectedVersion: z.number().int().min(1),
});

const groupTieBreakSchema = z.object({
  orderedTeamIds: z.array(z.string().min(1)).min(2).max(10),
  note: z.string().max(200).optional(),
});

const devResetSchema = z.object({
  mode: z.enum(['clean', 'group_complete', 'full_tournament']).default('clean'),
});

const MAX_CAS_RETRIES = 3;

adminRoutes.patch('/matches/:id', async (c) => {
  const matchId = c.req.param('id');

  let rawBody: unknown;
  try {
    rawBody = await c.req.json();
  } catch {
    return c.json({ error: 'Invalid JSON payload.' }, 400);
  }

  const parsed = matchUpdateSchema.safeParse(rawBody);
  if (!parsed.success) {
    return c.json({ error: 'Invalid match input.' }, 400);
  }
  const input = parsed.data;

  for (let attempt = 0; attempt < MAX_CAS_RETRIES; attempt++) {
    const raw = await loadRawTournamentData(c.env.DB);
    const tournamentId = raw.tournament.id;
    const config = parseTournamentConfig(raw.tournament.config_json);
    const currentMatch = raw.matches.find((m) => m.id === matchId);
    if (!currentMatch) {
      return c.json({ error: 'Match not found.' }, 404);
    }

    if (currentMatch.version !== input.expectedVersion) {
      const { snapshot } = buildTournamentSnapshot(raw);
      const freshMatch = snapshot.matches.find((m) => m.id === matchId);
      return c.json(
        {
          code: 'MATCH_VERSION_CONFLICT',
          error: 'Another coach just updated this match. Please load the latest score.',
          currentMatch: freshMatch,
          snapshot,
        },
        409
      );
    }

    const validation = validateMatchUpdate(currentMatch, input, config);
    if (!validation.ok) {
      return c.json({ error: validation.error }, 400);
    }

    const nowIso = new Date().toISOString();
    const updatedMatch: MatchRecord = {
      ...currentMatch,
      status: validation.data.status,
      score_a: validation.data.score_a,
      score_b: validation.data.score_b,
      regular_score_a: validation.data.regular_score_a,
      regular_score_b: validation.data.regular_score_b,
      winner_team_id: validation.data.winner_team_id,
      tie_break_method: validation.data.tie_break_method,
      tie_break_winner_id: validation.data.tie_break_winner_id,
      version: currentMatch.version + 1,
      updated_at: nowIso,
    };

    const nextMatches = raw.matches.map((m) => (m.id === matchId ? updatedMatch : m));

    let groupIdToClearOverrides: string | null = null;
    let nextOverrides = raw.tieBreakOverrides;
    if (currentMatch.stage === 'GROUP' && currentMatch.group_id) {
      const grp = raw.groups.find((g) => g.id === currentMatch.group_id);
      if (grp) {
        const grpTeams = raw.teams.filter((t) => t.group_id === grp.id);
        const grpMatches = nextMatches.filter(
          (m) => m.stage === 'GROUP' && m.group_id === grp.id
        );
        const grpOverrides = raw.tieBreakOverrides.filter((o) => o.group_id === grp.id);
        if (shouldClearGroupOverrides(grp, grpTeams, grpMatches, grpOverrides, config)) {
          groupIdToClearOverrides = grp.id;
          nextOverrides = raw.tieBreakOverrides.filter((o) => o.group_id !== grp.id);
        }
      }
    }

    const simulated = buildTournamentSnapshot({
      ...raw,
      matches: nextMatches,
      tieBreakOverrides: nextOverrides,
    });

    const newlyImpacted = simulated.evaluation.downstreamImpacts.filter(
      (imp) => imp.matchId !== matchId
    );
    if (newlyImpacted.length > 0 && !input.acknowledgeDownstreamImpact) {
      return c.json(
        {
          code: 'DOWNSTREAM_IMPACT_CONFIRMATION_REQUIRED',
          error:
            'This change affects already started or completed knockout matches. Existing scores will not be silently overwritten.',
          impacts: newlyImpacted,
        },
        409
      );
    }

    const targetEvaluated = simulated.evaluation.evaluatedMatches.find((m) => m.id === matchId)!;

    const stmts: D1PreparedStatement[] = [
      ...buildTxGuardStatements(c.env.DB, tournamentId, raw.tournament.state_version, {
        matchId,
        expectedMatchVersion: input.expectedVersion,
      }),
      c.env.DB.prepare(
        `UPDATE matches
         SET status = ?1, score_a = ?2, score_b = ?3, regular_score_a = ?4, regular_score_b = ?5,
             winner_team_id = ?6, tie_break_method = ?7, tie_break_winner_id = ?8,
             needs_review = ?9, review_reason = ?10, version = version + 1, updated_at = ?11
         WHERE id = ?12`
      ).bind(
        updatedMatch.status,
        updatedMatch.score_a,
        updatedMatch.score_b,
        updatedMatch.regular_score_a,
        updatedMatch.regular_score_b,
        updatedMatch.winner_team_id,
        updatedMatch.tie_break_method,
        updatedMatch.tie_break_winner_id,
        targetEvaluated.needs_review,
        targetEvaluated.review_reason,
        nowIso,
        matchId
      ),
    ];

    if (groupIdToClearOverrides) {
      stmts.push(
        c.env.DB.prepare('DELETE FROM group_tie_break_overrides WHERE group_id = ?').bind(
          groupIdToClearOverrides
        )
      );
    }

    for (const patch of simulated.evaluation.patches) {
      if (patch.matchId === matchId) continue;
      stmts.push(
        c.env.DB.prepare(
          `UPDATE matches
           SET team_a_id = ?1, team_b_id = ?2, needs_review = ?3, review_reason = ?4,
               version = version + 1, updated_at = ?5
           WHERE id = ?6`
        ).bind(
          patch.team_a_id,
          patch.team_b_id,
          patch.needs_review,
          patch.review_reason,
          nowIso,
          patch.matchId
        )
      );
    }

    stmts.push(
      c.env.DB.prepare(
        `INSERT INTO audit_logs (tournament_id, entity_type, match_id, action, previous_value, new_value, created_at)
         VALUES (?1, 'MATCH', ?2, ?3, ?4, ?5, ?6)`
      ).bind(
        tournamentId,
        matchId,
        input.status === 'UPCOMING' ? 'CANCEL_RESULT' : 'UPDATE_MATCH',
        JSON.stringify({
          status: currentMatch.status,
          scoreA: currentMatch.score_a,
          scoreB: currentMatch.score_b,
          tieBreakMethod: currentMatch.tie_break_method,
        }),
        JSON.stringify({
          status: updatedMatch.status,
          scoreA: updatedMatch.score_a,
          scoreB: updatedMatch.score_b,
          tieBreakMethod: updatedMatch.tie_break_method,
        }),
        nowIso
      ),
      c.env.DB.prepare(
        'UPDATE tournaments SET state_version = state_version + 1, updated_at = ?1 WHERE id = ?2'
      ).bind(nowIso, tournamentId)
    );

    try {
      await c.env.DB.batch(stmts);
      const freshRaw = await loadRawTournamentData(c.env.DB);
      const { snapshot } = buildTournamentSnapshot(freshRaw);
      return c.json({ snapshot }, 200, { 'Cache-Control': 'no-store' });
    } catch (err) {
      if (isTxGuardConstraintError(err) && attempt < MAX_CAS_RETRIES - 1) continue;
      if (isTxGuardConstraintError(err)) {
        const freshRaw = await loadRawTournamentData(c.env.DB);
        const { snapshot } = buildTournamentSnapshot(freshRaw);
        return c.json(
          {
            code: 'MATCH_VERSION_CONFLICT',
            error: 'Concurrent update detected. Please try again.',
            snapshot,
          },
          409
        );
      }
      throw err;
    }
  }

  return c.json({ error: 'Failed to save match update.' }, 500);
});

adminRoutes.post('/matches/:id/reset-sync', async (c) => {
  const matchId = c.req.param('id');
  let rawBody: unknown;
  try {
    rawBody = await c.req.json();
  } catch {
    return c.json({ error: 'Invalid JSON payload.' }, 400);
  }

  const parsed = resetSyncSchema.safeParse(rawBody);
  if (!parsed.success) return c.json({ error: 'expectedVersion is required.' }, 400);

  for (let attempt = 0; attempt < MAX_CAS_RETRIES; attempt++) {
    const raw = await loadRawTournamentData(c.env.DB);
    const tournamentId = raw.tournament.id;
    const currentMatch = raw.matches.find((m) => m.id === matchId);
    if (!currentMatch) return c.json({ error: 'Match not found.' }, 404);
    if (currentMatch.stage === 'GROUP') {
      return c.json({ error: 'Reset & Sync is only available for knockout matches.' }, 400);
    }
    if (currentMatch.version !== parsed.data.expectedVersion) {
      const { snapshot } = buildTournamentSnapshot(raw);
      return c.json(
        { code: 'MATCH_VERSION_CONFLICT', error: 'Match was updated concurrently.', snapshot },
        409
      );
    }

    const nowIso = new Date().toISOString();
    const resetMatch: MatchRecord = {
      ...currentMatch,
      status: 'UPCOMING',
      score_a: null,
      score_b: null,
      regular_score_a: null,
      regular_score_b: null,
      winner_team_id: null,
      tie_break_method: null,
      tie_break_winner_id: null,
      needs_review: 0,
      review_reason: null,
      updated_at: nowIso,
    };

    const nextMatches = raw.matches.map((m) => (m.id === matchId ? resetMatch : m));
    const simulated = buildTournamentSnapshot({ ...raw, matches: nextMatches });
    const syncedTarget = simulated.evaluation.evaluatedMatches.find((m) => m.id === matchId)!;

    const stmts: D1PreparedStatement[] = [
      ...buildTxGuardStatements(c.env.DB, tournamentId, raw.tournament.state_version, {
        matchId,
        expectedMatchVersion: parsed.data.expectedVersion,
      }),
      c.env.DB.prepare(
        `UPDATE matches
         SET status = 'UPCOMING', team_a_id = ?1, team_b_id = ?2,
             score_a = NULL, score_b = NULL, regular_score_a = NULL, regular_score_b = NULL,
             winner_team_id = NULL, tie_break_method = NULL, tie_break_winner_id = NULL,
             needs_review = 0, review_reason = NULL, version = version + 1, updated_at = ?3
         WHERE id = ?4`
      ).bind(syncedTarget.team_a_id, syncedTarget.team_b_id, nowIso, matchId),
    ];

    for (const patch of simulated.evaluation.patches) {
      if (patch.matchId === matchId) continue;
      stmts.push(
        c.env.DB.prepare(
          `UPDATE matches
           SET team_a_id = ?1, team_b_id = ?2, needs_review = ?3, review_reason = ?4,
               version = version + 1, updated_at = ?5
           WHERE id = ?6`
        ).bind(
          patch.team_a_id,
          patch.team_b_id,
          patch.needs_review,
          patch.review_reason,
          nowIso,
          patch.matchId
        )
      );
    }

    stmts.push(
      c.env.DB.prepare(
        `INSERT INTO audit_logs (tournament_id, entity_type, match_id, action, previous_value, new_value, created_at)
         VALUES (?1, 'MATCH', ?2, 'RESET_AND_SYNC', ?3, ?4, ?5)`
      ).bind(
        tournamentId,
        matchId,
        JSON.stringify({ status: currentMatch.status, scoreA: currentMatch.score_a, scoreB: currentMatch.score_b }),
        JSON.stringify({ status: 'UPCOMING', teamAId: syncedTarget.team_a_id, teamBId: syncedTarget.team_b_id }),
        nowIso
      ),
      c.env.DB.prepare(
        'UPDATE tournaments SET state_version = state_version + 1, updated_at = ?1 WHERE id = ?2'
      ).bind(nowIso, tournamentId)
    );

    try {
      await c.env.DB.batch(stmts);
      const freshRaw = await loadRawTournamentData(c.env.DB);
      const { snapshot } = buildTournamentSnapshot(freshRaw);
      return c.json({ snapshot }, 200, { 'Cache-Control': 'no-store' });
    } catch (err) {
      if (isTxGuardConstraintError(err) && attempt < MAX_CAS_RETRIES - 1) continue;
      throw err;
    }
  }

  return c.json({ error: 'Reset failed.' }, 500);
});

adminRoutes.put('/groups/:groupId/tie-break', async (c) => {
  const groupId = c.req.param('groupId');
  let rawBody: unknown;
  try {
    rawBody = await c.req.json();
  } catch {
    return c.json({ error: 'Invalid JSON payload.' }, 400);
  }

  const parsed = groupTieBreakSchema.safeParse(rawBody);
  if (!parsed.success) return c.json({ error: 'Invalid tie-break ordering.' }, 400);

  for (let attempt = 0; attempt < MAX_CAS_RETRIES; attempt++) {
    const raw = await loadRawTournamentData(c.env.DB);
    const tournamentId = raw.tournament.id;
    const group = raw.groups.find((g) => g.id === groupId);
    if (!group) return c.json({ error: 'Group not found.' }, 404);

    const config = parseTournamentConfig(raw.tournament.config_json);
    const groupTeams = raw.teams.filter((t) => t.group_id === groupId);
    const groupMatches = raw.matches.filter((m) => m.stage === 'GROUP' && m.group_id === groupId);
    const baseStandings = computeGroupStandings(group, groupTeams, groupMatches, [], config);

    if (!baseStandings.isComplete || !baseStandings.hasUnresolvedTie) {
      return c.json({ error: 'No unresolved tie exists in this group.' }, 400);
    }

    const validTeamIds = new Set(groupTeams.map((t) => t.id));
    if (
      new Set(parsed.data.orderedTeamIds).size !== parsed.data.orderedTeamIds.length ||
      parsed.data.orderedTeamIds.some((id) => !validTeamIds.has(id))
    ) {
      return c.json({ error: 'Invalid team selection.' }, 400);
    }

    const nowIso = new Date().toISOString();
    const note = parsed.data.note?.trim() || 'Manual tie-break decision';
    const newGroupOverrides = parsed.data.orderedTeamIds.map((teamId, idx) => ({
      group_id: groupId,
      team_id: teamId,
      manual_priority: idx + 1,
      note,
      updated_at: nowIso,
    }));

    const nextOverrides = [
      ...raw.tieBreakOverrides.filter((o) => o.group_id !== groupId),
      ...newGroupOverrides,
    ];

    const simulated = buildTournamentSnapshot({ ...raw, tieBreakOverrides: nextOverrides });

    const stmts: D1PreparedStatement[] = [
      ...buildTxGuardStatements(c.env.DB, tournamentId, raw.tournament.state_version),
      c.env.DB.prepare('DELETE FROM group_tie_break_overrides WHERE group_id = ?').bind(groupId),
      ...newGroupOverrides.map((ov) =>
        c.env.DB.prepare(
          `INSERT INTO group_tie_break_overrides (group_id, team_id, manual_priority, note, updated_at)
           VALUES (?1, ?2, ?3, ?4, ?5)`
        ).bind(ov.group_id, ov.team_id, ov.manual_priority, ov.note, ov.updated_at)
      ),
    ];

    for (const patch of simulated.evaluation.patches) {
      stmts.push(
        c.env.DB.prepare(
          `UPDATE matches
           SET team_a_id = ?1, team_b_id = ?2, needs_review = ?3, review_reason = ?4,
               version = version + 1, updated_at = ?5
           WHERE id = ?6`
        ).bind(
          patch.team_a_id,
          patch.team_b_id,
          patch.needs_review,
          patch.review_reason,
          nowIso,
          patch.matchId
        )
      );
    }

    stmts.push(
      c.env.DB.prepare(
        `INSERT INTO audit_logs (tournament_id, entity_type, match_id, action, previous_value, new_value, created_at)
         VALUES (?1, 'GROUP_TIE_BREAK', NULL, 'SET_GROUP_TIE_BREAK', ?2, ?3, ?4)`
      ).bind(
        tournamentId,
        JSON.stringify(raw.tieBreakOverrides.filter((o) => o.group_id === groupId)),
        JSON.stringify({ groupId, orderedTeamIds: parsed.data.orderedTeamIds, note }),
        nowIso
      ),
      c.env.DB.prepare(
        'UPDATE tournaments SET state_version = state_version + 1, updated_at = ?1 WHERE id = ?2'
      ).bind(nowIso, tournamentId)
    );

    try {
      await c.env.DB.batch(stmts);
      const freshRaw = await loadRawTournamentData(c.env.DB);
      const { snapshot } = buildTournamentSnapshot(freshRaw);
      return c.json({ snapshot }, 200, { 'Cache-Control': 'no-store' });
    } catch (err) {
      if (isTxGuardConstraintError(err) && attempt < MAX_CAS_RETRIES - 1) continue;
      throw err;
    }
  }

  return c.json({ error: 'Could not save tie-break decision.' }, 500);
});

adminRoutes.get('/audit-logs', async (c) => {
  const raw = await loadRawTournamentData(c.env.DB);
  const res = await c.env.DB.prepare(
    'SELECT * FROM audit_logs WHERE tournament_id = ? ORDER BY id DESC LIMIT 100'
  )
    .bind(raw.tournament.id)
    .all<AuditLogRecord>();

  return c.json({ logs: res.results }, 200, { 'Cache-Control': 'no-store' });
});

// Dev/Testing ONLY: reset or simulate ANY tournament format — returns 404 in production!
adminRoutes.post('/dev/reset', async (c) => {
  if (c.env.ENVIRONMENT === 'production') {
    return c.json({ error: 'Not available in production.' }, 404);
  }

  let body: unknown = {};
  try {
    body = await c.req.json();
  } catch {
    body = {};
  }
  const parsed = devResetSchema.safeParse(body);
  const mode = parsed.success ? parsed.data.mode : 'clean';
  const nowIso = new Date().toISOString();

  const initialRaw = await loadRawTournamentData(c.env.DB);
  const tournamentId = initialRaw.tournament.id;
  const config = parseTournamentConfig(initialRaw.tournament.config_json);

  // Clean reset
  await c.env.DB.batch([
    c.env.DB.prepare('DELETE FROM group_tie_break_overrides'),
    c.env.DB.prepare('DELETE FROM audit_logs WHERE tournament_id = ?').bind(tournamentId),
    c.env.DB.prepare(
      `UPDATE matches
       SET score_a = NULL, score_b = NULL, regular_score_a = NULL, regular_score_b = NULL,
           status = 'UPCOMING', winner_team_id = NULL, tie_break_method = NULL, tie_break_winner_id = NULL,
           needs_review = 0, review_reason = NULL,
           team_a_id = CASE WHEN stage = 'GROUP' THEN team_a_id ELSE NULL END,
           team_b_id = CASE WHEN stage = 'GROUP' THEN team_b_id ELSE NULL END,
           version = version + 1, updated_at = ?1
       WHERE tournament_id = ?2`
    ).bind(nowIso, tournamentId),
    c.env.DB.prepare(
      'UPDATE tournaments SET state_version = state_version + 1, updated_at = ?1 WHERE id = ?2'
    ).bind(nowIso, tournamentId),
  ]);

  if (mode === 'group_complete' || mode === 'full_tournament') {
    const raw = await loadRawTournamentData(c.env.DB);
    // Deterministic realistic scores based on team seed_order so every group resolves cleanly
    const seedByTeam = new Map(raw.teams.map((t) => [t.id, t.seed_order]));
    const updatedMatches = raw.matches.map((m, idx) => {
      if (m.stage !== 'GROUP' || !m.team_a_id || !m.team_b_id) return m;
      const sA = seedByTeam.get(m.team_a_id) ?? 1;
      const sB = seedByTeam.get(m.team_b_id) ?? 2;
      const scoreA = sA < sB ? 3 + (idx % 2) : 1;
      const scoreB = sB < sA ? 3 + (idx % 2) : 1 + (idx % 2);
      const res = validateMatchUpdate(m, { status: 'FINISHED', scoreA, scoreB, expectedVersion: m.version }, config);
      return res.ok ? { ...m, ...res.data } : m;
    });

    const sim = buildTournamentSnapshot({ ...raw, matches: updatedMatches });
    const stmts: D1PreparedStatement[] = sim.evaluation.evaluatedMatches.map((m) =>
      c.env.DB.prepare(
        `UPDATE matches
         SET team_a_id = ?1, team_b_id = ?2, score_a = ?3, score_b = ?4,
             status = ?5, winner_team_id = ?6, version = version + 1, updated_at = ?7
         WHERE id = ?8`
      ).bind(m.team_a_id, m.team_b_id, m.score_a, m.score_b, m.status, m.winner_team_id, nowIso, m.id)
    );
    stmts.push(
      c.env.DB.prepare(
        'UPDATE tournaments SET state_version = state_version + 1, updated_at = ?1 WHERE id = ?2'
      ).bind(nowIso, tournamentId)
    );
    await c.env.DB.batch(stmts);
  }

  if (mode === 'full_tournament') {
    for (const stage of ['QUARTERFINAL', 'SEMIFINAL', 'PLACEMENT'] as const) {
      const raw = await loadRawTournamentData(c.env.DB);
      const stageMatches = raw.matches.filter((m) => m.stage === stage);
      if (stageMatches.length === 0) continue;

      const methods = config.knockoutTieBreakMethods;
      const nextMatches = raw.matches.map((m, idx) => {
        if (m.stage !== stage || !m.team_a_id || !m.team_b_id) return m;
        // Include realistic tie-break examples on every 2nd knockout match
        const useTieBreak = idx % 2 === 1 && methods.length > 0;
        const res = validateMatchUpdate(
          m,
          useTieBreak
            ? {
                status: 'FINISHED',
                scoreA: 2,
                scoreB: 2,
                tieBreakMethod: methods[idx % methods.length],
                tieBreakWinnerId: idx % 4 === 1 ? m.team_a_id : m.team_b_id,
                expectedVersion: m.version,
              }
            : {
                status: 'FINISHED',
                scoreA: 3,
                scoreB: 1,
                expectedVersion: m.version,
              },
          config
        );
        return res.ok ? { ...m, ...res.data } : m;
      });

      const sim = buildTournamentSnapshot({ ...raw, matches: nextMatches });
      const stmts: D1PreparedStatement[] = sim.evaluation.evaluatedMatches.map((m) =>
        c.env.DB.prepare(
          `UPDATE matches
           SET team_a_id = ?1, team_b_id = ?2, score_a = ?3, score_b = ?4,
               regular_score_a = ?5, regular_score_b = ?6, status = ?7,
               winner_team_id = ?8, tie_break_method = ?9, tie_break_winner_id = ?10,
               version = version + 1, updated_at = ?11
           WHERE id = ?12`
        ).bind(
          m.team_a_id,
          m.team_b_id,
          m.score_a,
          m.score_b,
          m.regular_score_a,
          m.regular_score_b,
          m.status,
          m.winner_team_id,
          m.tie_break_method,
          m.tie_break_winner_id,
          nowIso,
          m.id
        )
      );
      stmts.push(
        c.env.DB.prepare(
          'UPDATE tournaments SET state_version = state_version + 1, updated_at = ?1 WHERE id = ?2'
        ).bind(nowIso, tournamentId)
      );
      await c.env.DB.batch(stmts);
    }
  }

  const freshRaw = await loadRawTournamentData(c.env.DB);
  const { snapshot } = buildTournamentSnapshot(freshRaw);
  return c.json({ snapshot }, 200, { 'Cache-Control': 'no-store' });
});
