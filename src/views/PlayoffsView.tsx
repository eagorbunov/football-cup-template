import { Info, Medal, Trophy } from 'lucide-react';
import type { ResolvedMatchDTO, TournamentSnapshotDTO } from '../../shared/tournament-engine';
import { MatchCard } from '../components/MatchCard';
import type { Translations } from '../i18n/translations';

interface PlayoffsViewProps {
  snapshot: TournamentSnapshotDTO;
  t: Translations;
  isCoach: boolean;
  onEditMatch: (match: ResolvedMatchDTO) => void;
  onResetSyncMatch: (match: ResolvedMatchDTO) => void;
}

export function PlayoffsView({
  snapshot,
  t,
  isCoach,
  onEditMatch,
  onResetSyncMatch,
}: PlayoffsViewProps) {
  const cfg = snapshot.tournament.config;
  const qfMatches = snapshot.matches.filter((m) => m.stage === 'QUARTERFINAL');
  const sfMatches = snapshot.matches.filter((m) => m.stage === 'SEMIFINAL');
  const placementMatches = snapshot.matches
    .filter((m) => m.stage === 'PLACEMENT')
    .sort((a, b) => (a.placementWinnerRank ?? 99) - (b.placementWinnerRank ?? 99));

  const isFull8 = cfg.knockoutFormat === 'full_8_team_bracket';
  const sfTop = isFull8 ? sfMatches.filter((m) => m.code === 'SF1' || m.code === 'SF2') : sfMatches;
  const sfBottom = isFull8 ? sfMatches.filter((m) => m.code === 'SF3' || m.code === 'SF4') : [];
  const placementsTop = isFull8
    ? placementMatches.filter((m) => (m.placementWinnerRank ?? 99) <= 3)
    : placementMatches;
  const placementsBottom = isFull8
    ? placementMatches.filter((m) => (m.placementWinnerRank ?? 0) >= 5)
    : [];

  const methodsText = cfg.knockoutTieBreakMethods.map((m) => t.tieBreakMethods[m]).join(' → ');

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-extrabold text-brand-primary">{t.playoffs.title}</h2>
        <p className="text-xs text-slate-500">{t.playoffs.subtitle}</p>
      </div>

      {/* Knockout Rule Banner */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-brand-accent/25 bg-brand-accent-soft p-3.5 text-xs text-slate-800">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand-accent" aria-hidden="true" />
        <p>
          {t.playoffs.koRuleBanner(
            cfg.matchDurationMinutes,
            methodsText,
            cfg.knockoutTieBreakBonusGoal
          )}
        </p>
      </div>

      {/* Quarterfinals (when present) */}
      {qfMatches.length > 0 && (
        <section aria-labelledby="qf-heading" className="space-y-3">
          <h3 id="qf-heading" className="text-base font-extrabold text-brand-primary">
            {t.playoffs.quarterfinals}
          </h3>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {qfMatches.map((m) => (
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
        </section>
      )}

      {/* Full 8-Team Dual-Branch Layout vs General Semifinals/Placements Layout */}
      {isFull8 ? (
        <>
          <section className="space-y-4 rounded-2xl border border-brand-primary/15 bg-brand-primary/[0.03] p-4">
            <div className="flex items-center gap-2">
              <Trophy className="h-5 w-5 text-brand-accent" aria-hidden="true" />
              <h3 className="text-base font-extrabold text-brand-primary">
                {t.playoffs.championshipBranch}
              </h3>
            </div>
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <div className="space-y-3">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  {t.playoffs.semifinals}
                </h4>
                {sfTop.map((m) => (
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
              <div className="space-y-3">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-brand-accent">
                  {t.playoffs.placementsSection}
                </h4>
                {placementsTop.map((m) => (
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
            </div>
          </section>

          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-center gap-2">
              <Medal className="h-5 w-5 text-brand-primary" aria-hidden="true" />
              <h3 className="text-base font-extrabold text-brand-primary">
                {t.playoffs.placementBranch}
              </h3>
            </div>
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <div className="space-y-3">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  {t.playoffs.semifinals}
                </h4>
                {sfBottom.map((m) => (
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
              <div className="space-y-3">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-brand-primary">
                  {t.playoffs.placementsSection}
                </h4>
                {placementsBottom.map((m) => (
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
            </div>
          </section>
        </>
      ) : (
        <>
          {sfTop.length > 0 && (
            <section className="space-y-3">
              <h3 className="text-base font-extrabold text-brand-primary">
                {t.playoffs.semifinals}
              </h3>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {sfTop.map((m) => (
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
            </section>
          )}

          {placementsTop.length > 0 && (
            <section className="space-y-3">
              <h3 className="text-base font-extrabold text-brand-primary">
                {t.playoffs.placementsSection}
              </h3>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {placementsTop.map((m) => (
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
            </section>
          )}
        </>
      )}

      {/* Final Standings Table */}
      {snapshot.finalPlacements.length > 0 && (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="bg-brand-primary px-4 py-3 text-white">
            <h3 className="text-base font-extrabold">{t.playoffs.finalPlacementsTable}</h3>
          </div>
          <ol className="divide-y divide-slate-100">
            {snapshot.finalPlacements.map((p) => (
              <li key={p.place} className="flex items-center justify-between px-4 py-2.5 text-sm">
                <div className="flex items-center gap-3">
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-lg text-xs font-black ${
                      p.place === 1
                        ? 'bg-amber-400 text-slate-950'
                        : p.place === 2
                          ? 'bg-slate-200 text-slate-950'
                          : p.place === 3
                            ? 'bg-amber-700 text-white'
                            : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {p.place}.
                  </span>
                  <span
                    className={
                      p.isDecided ? 'font-bold text-brand-primary' : 'italic text-slate-400'
                    }
                  >
                    {p.teamName ?? `${t.common.tbd} (${p.sourceLabel})`}
                  </span>
                </div>
                <span className="text-xs font-medium text-slate-400">{p.sourceLabel}</span>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
