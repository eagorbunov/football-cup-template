import type {
  ComputedGroupStandings,
  DownstreamImpactItem,
  FinalPlacementRow,
  MatchDependencyRecord,
  MatchRecord,
  MatchStage,
  TeamRecord,
} from './types';

export interface PropagatedMatchPatch {
  matchId: string;
  team_a_id: string | null;
  team_b_id: string | null;
  needs_review: number;
  review_reason: string | null;
}

export interface BracketEvaluationResult {
  expectedTeams: Map<string, { teamAId: string | null; teamBId: string | null }>;
  patches: PropagatedMatchPatch[];
  downstreamImpacts: DownstreamImpactItem[];
  evaluatedMatches: MatchRecord[];
  finalPlacements: FinalPlacementRow[];
}

const STAGE_ORDER: Record<MatchStage, number> = {
  GROUP: 1,
  QUARTERFINAL: 2,
  SEMIFINAL: 3,
  PLACEMENT: 4,
};

function resolveDependencySlot(
  dep: MatchDependencyRecord,
  standingsByGroup: Map<string, ComputedGroupStandings>,
  matchesById: Map<string, MatchRecord>
): string | null {
  if (dep.source_type === 'GROUP_RANK') {
    if (!dep.source_group_id || !dep.source_rank) return null;
    const gs = standingsByGroup.get(dep.source_group_id);
    if (!gs || !gs.isComplete) return null;

    const isBlockedByTie = gs.unresolvedTies.some(
      (t) => dep.source_rank! >= t.rankStart && dep.source_rank! <= t.rankEnd
    );
    if (isBlockedByTie) return null;

    const row = gs.rows.find((r) => r.position === dep.source_rank && !r.isTiedUnresolved);
    return row ? row.teamId : null;
  }

  if (!dep.source_match_id) return null;
  const src = matchesById.get(dep.source_match_id);
  if (!src) return null;
  if (
    src.status !== 'FINISHED' ||
    src.needs_review === 1 ||
    !src.winner_team_id ||
    !src.team_a_id ||
    !src.team_b_id
  ) {
    return null;
  }

  if (dep.source_type === 'MATCH_WINNER') {
    return src.winner_team_id;
  }

  return src.winner_team_id === src.team_a_id ? src.team_b_id : src.team_a_id;
}

function teamLabel(
  teamId: string | null,
  teamMap: Map<string, TeamRecord>,
  placeholder?: string
): string {
  if (teamId) {
    return teamMap.get(teamId)?.name ?? teamId;
  }
  return placeholder ?? 'TBD';
}

