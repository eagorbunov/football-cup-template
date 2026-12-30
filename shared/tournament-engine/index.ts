import { evaluateBracketPropagation } from './bracket';
import { computeGroupStandings } from './standings';
import type {
  ComputedGroupStandings,
  GroupRecord,
  GroupTieBreakOverrideRecord,
  MatchDependencyRecord,
  MatchRecord,
  ResolvedMatchDTO,
  TeamRecord,
  TournamentConfig,
  TournamentRecord,
  TournamentSnapshotDTO,
} from './types';

export * from './types';
export * from './configSchema';
export * from './generator';
export * from './standings';
export * from './bracket';
export * from './validation';
export * from './scheduleClock';

export interface RawTournamentData {
  tournament: TournamentRecord;
  groups: GroupRecord[];
  teams: TeamRecord[];
  matches: MatchRecord[];
  dependencies: MatchDependencyRecord[];
  tieBreakOverrides: GroupTieBreakOverrideRecord[];
}

export function parseTournamentConfig(configJson: string): TournamentConfig {
  return JSON.parse(configJson) as TournamentConfig;
}

export function buildTournamentSnapshot(raw: RawTournamentData): {
  snapshot: TournamentSnapshotDTO;
  standings: ComputedGroupStandings[];
  evaluation: ReturnType<typeof evaluateBracketPropagation>;
} {
  const config = parseTournamentConfig(raw.tournament.config_json);
  const teamMap = new Map(raw.teams.map((t) => [t.id, t]));
  const groupMap = new Map(raw.groups.map((g) => [g.id, g]));
  const depsByMatch = new Map<string, { A?: MatchDependencyRecord; B?: MatchDependencyRecord }>();
  for (const dep of raw.dependencies) {
    const entry = depsByMatch.get(dep.match_id) ?? {};
    entry[dep.slot] = dep;
    depsByMatch.set(dep.match_id, entry);
  }

  const orderedGroups = [...raw.groups].sort((a, b) => a.display_order - b.display_order);
  const standings = orderedGroups.map((group) => {
    const groupTeams = raw.teams.filter((t) => t.group_id === group.id);
    const groupMatches = raw.matches.filter(
      (m) => m.stage === 'GROUP' && m.group_id === group.id
    );
    const overrides = raw.tieBreakOverrides.filter((o) => o.group_id === group.id);
    return computeGroupStandings(group, groupTeams, groupMatches, overrides, config);
  });

  const evaluation = evaluateBracketPropagation(
    raw.matches,
    raw.dependencies,
    standings,
    raw.teams
  );

  const matchesDto: ResolvedMatchDTO[] = evaluation.evaluatedMatches.map((m) => {
    const deps = depsByMatch.get(m.id);
    const expected = evaluation.expectedTeams.get(m.id);
    const teamA = m.team_a_id ? teamMap.get(m.team_a_id) : undefined;
    const teamB = m.team_b_id ? teamMap.get(m.team_b_id) : undefined;
    const winnerTeam = m.winner_team_id ? teamMap.get(m.winner_team_id) : undefined;
    const expTeamA = expected?.teamAId ? teamMap.get(expected.teamAId) : undefined;
    const expTeamB = expected?.teamBId ? teamMap.get(expected.teamBId) : undefined;

    return {
      id: m.id,
      code: m.code,
      stage: m.stage,
      roundNumber: m.round_number,
      groupId: m.group_id,
      groupName: m.group_id ? groupMap.get(m.group_id)?.name ?? null : null,
      placementLabel: m.placement_label,
      placementWinnerRank: m.placement_winner_rank,
      placementLoserRank: m.placement_loser_rank,
      field: m.field,
      scheduledTime: m.scheduled_time,
      scheduledEndTime: m.scheduled_end_time,
      displayOrder: m.display_order,
      teamAId: m.team_a_id,
      teamBId: m.team_b_id,
      teamAName: teamA?.name ?? null,
      teamBName: teamB?.name ?? null,
      teamAShortName: teamA?.short_name ?? null,
      teamBShortName: teamB?.short_name ?? null,
      placeholderA: deps?.A?.placeholder_label ?? null,
      placeholderB: deps?.B?.placeholder_label ?? null,
      scoreA: m.score_a,
      scoreB: m.score_b,
      regularScoreA: m.regular_score_a,
      regularScoreB: m.regular_score_b,
      status: m.status,
      winnerTeamId: m.winner_team_id,
      winnerTeamName: winnerTeam?.name ?? null,
      tieBreakMethod: m.tie_break_method,
      tieBreakWinnerId: m.tie_break_winner_id,
      needsReview: m.needs_review === 1,
      reviewReason: m.review_reason,
      expectedTeamAId: expected?.teamAId ?? null,
      expectedTeamBId: expected?.teamBId ?? null,
      expectedTeamAName: expTeamA?.name ?? null,
      expectedTeamBName: expTeamB?.name ?? null,
      version: m.version,
      updatedAt: m.updated_at,
    };
  });

  const snapshot: TournamentSnapshotDTO = {
    tournament: {
      id: raw.tournament.id,
      name: raw.tournament.name,
      organizer: raw.tournament.organizer,
      eventDate: raw.tournament.event_date,
      venue: raw.tournament.venue,
      config,
      stateVersion: raw.tournament.state_version,
      updatedAt: raw.tournament.updated_at,
    },
    groups: standings,
    teams: [...raw.teams]
      .sort((a, b) => a.group_id.localeCompare(b.group_id) || a.seed_order - b.seed_order)
      .map((t) => ({
        id: t.id,
        name: t.name,
        shortName: t.short_name,
        groupId: t.group_id,
        seedOrder: t.seed_order,
      })),
    matches: matchesDto,
    finalPlacements: evaluation.finalPlacements,
    hasKnockoutStage: matchesDto.some((m) => m.stage !== 'GROUP'),
    hasAnyConflict: matchesDto.some((m) => m.needsReview),
  };

  return { snapshot, standings, evaluation };
}

export function shouldClearGroupOverrides(
  group: GroupRecord,
  groupTeams: TeamRecord[],
  groupMatches: MatchRecord[],
  overrides: GroupTieBreakOverrideRecord[],
  config: TournamentConfig
): boolean {
  if (overrides.length === 0) return false;
  const withoutOverrides = computeGroupStandings(group, groupTeams, groupMatches, [], config);
  if (!withoutOverrides.isComplete || !withoutOverrides.hasUnresolvedTie) {
    return true;
  }
  const tiedTeamIds = new Set(withoutOverrides.unresolvedTies.flatMap((t) => t.teamIds));
  return overrides.some((ov) => !tiedTeamIds.has(ov.team_id));
}
