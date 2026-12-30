export type MatchStage = 'GROUP' | 'QUARTERFINAL' | 'SEMIFINAL' | 'PLACEMENT';
export type MatchStatus = 'UPCOMING' | 'LIVE' | 'FINISHED';
export type TieBreakMethod = 'GOLDEN_GOAL' | 'ROCK_PAPER_SCISSORS' | 'PENALTIES';
export type GroupFinalTieBreakMethod = 'ROCK_PAPER_SCISSORS' | 'DRAW';
export type DependencySourceType = 'GROUP_RANK' | 'MATCH_WINNER' | 'MATCH_LOSER';
export type AppLanguage = 'en' | 'de';
export type KnockoutFormat =
  | 'full_8_team_bracket'
  | 'top4_semifinals'
  | 'direct_placement'
  | 'league_only';

export interface ScheduleBreak {
  id: string;
  afterRound: number;
  startTime: string;
  endTime: string;
  labelKey?: 'GROUP_BREAK' | 'BUFFER_BREAK' | 'CEREMONY';
  label: string;
  type: 'BREAK' | 'CEREMONY';
}

export interface ThemeConfig {
  primaryColor: string;
  accentColor: string;
  logoPath: string;
  introAnimation: boolean;
}

export interface TournamentConfig {
  category: string;
  timezone: string;
  language: AppLanguage;
  knockoutFormat: KnockoutFormat;
  theme: ThemeConfig;
  arrivalTime: string;
  firstKickOff: string;
  expectedEnd: string;
  matchDurationMinutes: number;
  changeoverMinutes: number;
  fields: number;
  points: {
    win: number;
    draw: number;
    loss: number;
  };
  tieBreakOrder: string[];
  groupTieBreakFinalMethod: GroupFinalTieBreakMethod;
  knockoutTieBreakMethods: TieBreakMethod[];
  knockoutTieBreakBonusGoal: 0 | 1;
  scheduleBreaks: ScheduleBreak[];
}

export interface TournamentInputConfig {
  id: string;
  name: string;
  organizer: string;
  category: string;
  eventDate: string;
  timezone: string;
  venue: string;
  language: AppLanguage;
  theme: ThemeConfig;
  schedule: {
    arrivalTime: string;
    firstKickOff: string;
    matchDurationMinutes: number;
    changeoverMinutes: number;
    fields: number;
    groupStageBreakMinutes: number;
    prePlacementBreakMinutes: number;
    awardCeremonyMinutes: number;
  };
  rules: {
    points: { win: number; draw: number; loss: number };
    tieBreakOrder: string[];
    groupTieBreakFinalMethod: GroupFinalTieBreakMethod;
    knockoutTieBreakMethods: TieBreakMethod[];
    knockoutTieBreakBonusGoal: 0 | 1;
  };
  knockoutFormat: KnockoutFormat;
  groups: Array<{
    code: string;
    name: string;
    teams: Array<{
      name: string;
      shortName?: string;
    }>;
  }>;
}

export interface TournamentRecord {
  id: string;
  name: string;
  organizer: string;
  event_date: string;
  venue: string;
  config_json: string;
  state_version: number;
  updated_at: string;
}

export interface GroupRecord {
  id: string;
  tournament_id: string;
  code: string;
  name: string;
  display_order: number;
}

export interface TeamRecord {
  id: string;
  tournament_id: string;
  group_id: string;
  name: string;
  short_name: string;
  seed_order: number;
}

export interface MatchRecord {
  id: string;
  tournament_id: string;
  code: string;
  stage: MatchStage;
  round_number: number;
  group_id: string | null;
  placement_label: string | null;
  placement_winner_rank: number | null;
  placement_loser_rank: number | null;
  field: number;
  scheduled_time: string;
  scheduled_end_time: string;
  display_order: number;
  team_a_id: string | null;
  team_b_id: string | null;
  score_a: number | null;
  score_b: number | null;
  regular_score_a: number | null;
  regular_score_b: number | null;
  status: MatchStatus;
  winner_team_id: string | null;
  tie_break_method: TieBreakMethod | null;
  tie_break_winner_id: string | null;
  needs_review: number; // 0 | 1
  review_reason: string | null;
  version: number;
  created_at: string;
  updated_at: string;
}

