import { useState } from 'react';
import {
  AlertTriangle,
  Award,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Coffee,
  Flame,
  Hand,
  Trophy,
} from 'lucide-react';
import type {
  AppLanguage,
  ResolvedMatchDTO,
  ScheduleLiveState,
  TournamentSnapshotDTO,
} from '../../shared/tournament-engine';
import { MatchCard } from '../components/MatchCard';
import type { NavTab } from '../components/Navigation';
import { formatEventDate, type Translations } from '../i18n/translations';

interface LiveDashboardProps {
  snapshot: TournamentSnapshotDTO;
  scheduleState: ScheduleLiveState;
  isPreviewClock: boolean;
  lang: AppLanguage;
  t: Translations;
  isCoach: boolean;
  onEditMatch: (match: ResolvedMatchDTO) => void;
  onResetSyncMatch: (match: ResolvedMatchDTO) => void;
  onNavigate: (tab: NavTab) => void;
  onOpenGroupTieBreak: (groupId: string) => void;
}

export function LiveDashboard({
  snapshot,
  scheduleState,
  isPreviewClock,
  lang,
  t,
  isCoach,
  onEditMatch,
  onResetSyncMatch,
  onNavigate,
  onOpenGroupTieBreak,
}: LiveDashboardProps) {
  const [showAllAwaiting, setShowAllAwaiting] = useState(false);
  const { matches, groups, finalPlacements, tournament, hasKnockoutStage } = snapshot;

  const {
    clock,
    isEventDay,
    manualLiveMatches,
    scheduledLiveMatches,
    awaitingResultMatches,
    activeBreak,
    isChangeover,
    nextKickOffTime,
  } = scheduleState;

  const orderedAwaiting = [...awaitingResultMatches].sort(
    (a, b) => b.displayOrder - a.displayOrder
  );
  const visibleAwaiting = showAllAwaiting ? orderedAwaiting : orderedAwaiting.slice(0, 2);
  const hiddenAwaitingCount = orderedAwaiting.length - visibleAwaiting.length;

  const activeMatches = [...manualLiveMatches, ...scheduledLiveMatches];
  const pinnedIds = new Set([
    ...activeMatches.map((m) => m.id),
    ...awaitingResultMatches.map((m) => m.id),
  ]);

  const upcomingMatches = matches.filter((m) => m.status === 'UPCOMING' && !pinnedIds.has(m.id));
  const finishedMatches = matches.filter((m) => m.status === 'FINISHED');
  const conflictedMatches = matches.filter((m) => m.needsReview);
  const unresolvedGroups = groups.filter((g) => g.hasUnresolvedTie);

  const nextMatches = upcomingMatches.slice(0, 4);
  const latestResults = [...finishedMatches]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || b.displayOrder - a.displayOrder)
    .slice(0, 4);

  const decidedPlacements = finalPlacements.filter((p) => p.isDecided);
  const tournamentFinished = finishedMatches.length === matches.length && matches.length > 0;
  const progressPct =
    matches.length > 0 ? Math.round((finishedMatches.length / matches.length) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Coach Action Alerts */}
      {isCoach && (unresolvedGroups.length > 0 || conflictedMatches.length > 0) && (
        <section
          aria-label="Coach notifications"
          className="space-y-3 rounded-2xl border-2 border-amber-400 bg-amber-50 p-4 shadow-xs"
        >
          {unresolvedGroups.map((g) => (
            <div
              key={g.groupId}
              className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-2.5">
                <Hand className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
                <div className="text-sm text-amber-950">
                  <p className="font-bold">{t.live.unresolvedTieAlert(g.groupName)}</p>
                  <p className="mt-0.5 text-xs text-amber-900">
                    {g.unresolvedTies
                      .map((u) => `${u.rankStart}–${u.rankEnd}: ${u.teamNames.join(' & ')}`)
                      .join(' · ')}{' '}
                    — {t.live.unresolvedTieSub}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onOpenGroupTieBreak(g.groupId)}
                className="touch-target shrink-0 rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-amber-700"
              >
                {t.live.enterTieBreakBtn}
              </button>
            </div>
          ))}

          {conflictedMatches.length > 0 && hasKnockoutStage && (
            <div className="flex flex-col gap-2 border-t border-amber-200 pt-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5 text-sm text-amber-950">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
                <div>
                  <p className="font-bold">{t.live.conflictsAlert(conflictedMatches.length)}</p>
                  <p className="text-xs text-amber-900">
                    {conflictedMatches.map((m) => m.code).join(', ')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('playoffs')}
                className="touch-target shrink-0 rounded-xl border border-amber-600 bg-white px-3.5 py-2 text-xs font-bold text-amber-900 hover:bg-amber-100"
              >
                {t.live.goToPlayoffs}
              </button>
            </div>
          )}
        </section>
      )}

      {/* Final Standings Podium */}
      {decidedPlacements.length > 0 && (
        <section className="overflow-hidden rounded-2xl border border-brand-primary/15 bg-gradient-to-br from-brand-primary to-brand-primary-light p-4 text-white shadow-md sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Trophy className="h-5 w-5 text-amber-400" aria-hidden="true" />
              <h2 className="text-base font-extrabold sm:text-lg">
                {tournamentFinished
                  ? `${t.live.finalStandingsTitle} — ${tournament.name}`
                  : t.live.currentPlacementsTitle}
              </h2>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {finalPlacements.map((p) => (
              <div
                key={p.place}
                className={`flex items-center gap-2.5 rounded-xl px-3 py-2 ${
                  p.place === 1 ? 'bg-amber-400/20 ring-1 ring-amber-300/60' : 'bg-white/10'
                }`}
              >
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-black ${
                    p.place === 1
                      ? 'bg-amber-400 text-slate-950'
                      : p.place === 2
                        ? 'bg-slate-200 text-slate-950'
                        : p.place === 3
                          ? 'bg-amber-700 text-white'
                          : 'bg-white/15 text-white'
                  }`}
                >
                  {p.place}.
                </span>
                <span
                  className={`text-sm ${p.isDecided ? 'font-bold text-white' : 'italic text-slate-300'}`}
                >
                  {p.teamName ?? `${t.common.tbd} (${p.sourceLabel})`}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Post-whistle Pending Scores (capped at 2 visible) */}
      {orderedAwaiting.length > 0 && (
        <section
          aria-labelledby="awaiting-heading"
          className={`space-y-3 rounded-2xl border p-4 ${
            isCoach ? 'border-amber-400 bg-amber-50/70' : 'border-slate-200 bg-white'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2
              id="awaiting-heading"
              className="flex items-center gap-2 text-base font-extrabold text-brand-primary sm:text-lg"
            >
              <Clock className="h-5 w-5 text-amber-600" aria-hidden="true" />
              <span>{isCoach ? t.live.awaitingCoachTitle : t.live.awaitingPublicTitle}</span>
              <span className="inline-flex items-center rounded-full bg-amber-500 px-2 py-0.5 text-xs font-bold text-white">
                {orderedAwaiting.length}
              </span>
            </h2>
            <span className="text-xs font-medium text-slate-600">
              {isCoach ? t.live.awaitingCoachSub : t.live.awaitingPublicSub}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {visibleAwaiting.map((m) => (
              <MatchCard
                key={m.id}
                match={m}
                config={tournament.config}
                t={t}
                isCoach={isCoach}
                onEdit={onEditMatch}
                onResetSync={onResetSyncMatch}
                awaitingResult
                compact
              />
            ))}
          </div>
          {(hiddenAwaitingCount > 0 || (showAllAwaiting && orderedAwaiting.length > 2)) && (
            <button
              type="button"
              onClick={() => setShowAllAwaiting((prev) => !prev)}
              className="touch-target inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-brand-primary transition hover:bg-slate-50"
            >
              {showAllAwaiting ? (
                <>
                  <ChevronUp className="h-4 w-4" aria-hidden="true" />
                  {t.live.showLess}
                </>
              ) : (
                <>
                  <ChevronDown className="h-4 w-4" aria-hidden="true" />
                  {t.live.showMoreAwaiting(hiddenAwaitingCount)}
                </>
              )}
            </button>
          )}
        </section>
      )}

      {/* Currently On Pitch / Schedule Active */}
      <section aria-labelledby="live-heading">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <h2
            id="live-heading"
            className="flex items-center gap-2 text-lg font-extrabold text-brand-primary"
          >
            <Flame className="h-5 w-5 text-brand-accent" aria-hidden="true" />
            <span>{t.live.onFieldTitle}</span>
            {activeMatches.length > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-brand-accent px-2 py-0.5 text-xs font-bold text-white">
                <span className="live-dot h-1.5 w-1.5 rounded-full bg-white" aria-hidden="true" />
                {activeMatches.length}
              </span>
            )}
          </h2>
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <span className="inline-flex items-center gap-1 rounded-md bg-slate-200/70 px-2 py-0.5 font-semibold text-slate-700">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              {clock.timeStr}
              {isPreviewClock ? ' (Test)' : ''}
            </span>
            <span>
              {finishedMatches.length} / {matches.length} ({progressPct}%)
            </span>
          </div>
        </div>

        <div className="mb-4 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
          <div
            className="h-full rounded-full bg-brand-accent transition-all duration-500"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {activeMatches.length > 0 ? (
          <div className="space-y-2.5">
            {scheduledLiveMatches.length > 0 && manualLiveMatches.length === 0 && (
              <p className="text-xs font-medium text-slate-500">{t.live.scheduledAutoNote}</p>
            )}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {manualLiveMatches.map((m) => (
                <MatchCard
                  key={m.id}
                  match={m}
                  config={tournament.config}
                  t={t}
                  isCoach={isCoach}
                  onEdit={onEditMatch}
                  onResetSync={onResetSyncMatch}
                />
              ))}
              {scheduledLiveMatches.map((m) => (
                <MatchCard
                  key={m.id}
                  match={m}
                  config={tournament.config}
                  t={t}
                  isCoach={isCoach}
                  onEdit={onEditMatch}
                  onResetSync={onResetSyncMatch}
                  scheduledLive
                />
              ))}
            </div>
          </div>
        ) : activeBreak ? (
          <div
            className={`flex items-center justify-center gap-2.5 rounded-2xl border px-4 py-5 text-sm font-bold ${
              activeBreak.type === 'CEREMONY'
                ? 'border-brand-primary/20 bg-brand-primary text-white'
                : 'border-brand-accent/25 bg-brand-accent-soft text-brand-accent'
            }`}
          >
            {activeBreak.type === 'CEREMONY' ? (
              <Award className="h-5 w-5 text-amber-400" aria-hidden="true" />
            ) : (
              <Coffee className="h-5 w-5" aria-hidden="true" />
            )}
            <span>
              {activeBreak.startTime}–{activeBreak.endTime} · {activeBreak.label}
            </span>
          </div>
        ) : isChangeover && nextKickOffTime ? (
          <div className="rounded-2xl border border-slate-200 bg-white px-4 py-4 text-center">
            <p className="text-sm font-bold text-brand-primary">
              {t.live.changeoverTitle(nextKickOffTime)}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">{t.live.changeoverSub}</p>
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-4 py-4 text-center">
            <p className="text-sm font-semibold text-slate-700">
              {tournamentFinished
                ? t.live.allDoneTitle
                : isEventDay
                  ? t.live.eventDayWait(tournament.config.firstKickOff)
                  : t.live.beforeEventTitle(
                      formatEventDate(tournament.eventDate, lang),
                      tournament.config.firstKickOff
                    )}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {tournamentFinished ? t.live.allDoneSub : t.live.beforeEventSub}
            </p>
          </div>
        )}
      </section>

      {/* Next Matches */}
      {nextMatches.length > 0 && (
        <section aria-labelledby="next-heading">
          <div className="mb-3 flex items-center justify-between">
            <h2
              id="next-heading"
              className="flex items-center gap-2 text-lg font-extrabold text-brand-primary"
            >
              <CalendarClock className="h-5 w-5 text-brand-primary-light" aria-hidden="true" />
              <span>{t.live.nextMatches}</span>
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('schedule')}
              className="text-xs font-bold text-brand-accent hover:underline"
            >
              {t.live.allGamesLink}
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {nextMatches.map((m) => (
              <MatchCard
                key={m.id}
                match={m}
                config={tournament.config}
                t={t}
                isCoach={isCoach}
                onEdit={onEditMatch}
                onResetSync={onResetSyncMatch}
                compact
              />
            ))}
          </div>
        </section>
      )}

      {/* Latest Results */}
      {latestResults.length > 0 && (
        <section aria-labelledby="latest-heading">
          <div className="mb-3 flex items-center justify-between">
            <h2
              id="latest-heading"
              className="flex items-center gap-2 text-lg font-extrabold text-brand-primary"
            >
              <CheckCircle2 className="h-5 w-5 text-emerald-600" aria-hidden="true" />
              <span>{t.live.latestResults}</span>
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('groups')}
              className="text-xs font-bold text-brand-accent hover:underline"
            >
              {t.live.viewTablesLink}
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {latestResults.map((m) => (
              <MatchCard
                key={m.id}
                match={m}
                config={tournament.config}
                t={t}
                isCoach={isCoach}
                onEdit={onEditMatch}
                onResetSync={onResetSyncMatch}
                compact
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