export function evaluateBracketPropagation(
  matches: MatchRecord[],
  dependencies: MatchDependencyRecord[],
  standings: ComputedGroupStandings[],
  teams: TeamRecord[]
): BracketEvaluationResult {
  const standingsByGroup = new Map(standings.map((g) => [g.groupId, g]));
  const teamMap = new Map(teams.map((t) => [t.id, t]));
  const depsByMatch = new Map<string, { A?: MatchDependencyRecord; B?: MatchDependencyRecord }>();

  for (const dep of dependencies) {
    const entry = depsByMatch.get(dep.match_id) ?? {};
    entry[dep.slot] = dep;
    depsByMatch.set(dep.match_id, entry);
  }

  const ordered = [...matches]
    .map((m) => ({ ...m }))
    .sort((a, b) => STAGE_ORDER[a.stage] - STAGE_ORDER[b.stage] || a.display_order - b.display_order);

  const matchesById = new Map(ordered.map((m) => [m.id, m]));
  const expectedTeams = new Map<string, { teamAId: string | null; teamBId: string | null }>();
  const patches: PropagatedMatchPatch[] = [];
  const downstreamImpacts: DownstreamImpactItem[] = [];

  for (const m of ordered) {
    if (m.stage === 'GROUP') {
      expectedTeams.set(m.id, { teamAId: m.team_a_id, teamBId: m.team_b_id });
      continue;
    }

    const matchDeps = depsByMatch.get(m.id);
    const expectedA = matchDeps?.A
      ? resolveDependencySlot(matchDeps.A, standingsByGroup, matchesById)
      : m.team_a_id;
    const expectedB = matchDeps?.B
      ? resolveDependencySlot(matchDeps.B, standingsByGroup, matchesById)
      : m.team_b_id;

    expectedTeams.set(m.id, { teamAId: expectedA, teamBId: expectedB });

    const isUnstarted = m.status === 'UPCOMING' && m.score_a === null && m.score_b === null;

    if (isUnstarted) {
      const changed =
        m.team_a_id !== expectedA ||
        m.team_b_id !== expectedB ||
        m.needs_review !== 0 ||
        m.review_reason !== null;

      m.team_a_id = expectedA;
      m.team_b_id = expectedB;
      m.needs_review = 0;
      m.review_reason = null;

      if (changed) {
        patches.push({
          matchId: m.id,
          team_a_id: expectedA,
          team_b_id: expectedB,
          needs_review: 0,
          review_reason: null,
        });
      }
    } else {
      const teamsStillMatch = m.team_a_id === expectedA && m.team_b_id === expectedB;

      if (teamsStillMatch) {
        if (m.needs_review !== 0 || m.review_reason !== null) {
          m.needs_review = 0;
          m.review_reason = null;
          patches.push({
            matchId: m.id,
            team_a_id: m.team_a_id,
            team_b_id: m.team_b_id,
            needs_review: 0,
            review_reason: null,
          });
        }
      } else {
        const expectedLabel = `${teamLabel(expectedA, teamMap, matchDeps?.A?.placeholder_label)} – ${teamLabel(expectedB, teamMap, matchDeps?.B?.placeholder_label)}`;
        const currentLabel = `${teamLabel(m.team_a_id, teamMap, matchDeps?.A?.placeholder_label)} – ${teamLabel(m.team_b_id, teamMap, matchDeps?.B?.placeholder_label)}`;
        const reason = `${currentLabel} → ${expectedLabel}`;

        downstreamImpacts.push({
          matchId: m.id,
          matchCode: m.code,
          status: m.status,
          currentTeams: currentLabel,
          expectedTeams: expectedLabel,
          currentScore: m.score_a !== null && m.score_b !== null ? `${m.score_a}:${m.score_b}` : null,
        });

        const changed = m.needs_review !== 1 || m.review_reason !== reason;
        m.needs_review = 1;
        m.review_reason = reason;

        if (changed) {
          patches.push({
            matchId: m.id,
            team_a_id: m.team_a_id,
            team_b_id: m.team_b_id,
            needs_review: 1,
            review_reason: reason,
          });
        }
      }
    }
  }

  const evaluatedMatches = [...ordered].sort((a, b) => a.display_order - b.display_order);
  const finalPlacements = computeFinalPlacements(evaluatedMatches, standings, teamMap);

  return {
    expectedTeams,
    patches,
    downstreamImpacts,
    evaluatedMatches,
    finalPlacements,
  };
}

function computeFinalPlacements(
  matches: MatchRecord[],
  standings: ComputedGroupStandings[],
  teamMap: Map<string, TeamRecord>
): FinalPlacementRow[] {
  const placementMatches = matches.filter(
    (m) =>
      m.stage === 'PLACEMENT' &&
      m.placement_winner_rank !== null &&
      m.placement_loser_rank !== null
  );

  // League-only single-group tournament: derive final placements directly from table
  if (placementMatches.length === 0) {
    if (standings.length === 1) {
      const league = standings[0];
      return league.rows.map((row, idx) => {
        const decided = league.isComplete && !row.isTiedUnresolved;
        return {
          place: decided ? row.position : idx + 1,
          teamId: decided ? row.teamId : null,
          teamName: decided ? row.teamName : null,
          sourceLabel: league.groupName,
          isDecided: decided,
        };
      });
    }
    return [];
  }

  const rows: FinalPlacementRow[] = [];

  for (const m of placementMatches) {
    const winnerPlace = m.placement_winner_rank!;
    const loserPlace = m.placement_loser_rank!;
    const valid =
      m.status === 'FINISHED' &&
      m.needs_review === 0 &&
      m.winner_team_id &&
      m.team_a_id &&
      m.team_b_id;

    if (valid) {
      const winnerId = m.winner_team_id!;
      const loserId = winnerId === m.team_a_id ? m.team_b_id! : m.team_a_id!;
      rows.push({
        place: winnerPlace,
        teamId: winnerId,
        teamName: teamMap.get(winnerId)?.name ?? null,
        sourceLabel: m.code,
        isDecided: true,
      });
      rows.push({
        place: loserPlace,
        teamId: loserId,
        teamName: teamMap.get(loserId)?.name ?? null,
        sourceLabel: m.code,
        isDecided: true,
      });
    } else {
      rows.push({
        place: winnerPlace,
        teamId: null,
        teamName: null,
        sourceLabel: m.code,
        isDecided: false,
      });
      rows.push({
        place: loserPlace,
        teamId: null,
        teamName: null,
        sourceLabel: m.code,
        isDecided: false,
      });
    }
  }

  return rows.sort((a, b) => a.place - b.place);
}