export interface MatchDependencyRecord {
  id: number;
  match_id: string;
  slot: 'A' | 'B';
  source_type: DependencySourceType;
  source_group_id: string | null;
  source_rank: number | null;
  source_match_id: string | null;
  placeholder_label: string;
}

export interface GroupTieBreakOverrideRecord {
  group_id: string;
  team_id: string;
  manual_priority: number;
  note: string | null;
  updated_at: string;
}

export interface AuditLogRecord {
  id: number;
  tournament_id: string;
  entity_type: 'MATCH' | 'GROUP_TIE_BREAK';
  match_id: string | null;
  action: string;
  previous_value: string | null;
  new_value: string;
  created_at: string;
}

export interface StandingRow {
  teamId: string;
  teamName: string;
  shortName: string;
  position: number;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  gf: number;
  ga: number;
  gd: number;
  points: number;
  isTiedUnresolved: boolean;
  decidedByManual: boolean;
}

export interface UnresolvedTieGroup {
  rankStart: number;
  rankEnd: number;
  teamIds: string[];
  teamNames: string[];
}

export interface ComputedGroupStandings {
  groupId: string;
  groupCode: string;
  groupName: string;
  matchesPlayed: number;
  totalMatches: number;
  isComplete: boolean;
  hasUnresolvedTie: boolean;
  unresolvedTies: UnresolvedTieGroup[];
  rows: StandingRow[];
}

export interface ResolvedMatchDTO {
  id: string;
  code: string;
  stage: MatchStage;
  roundNumber: number;
  groupId: string | null;
  groupName: string | null;
  placementLabel: string | null;
  placementWinnerRank: number | null;
  placementLoserRank: number | null;
  field: number;
  scheduledTime: string;
  scheduledEndTime: string;
  displayOrder: number;
  teamAId: string | null;
  teamBId: string | null;
  teamAName: string | null;
  teamBName: string | null;
  teamAShortName: string | null;
  teamBShortName: string | null;
  placeholderA: string | null;
  placeholderB: string | null;
  scoreA: number | null;
  scoreB: number | null;
  regularScoreA: number | null;
  regularScoreB: number | null;
  status: MatchStatus;
  winnerTeamId: string | null;
  winnerTeamName: string | null;
  tieBreakMethod: TieBreakMethod | null;
  tieBreakWinnerId: string | null;
  needsReview: boolean;
  reviewReason: string | null;
  expectedTeamAId: string | null;
  expectedTeamBId: string | null;
  expectedTeamAName: string | null;
  expectedTeamBName: string | null;
  version: number;
  updatedAt: string;
}

export interface FinalPlacementRow {
  place: number;
  teamId: string | null;
  teamName: string | null;
  sourceLabel: string;
  isDecided: boolean;
}

export interface TournamentSnapshotDTO {
  tournament: {
    id: string;
    name: string;
    organizer: string;
    eventDate: string;
    venue: string;
    config: TournamentConfig;
    stateVersion: number;
    updatedAt: string;
  };
  groups: ComputedGroupStandings[];
  teams: Array<{
    id: string;
    name: string;
    shortName: string;
    groupId: string;
    seedOrder: number;
  }>;
  matches: ResolvedMatchDTO[];
  finalPlacements: FinalPlacementRow[];
  hasKnockoutStage: boolean;
  hasAnyConflict: boolean;
}

export interface MatchUpdateInput {
  status: MatchStatus;
  scoreA: number | null;
  scoreB: number | null;
  tieBreakMethod?: TieBreakMethod | null;
  tieBreakWinnerId?: string | null;
  expectedVersion: number;
  acknowledgeDownstreamImpact?: boolean;
}

export interface DownstreamImpactItem {
  matchId: string;
  matchCode: string;
  status: MatchStatus;
  currentTeams: string;
  expectedTeams: string;
  currentScore: string | null;
}
