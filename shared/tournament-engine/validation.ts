import type {
  MatchRecord,
  MatchUpdateInput,
  TieBreakMethod,
  TournamentConfig,
} from './types';

export interface ValidatedMatchMutation {
  status: MatchRecord['status'];
  score_a: number | null;
  score_b: number | null;
  regular_score_a: number | null;
  regular_score_b: number | null;
  winner_team_id: string | null;
  tie_break_method: TieBreakMethod | null;
  tie_break_winner_id: string | null;
}

export type ValidationResult =
  | { ok: true; data: ValidatedMatchMutation }
  | { ok: false; error: string };

function isValidRegularScore(val: number | null): val is number {
  return typeof val === 'number' && Number.isInteger(val) && val >= 0 && val <= 99;
}

export function validateMatchUpdate(
  match: MatchRecord,
  input: MatchUpdateInput,
  config?: Pick<TournamentConfig, 'knockoutTieBreakMethods' | 'knockoutTieBreakBonusGoal'>
): ValidationResult {
  const allowedMethods: TieBreakMethod[] = config?.knockoutTieBreakMethods ?? [
    'GOLDEN_GOAL',
    'ROCK_PAPER_SCISSORS',
    'PENALTIES',
  ];
  const bonusGoal = config?.knockoutTieBreakBonusGoal ?? 1;

  if (input.status === 'UPCOMING') {
    return {
      ok: true,
      data: {
        status: 'UPCOMING',
        score_a: null,
        score_b: null,
        regular_score_a: null,
        regular_score_b: null,
        winner_team_id: null,
        tie_break_method: null,
        tie_break_winner_id: null,
      },
    };
  }

  if (!match.team_a_id || !match.team_b_id) {
    return {
      ok: false,
      error: 'Both teams must be determined before a match can start or finish.',
    };
  }

  if (input.status === 'LIVE') {
    const scoreA = input.scoreA ?? 0;
    const scoreB = input.scoreB ?? 0;
    if (!isValidRegularScore(scoreA) || !isValidRegularScore(scoreB)) {
      return { ok: false, error: 'Scores must be integers between 0 and 99.' };
    }
    return {
      ok: true,
      data: {
        status: 'LIVE',
        score_a: scoreA,
        score_b: scoreB,
        regular_score_a: null,
        regular_score_b: null,
        winner_team_id: null,
        tie_break_method: null,
        tie_break_winner_id: null,
      },
    };
  }

  // FINISHED
  if (!isValidRegularScore(input.scoreA) || !isValidRegularScore(input.scoreB)) {
    return { ok: false, error: 'Please enter valid integer scores (0–99) for both teams.' };
  }

  const regA = input.scoreA;
  const regB = input.scoreB;

  if (match.stage === 'GROUP') {
    const winnerId = regA > regB ? match.team_a_id : regB > regA ? match.team_b_id : null;
    return {
      ok: true,
      data: {
        status: 'FINISHED',
        score_a: regA,
        score_b: regB,
        regular_score_a: null,
        regular_score_b: null,
        winner_team_id: winnerId,
        tie_break_method: null,
        tie_break_winner_id: null,
      },
    };
  }

  // Knockout stage
  if (regA !== regB) {
    const winnerId = regA > regB ? match.team_a_id : match.team_b_id;
    return {
      ok: true,
      data: {
        status: 'FINISHED',
        score_a: regA,
        score_b: regB,
        regular_score_a: null,
        regular_score_b: null,
        winner_team_id: winnerId,
        tie_break_method: null,
        tie_break_winner_id: null,
      },
    };
  }

  const method = input.tieBreakMethod ?? null;
  const tbWinner = input.tieBreakWinnerId ?? null;

  if (!method || !allowedMethods.includes(method)) {
    return {
      ok: false,
      error: 'Knockout match is tied after regular time — please choose a tie-break method and winner.',
    };
  }

  if (tbWinner !== match.team_a_id && tbWinner !== match.team_b_id) {
    return { ok: false, error: 'Please select the winning team for the tie-break.' };
  }

  const finalScoreA = tbWinner === match.team_a_id ? regA + bonusGoal : regA;
  const finalScoreB = tbWinner === match.team_b_id ? regB + bonusGoal : regB;

  return {
    ok: true,
    data: {
      status: 'FINISHED',
      score_a: finalScoreA,
      score_b: finalScoreB,
      regular_score_a: regA,
      regular_score_b: regB,
      winner_team_id: tbWinner,
      tie_break_method: method,
      tie_break_winner_id: tbWinner,
    },
  };
}
