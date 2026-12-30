import type {
  GroupRecord,
  GroupTieBreakOverrideRecord,
  MatchDependencyRecord,
  MatchRecord,
  RawTournamentData,
  TeamRecord,
  TournamentRecord,
} from '../shared/tournament-engine';

export async function getActiveTournamentMeta(
  db: D1Database
): Promise<{ id: string; state_version: number; updated_at: string } | null> {
  return db
    .prepare('SELECT id, state_version, updated_at FROM tournaments ORDER BY updated_at DESC LIMIT 1')
    .first<{ id: string; state_version: number; updated_at: string }>();
}

export async function loadRawTournamentData(db: D1Database): Promise<RawTournamentData> {
  const tournament = await db
    .prepare('SELECT * FROM tournaments ORDER BY updated_at DESC LIMIT 1')
    .first<TournamentRecord>();

  if (!tournament) {
    throw new Error('No tournament found in database. Run D1 migrations first.');
  }

  const tournamentId = tournament.id;
  const [gRes, teamRes, mRes, depRes, ovRes] = await db.batch([
    db
      .prepare('SELECT * FROM groups WHERE tournament_id = ? ORDER BY display_order ASC')
      .bind(tournamentId),
    db
      .prepare('SELECT * FROM teams WHERE tournament_id = ? ORDER BY group_id ASC, seed_order ASC')
      .bind(tournamentId),
    db
      .prepare('SELECT * FROM matches WHERE tournament_id = ? ORDER BY display_order ASC')
      .bind(tournamentId),
    db
      .prepare(
        `SELECT md.* FROM match_dependencies md
         INNER JOIN matches m ON m.id = md.match_id
         WHERE m.tournament_id = ?
         ORDER BY md.match_id ASC, md.slot ASC`
      )
      .bind(tournamentId),
    db
      .prepare(
        `SELECT o.* FROM group_tie_break_overrides o
         INNER JOIN groups g ON g.id = o.group_id
         WHERE g.tournament_id = ?`
      )
      .bind(tournamentId),
  ]);

  return {
    tournament,
    groups: gRes.results as unknown as GroupRecord[],
    teams: teamRes.results as unknown as TeamRecord[],
    matches: mRes.results as unknown as MatchRecord[],
    dependencies: depRes.results as unknown as MatchDependencyRecord[],
    tieBreakOverrides: ovRes.results as unknown as GroupTieBreakOverrideRecord[],
  };
}

export function buildTxGuardStatements(
  db: D1Database,
  tournamentId: string,
  expectedStateVersion: number,
  matchLock?: { matchId: string; expectedMatchVersion: number }
): D1PreparedStatement[] {
  if (matchLock) {
    return [
      db
        .prepare(
          `INSERT INTO tx_guard (ok)
           SELECT CASE
             WHEN (SELECT state_version FROM tournaments WHERE id = ?1) = ?2
              AND (SELECT version FROM matches WHERE id = ?3) = ?4
             THEN 1 ELSE 0
           END`
        )
        .bind(
          tournamentId,
          expectedStateVersion,
          matchLock.matchId,
          matchLock.expectedMatchVersion
        ),
      db.prepare('DELETE FROM tx_guard'),
    ];
  }

  return [
    db
      .prepare(
        `INSERT INTO tx_guard (ok)
         SELECT CASE
           WHEN (SELECT state_version FROM tournaments WHERE id = ?1) = ?2
           THEN 1 ELSE 0
         END`
      )
      .bind(tournamentId, expectedStateVersion),
    db.prepare('DELETE FROM tx_guard'),
  ];
}

export function isTxGuardConstraintError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes('tx_guard') || msg.includes('CHECK constraint failed');
}
