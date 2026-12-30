import { useState } from 'react';
import { Award, Coffee } from 'lucide-react';
import type { ResolvedMatchDTO, TournamentSnapshotDTO } from '../../shared/tournament-engine';
import { MatchCard } from '../components/MatchCard';
import type { Translations } from '../i18n/translations';

interface ScheduleViewProps {
  snapshot: TournamentSnapshotDTO;
  t: Translations;
  isCoach: boolean;
  onEditMatch: (match: ResolvedMatchDTO) => void;
  onResetSyncMatch: (match: ResolvedMatchDTO) => void;
}

export function ScheduleView({
  snapshot,
  t,
  isCoach,
  onEditMatch,
  onResetSyncMatch,
}: ScheduleViewProps) {
  const [filter, setFilter] = useState<string>('ALL');
  const cfg = snapshot.tournament.config;

  const filters: Array<{ id: string; label: string }> = [
    { id: 'ALL', label: t.common.allMatches },
    ...Array.from({ length: cfg.fields }, (_, i) => ({
      id: `FIELD_${i + 1}`,
      label: t.common.field(i + 1),
    })),
    ...(snapshot.hasKnockoutStage
      ? [
          { id: 'GROUP', label: t.common.groupStage },
          { id: 'KNOCKOUT', label: t.common.knockoutStage },
        ]
      : []),
  ];

  const filteredMatches = snapshot.matches.filter((m) => {
    if (filter.startsWith('FIELD_')) {
      return m.field === Number(filter.replace('FIELD_', ''));
    }
    if (filter === 'GROUP') return m.stage === 'GROUP';
    if (filter === 'KNOCKOUT') return m.stage !== 'GROUP';
    return true;
  });

  const rounds = new Map<number, ResolvedMatchDTO[]>();
  for (const m of filteredMatches) {
    const list = rounds.get(m.roundNumber) ?? [];
    list.push(m);
    rounds.set(m.roundNumber, list);
  }
  const orderedRounds = [...rounds.entries()].sort((a, b) => a[0] - b[0]);
  const breaksByRound = new Map(cfg.scheduleBreaks.map((b) => [b.afterRound, b]));

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-extrabold text-brand-primary">{t.schedule.title}</h2>
          <p className="text-xs text-slate-500">
            {t.schedule.subtitle(
              snapshot.matches.length,
              cfg.matchDurationMinutes,
              cfg.changeoverMinutes
            )}
          </p>
        </div>

        <div role="group" aria-label={t.schedule.filterLabel} className="flex flex-wrap gap-1.5">
          {filters.map((f) => {
            const active = filter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(f.id)}
                className={`touch-target rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  active
                    ? 'bg-brand-primary text-white shadow-xs'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-4">
        {orderedRounds.map(([roundNum, roundMatches]) => {
          const breakAfter = filter === 'ALL' ? breaksByRound.get(roundNum) : undefined;
          const slotTime = `${roundMatches[0].scheduledTime}–${roundMatches[0].scheduledEndTime}`;

          return (
            <div key={roundNum} className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="rounded-lg bg-slate-200/80 px-2.5 py-1 text-xs font-extrabold text-brand-primary">
                  {slotTime}
                </span>
                <div className="h-px flex-1 bg-slate-200" />
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {roundMatches.map((m) => (
                  <MatchCard
                    key={m.id}
                    match={m}
                    config={cfg}
                    t={t}
                    isCoach={isCoach}
                    onEdit={onEditMatch}
                    onResetSync={onResetSyncMatch}
                    compact
                  />
                ))}
              </div>

              {breakAfter && (
                <div
                  className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold ${
                    breakAfter.type === 'CEREMONY'
                      ? 'border-brand-primary/20 bg-brand-primary text-white'
                      : 'border-brand-accent/20 bg-brand-accent-soft text-brand-accent'
                  }`}
                >
                  {breakAfter.type === 'CEREMONY' ? (
                    <Award className="h-4 w-4 text-amber-400" aria-hidden="true" />
                  ) : (
                    <Coffee className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>
                    {breakAfter.startTime}–{breakAfter.endTime} · {breakAfter.label}
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
