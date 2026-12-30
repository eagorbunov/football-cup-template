import { AlertTriangle, Edit3, RotateCcw } from 'lucide-react';
import type { ResolvedMatchDTO, TournamentConfig } from '../../shared/tournament-engine';
import type { Translations } from '../i18n/translations';

interface MatchCardProps {
  match: ResolvedMatchDTO;
  config: TournamentConfig;
  t: Translations;
  isCoach: boolean;
  onEdit?: (match: ResolvedMatchDTO) => void;
  onResetSync?: (match: ResolvedMatchDTO) => void;
  compact?: boolean;
  scheduledLive?: boolean;
  awaitingResult?: boolean;
}

export function getMatchStageLabel(match: ResolvedMatchDTO, t: Translations): string {
  if (match.stage === 'GROUP') return match.groupName ?? t.stages.GROUP;
  if (match.placementLabel) return match.placementLabel;
  return t.stages[match.stage];
}

function formatTeamName(name: string): string {
  return name.replace(/ (\d+)$/, '\u00A0$1');
}

export function MatchCard({
  match,
  config,
  t,
  isCoach,
  onEdit,
  onResetSync,
  compact = false,
  scheduledLive = false,
  awaitingResult = false,
}: MatchCardProps) {
  const isLive = match.status === 'LIVE';
  const isScheduleActive = !isLive && scheduledLive && match.status === 'UPCOMING';
  const isAwaitingResult =
    !isLive && !isScheduleActive && awaitingResult && match.status === 'UPCOMING';
  const isFinished = match.status === 'FINISHED';
  const teamsReady = Boolean(match.teamAId && match.teamBId);
  const teamALabel = formatTeamName(match.teamAName ?? match.placeholderA ?? t.common.tbd);
  const teamBLabel = formatTeamName(match.teamBName ?? match.placeholderB ?? t.common.tbd);
  const isWinnerA = isFinished && match.winnerTeamId !== null && match.winnerTeamId === match.teamAId;
  const isWinnerB = isFinished && match.winnerTeamId !== null && match.winnerTeamId === match.teamBId;

  const tbMethodLabel = match.tieBreakMethod ? t.tieBreakMethods[match.tieBreakMethod] : null;
  const tbRegInfo =
    match.tieBreakMethod && match.regularScoreA !== null && match.regularScoreB !== null
      ? t.matchCard.afterRegTime(
          config.matchDurationMinutes,
          match.regularScoreA,
          match.regularScoreB,
          config.knockoutTieBreakBonusGoal
        )
      : null;

  return (
    <article
      className={`rounded-2xl border bg-white transition ${
        match.needsReview
          ? 'border-amber-400 ring-2 ring-amber-200'
          : isAwaitingResult
            ? 'border-amber-400 shadow-sm ring-2 ring-amber-200/70'
            : isLive || isScheduleActive
              ? 'border-brand-accent shadow-md ring-2 ring-brand-accent/15'
              : 'border-slate-200 shadow-xs'
      } ${compact ? 'p-3' : 'p-4'}`}
    >
      {/* Meta Row */}
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center rounded-md bg-brand-primary px-2 py-0.5 font-bold text-white">
            {match.code}
          </span>
          <span className="font-semibold text-slate-700">
            {match.scheduledTime}–{match.scheduledEndTime}
          </span>
          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
            {t.common.field(match.field)}
          </span>
          <span className="text-slate-500">{getMatchStageLabel(match, t)}</span>
        </div>

        <div className="flex items-center gap-1.5">
          {match.needsReview && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900">
              <AlertTriangle className="h-3 w-3" aria-hidden="true" />
              {t.status.needsReview}
            </span>
          )}
          {isLive && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-accent px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-white">
              <span className="live-dot h-2 w-2 rounded-full bg-white" aria-hidden="true" />
              {t.status.live}
            </span>
          )}
          {isScheduleActive && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-accent px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-white">
              <span className="live-dot h-2 w-2 rounded-full bg-white" aria-hidden="true" />
              {t.status.scheduledLive}
            </span>
          )}
          {isAwaitingResult && (
            <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
              {isCoach ? t.status.awaitingCoach : t.status.awaitingPublic}
            </span>
          )}
          {isFinished && !match.needsReview && (
            <span className="inline-flex items-center rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
              {t.status.finished}
            </span>
          )}
          {match.status === 'UPCOMING' && !isScheduleActive && !isAwaitingResult && !match.needsReview && (
            <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
              {t.status.upcoming}
            </span>
          )}
        </div>
      </div>

      {/* Scoreboard */}
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-3">
        <div className="min-w-0 text-right">
          <p
            className={`text-sm leading-snug sm:text-base ${
              !match.teamAId
                ? 'italic text-slate-400'
                : isWinnerA
                  ? 'font-extrabold text-brand-primary'
                  : 'font-semibold text-slate-800'
            }`}
          >
            {teamALabel}
          </p>
        </div>

        <div
          className={`tabular-nums flex min-w-[4.5rem] items-center justify-center rounded-xl px-3 py-1.5 text-center text-lg font-black tracking-tight sm:min-w-[5.25rem] sm:text-2xl ${
            isLive
              ? 'bg-brand-accent text-white shadow-xs'
              : isFinished
                ? 'bg-brand-primary text-white'
                : 'bg-slate-100 text-slate-500'
          }`}
        >
          {match.scoreA !== null && match.scoreB !== null
            ? `${match.scoreA} : ${match.scoreB}`
            : '– : –'}
        </div>

        <div className="min-w-0 text-left">
          <p
            className={`text-sm leading-snug sm:text-base ${
              !match.teamBId
                ? 'italic text-slate-400'
                : isWinnerB
                  ? 'font-extrabold text-brand-primary'
                  : 'font-semibold text-slate-800'
            }`}
          >
            {teamBLabel}
          </p>
        </div>
      </div>

      {/* Tie-Break Badge */}
      {tbMethodLabel && match.winnerTeamName && (
        <div className="mt-2.5 rounded-lg bg-slate-100 px-3 py-1.5 text-center text-xs text-brand-primary">
          <span className="font-bold">
            {t.matchCard.winner}: {match.winnerTeamName}
          </span>
          <span className="mx-1.5 text-slate-400">·</span>
          <span className="font-medium text-slate-700">
            {tbMethodLabel}
            {tbRegInfo ? ` (${tbRegInfo})` : ''}
          </span>
        </div>
      )}

      {/* Conflict Warning Details */}
      {match.needsReview && isCoach && (
        <div className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
          <p className="font-semibold">{match.reviewReason}</p>
          {onResetSync && (
            <button
              type="button"
              onClick={() => onResetSync(match)}
              className="touch-target mt-2 inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-amber-700"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              {t.matchCard.resetAndSync}
            </button>
          )}
        </div>
      )}

      {/* Coach Edit Action */}
      {isCoach && onEdit && (
        <div className="mt-3 flex items-center justify-end border-t border-slate-100 pt-2.5">
          <button
            type="button"
            disabled={!teamsReady}
            onClick={() => onEdit(match)}
            className={`touch-target inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
              !teamsReady
                ? 'cursor-not-allowed bg-slate-100 text-slate-400'
                : isAwaitingResult
                  ? 'bg-amber-600 text-white hover:bg-amber-700'
                  : isFinished
                    ? 'border border-slate-300 bg-white text-brand-primary hover:bg-slate-50'
                    : 'bg-brand-primary text-white hover:bg-brand-primary-light'
            }`}
          >
            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
            {!teamsReady
              ? t.matchCard.waitingForPrevious
              : isAwaitingResult
                ? t.matchCard.enterResultNow
                : isFinished
                  ? t.matchCard.editOrCancel
                  : t.matchCard.enterResult}
          </button>
        </div>
      )}
    </article>
  );
}
