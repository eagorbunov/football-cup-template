import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildTournamentSnapshot,
  computeScheduleLiveState,
  generateTournamentFromConfig,
  parseTournamentConfig,
  renderSeedSql,
  shouldClearGroupOverrides,
  validateMatchUpdate,
  type GroupTieBreakOverrideRecord,
  type RawTournamentData,
  type TournamentInputConfig,
} from '../index';

function loadConfig(relPath: string): TournamentInputConfig {
  const fullPath = resolve(import.meta.dirname, '../../..', relPath);
  return JSON.parse(readFileSync(fullPath, 'utf8')) as TournamentInputConfig;
}

function toRaw(cfg: TournamentInputConfig): RawTournamentData {
  const seed = generateTournamentFromConfig(cfg);
  return { ...seed, tieBreakOverrides: [] };
}

function playMatch(
  raw: RawTournamentData,
  matchCode: string,
  scoreA: number,
  scoreB: number,
  opts?: {
    status?: 'UPCOMING' | 'LIVE' | 'FINISHED';
    tieBreakMethod?: 'GOLDEN_GOAL' | 'ROCK_PAPER_SCISSORS' | 'PENALTIES' | null;
    tieBreakWinnerId?: string | null;
  }
): RawTournamentData {
  const config = parseTournamentConfig(raw.tournament.config_json);
  const target = raw.matches.find((m) => m.code === matchCode)!;
  const res = validateMatchUpdate(
    target,
    {
      status: opts?.status ?? 'FINISHED',
      scoreA,
      scoreB,
      tieBreakMethod: opts?.tieBreakMethod ?? null,
      tieBreakWinnerId: opts?.tieBreakWinnerId ?? null,
      expectedVersion: target.version,
    },
    config
  );
  if (!res.ok) throw new Error(`Validation failed on ${matchCode}: ${res.error}`);

  const updated = raw.matches.map((m) =>
    m.id === target.id ? { ...m, ...res.data, version: m.version + 1 } : m
  );
  const sim = buildTournamentSnapshot({ ...raw, matches: updated });
  return { ...raw, matches: sim.evaluation.evaluatedMatches };
}

describe('football-cup-template — Multi-Format Tournament Engine', () => {
  it('generates and runs full_8_team_bracket (24 matches, 6 per team, +1 bonus goal)', () => {
    let raw = toRaw(loadConfig('tournament.config.json'));
    expect(raw.groups).toHaveLength(2);
    expect(raw.teams).toHaveLength(8);
    expect(raw.matches).toHaveLength(24);
    expect(renderSeedSql(raw)).toContain('INSERT OR IGNORE INTO matches');

    // Finish all 12 group games with clear rankings
    const groupCodes = raw.matches.filter((m) => m.stage === 'GROUP').map((m) => m.code);
    for (const code of groupCodes) {
      const m = raw.matches.find((x) => x.code === code)!;
      const seedA = raw.teams.find((t) => t.id === m.team_a_id)!.seed_order;
      const seedB = raw.teams.find((t) => t.id === m.team_b_id)!.seed_order;
      raw = playMatch(raw, code, seedA < seedB ? 3 : 1, seedB < seedA ? 3 : 1);
    }

    const afterGroups = buildTournamentSnapshot(raw).snapshot;
    expect(afterGroups.hasKnockoutStage).toBe(true);
    // QF1 = 1A (team_01) vs 4B (team_08)
    const qf1 = afterGroups.matches.find((m) => m.code === 'QF1')!;
    expect([qf1.teamAId, qf1.teamBId]).toEqual(['team_01', 'team_08']);

    // Play QFs (QF2 decided via Golden Goal +1 goal, QF3 via RPS +1 goal)
    raw = playMatch(raw, 'QF1', 2, 0);
    const qf2Pre = raw.matches.find((m) => m.code === 'QF2')!;
    raw = playMatch(raw, 'QF2', 2, 2, {
      tieBreakMethod: 'GOLDEN_GOAL',
      tieBreakWinnerId: qf2Pre.team_a_id,
    });
    const qf3Pre = raw.matches.find((m) => m.code === 'QF3')!;
    raw = playMatch(raw, 'QF3', 1, 1, {
      tieBreakMethod: 'ROCK_PAPER_SCISSORS',
      tieBreakWinnerId: qf3Pre.team_b_id,
    });
    raw = playMatch(raw, 'QF4', 3, 1);

    const qf2After = raw.matches.find((m) => m.code === 'QF2')!;
    expect(qf2After.score_a).toBe(3);
    expect(qf2After.score_b).toBe(2);
    expect(qf2After.regular_score_a).toBe(2);

    // Play Semifinals & Placement matches
    for (const code of ['SF1', 'SF2', 'SF3', 'SF4', 'P5', 'P7', 'P1', 'P3']) {
      raw = playMatch(raw, code, 2, 1);
    }

    const finalSnap = buildTournamentSnapshot(raw).snapshot;
    expect(finalSnap.finalPlacements).toHaveLength(8);
    expect(finalSnap.finalPlacements.every((p) => p.isDecided)).toBe(true);
    for (const team of raw.teams) {
      const played = finalSnap.matches.filter(
        (m) => m.teamAId === team.id || m.teamBId === team.id
      ).length;
      expect(played).toBe(6);
    }
  });

  it('generates and runs league_only (1 group of 6, 15 round-robin matches, no playoffs tab)', () => {
    let raw = toRaw(loadConfig('examples/league-6-teams.config.json'));
    expect(raw.groups).toHaveLength(1);
    expect(raw.teams).toHaveLength(6);
    expect(raw.matches).toHaveLength(15); // 6*5/2 = 15
    expect(raw.dependencies).toHaveLength(0);

    // No team should ever be double-booked within the same round_number
    const rounds = new Map<number, Set<string>>();
    for (const m of raw.matches) {
      const seen = rounds.get(m.round_number) ?? new Set<string>();
      expect(seen.has(m.team_a_id!)).toBe(false);
      expect(seen.has(m.team_b_id!)).toBe(false);
      seen.add(m.team_a_id!);
      seen.add(m.team_b_id!);
      rounds.set(m.round_number, seen);
    }

    for (const m of raw.matches) {
      const seedA = raw.teams.find((t) => t.id === m.team_a_id)!.seed_order;
      const seedB = raw.teams.find((t) => t.id === m.team_b_id)!.seed_order;
      raw = playMatch(raw, m.code, seedA < seedB ? 2 : 0, seedB < seedA ? 2 : 0);
    }

    const snap = buildTournamentSnapshot(raw).snapshot;
    expect(snap.hasKnockoutStage).toBe(false);
    expect(snap.finalPlacements).toHaveLength(6);
    expect(snap.finalPlacements.every((p) => p.isDecided)).toBe(true);
    expect(snap.finalPlacements[0].teamId).toBe('team_01');
  });

  it('generates and runs top4_semifinals (SF + lower placement + Final & 3rd + Penalties)', () => {
    let raw = toRaw(loadConfig('examples/top4-semifinals-8-teams.config.json'));
    const groupMatches = raw.matches.filter((m) => m.stage === 'GROUP');
    for (const m of groupMatches) {
      const seedA = raw.teams.find((t) => t.id === m.team_a_id)!.seed_order;
      const seedB = raw.teams.find((t) => t.id === m.team_b_id)!.seed_order;
      raw = playMatch(raw, m.code, seedA < seedB ? 2 : 0, seedB < seedA ? 2 : 0);
    }

    // SF1 = 1A vs 2B, SF2 = 1B vs 2A
    const sf1 = raw.matches.find((m) => m.code === 'SF1')!;
    expect([sf1.team_a_id, sf1.team_b_id]).toEqual(['team_01', 'team_06']);

    raw = playMatch(raw, 'SF1', 1, 1, {
      tieBreakMethod: 'PENALTIES',
      tieBreakWinnerId: sf1.team_a_id,
    });
    raw = playMatch(raw, 'SF2', 2, 0);
    raw = playMatch(raw, 'P5', 1, 0);
    raw = playMatch(raw, 'P7', 2, 1);
    raw = playMatch(raw, 'P1', 3, 2);
    raw = playMatch(raw, 'P3', 0, 1);

    const snap = buildTournamentSnapshot(raw).snapshot;
    expect(snap.finalPlacements).toHaveLength(8);
    expect(snap.finalPlacements.every((p) => p.isDecided)).toBe(true);
  });

  it('generates and runs direct_placement (2 groups of 3 -> P5, P3, P1)', () => {
    let raw = toRaw(loadConfig('examples/direct-placement-6-teams.config.json'));
    expect(raw.matches.filter((m) => m.stage === 'GROUP')).toHaveLength(6);
    expect(raw.matches.filter((m) => m.stage === 'PLACEMENT')).toHaveLength(3);

    for (const m of raw.matches.filter((x) => x.stage === 'GROUP')) {
      const seedA = raw.teams.find((t) => t.id === m.team_a_id)!.seed_order;
      const seedB = raw.teams.find((t) => t.id === m.team_b_id)!.seed_order;
      raw = playMatch(raw, m.code, seedA < seedB ? 2 : 0, seedB < seedA ? 2 : 0);
    }

    // P1 = 1A (team_01) vs 1B (team_04)
    const p1 = raw.matches.find((m) => m.code === 'P1')!;
    expect([p1.team_a_id, p1.team_b_id]).toEqual(['team_01', 'team_04']);

    for (const code of ['P5', 'P3', 'P1']) {
      raw = playMatch(raw, code, 2, 1);
    }
    const snap = buildTournamentSnapshot(raw).snapshot;
    expect(snap.finalPlacements).toHaveLength(6);
    expect(snap.finalPlacements[0].teamId).toBe('team_01');
  });

  it('supports knockoutTieBreakBonusGoal = 0 without adding +1 goal', () => {
    const cfg = loadConfig('tournament.config.json');
    cfg.rules.knockoutTieBreakBonusGoal = 0;
    const raw = toRaw(cfg);
    const qf1 = { ...raw.matches.find((m) => m.code === 'QF1')!, team_a_id: 'team_01', team_b_id: 'team_08' };
    const runtimeCfg = parseTournamentConfig(raw.tournament.config_json);

    const res = validateMatchUpdate(
      qf1,
      {
        status: 'FINISHED',
        scoreA: 2,
        scoreB: 2,
        tieBreakMethod: 'GOLDEN_GOAL',
        tieBreakWinnerId: 'team_01',
        expectedVersion: 1,
      },
      runtimeCfg
    );
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.score_a).toBe(2);
      expect(res.data.score_b).toBe(2);
      expect(res.data.winner_team_id).toBe('team_01');
    }
  });

  it('never guesses an unbreakable group tie and protects downstream knockout matches on upstream edits', () => {
    let raw = toRaw(loadConfig('tournament.config.json'));
    // Complete deadlock in Group A (all 1:1 draws)
    for (const m of raw.matches.filter((x) => x.group_id === 'grp_a')) {
      raw = playMatch(raw, m.code, 1, 1);
    }

    const deadlocked = buildTournamentSnapshot(raw).snapshot;
    expect(deadlocked.groups[0].hasUnresolvedTie).toBe(true);
    expect(deadlocked.matches.find((m) => m.code === 'QF1')!.teamAId).toBeNull();

    // Apply manual tie-break overrides -> QF1 unlocks
    const overrides: GroupTieBreakOverrideRecord[] = [
      { group_id: 'grp_a', team_id: 'team_04', manual_priority: 1, note: 'RPS', updated_at: '' },
      { group_id: 'grp_a', team_id: 'team_03', manual_priority: 2, note: 'RPS', updated_at: '' },
      { group_id: 'grp_a', team_id: 'team_02', manual_priority: 3, note: 'RPS', updated_at: '' },
      { group_id: 'grp_a', team_id: 'team_01', manual_priority: 4, note: 'RPS', updated_at: '' },
    ];
    const resolved = buildTournamentSnapshot({ ...raw, tieBreakOverrides: overrides });
    expect(resolved.snapshot.groups[0].hasUnresolvedTie).toBe(false);
    expect(resolved.snapshot.matches.find((m) => m.code === 'QF1')!.teamAId).toBe('team_04');

    // Editing a group match invalidates stale overrides
    const edited = playMatch(raw, 'A1', 3, 0);
    const runtimeCfg = parseTournamentConfig(edited.tournament.config_json);
    expect(
      shouldClearGroupOverrides(
        edited.groups[0],
        edited.teams.filter((t) => t.group_id === 'grp_a'),
        edited.matches.filter((m) => m.group_id === 'grp_a'),
        overrides,
        runtimeCfg
      )
    ).toBe(true);

    // Finish Group B & play QF1 + QF2 + SF1, then flip QF1 winner -> SF1 flagged, not overwritten
    for (const m of raw.matches.filter((x) => x.group_id === 'grp_b')) {
      const seedA = raw.teams.find((t) => t.id === m.team_a_id)!.seed_order;
      const seedB = raw.teams.find((t) => t.id === m.team_b_id)!.seed_order;
      raw = playMatch(raw, m.code, seedA < seedB ? 2 : 0, seedB < seedA ? 2 : 0);
    }
    raw = { ...raw, matches: buildTournamentSnapshot({ ...raw, tieBreakOverrides: overrides }).evaluation.evaluatedMatches, tieBreakOverrides: overrides };
    raw = playMatch(raw, 'QF1', 2, 0);
    raw = playMatch(raw, 'QF2', 2, 0);
    raw = playMatch(raw, 'SF1', 4, 1);

    const flipped = playMatch(raw, 'QF1', 0, 2);
    const flippedSnap = buildTournamentSnapshot(flipped).snapshot;
    const sf1 = flippedSnap.matches.find((m) => m.code === 'SF1')!;
    expect(sf1.needsReview).toBe(true);
    expect(sf1.scoreA).toBe(4); // Score preserved, never silently wiped
  });

  it('computes schedule live & post-whistle awaiting-result slots in configured timezone', () => {
    const raw = toRaw(loadConfig('tournament.config.json'));
    const { snapshot } = buildTournamentSnapshot(raw);
    const cfg = snapshot.tournament.config;

    // 14:48 Europe/Berlin on 2026-12-12 (= 13:48 UTC) -> A1 & B1 active
    const liveState = computeScheduleLiveState(
      new Date('2026-12-12T13:48:00Z'),
      '2026-12-12',
      cfg,
      snapshot.matches
    );
    expect(liveState.scheduledLiveMatches.map((m) => m.code)).toEqual(['A1', 'B1']);

    // 14:54 Europe/Berlin -> A1 & B1 pinned as awaitingResultMatches during changeover
    const afterWhistle = computeScheduleLiveState(
      new Date('2026-12-12T13:54:00Z'),
      '2026-12-12',
      cfg,
      snapshot.matches
    );
    expect(afterWhistle.awaitingResultMatches.map((m) => m.code)).toEqual(['A1', 'B1']);
    expect(afterWhistle.isChangeover).toBe(true);
  });
});
