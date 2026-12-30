import { Hand, Info } from 'lucide-react';
import type { ComputedGroupStandings, TournamentSnapshotDTO } from '../../shared/tournament-engine';
import type { Translations } from '../i18n/translations';

interface GroupsViewProps {
  snapshot: TournamentSnapshotDTO;
  t: Translations;
  isCoach: boolean;
  onOpenGroupTieBreak: (groupId: string) => void;
}

function GroupTableCard({
  group,
  finalMethod,
  t,
  isCoach,
  onOpenGroupTieBreak,
}: {
  group: ComputedGroupStandings;
  finalMethod: 'ROCK_PAPER_SCISSORS' | 'DRAW';
  t: Translations;
  isCoach: boolean;
  onOpenGroupTieBreak: (groupId: string) => void;
}) {
  const captionId = `caption-${group.groupId}`;

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
      <div className="flex items-center justify-between bg-brand-accent px-4 py-3 text-white">
        <h3 id={captionId} className="text-base font-extrabold tracking-wide uppercase">
          {group.groupName}
        </h3>
        <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-bold">
          {t.common.matchesCount(group.matchesPlayed, group.totalMatches)}
        </span>
      </div>

      <div
        tabIndex={0}
        role="region"
        aria-labelledby={captionId}
        className="standings-table-wrapper"
      >
        <table className="w-full border-collapse text-left text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-600 sm:text-[11px]">
              <th scope="col" className="w-7 px-1.5 py-2.5 text-center sm:w-9 sm:px-2.5">
                {t.groups.pos}
              </th>
              <th scope="col" className="px-1.5 py-2.5 sm:px-2.5">
                {t.groups.team}
              </th>
              <th scope="col" className="px-1 py-2.5 text-center sm:px-2">
                {t.groups.played}
              </th>
              <th scope="col" className="px-1 py-2.5 text-center sm:px-2">
                {t.groups.won}
              </th>
              <th scope="col" className="px-1 py-2.5 text-center sm:px-2">
                {t.groups.drawn}
              </th>
              <th scope="col" className="px-1 py-2.5 text-center sm:px-2">
                {t.groups.lost}
              </th>
              <th scope="col" className="px-1 py-2.5 text-center sm:hidden">
                {t.groups.goals}
              </th>
              <th scope="col" className="hidden px-2 py-2.5 text-center sm:table-cell">
                {t.groups.gf}
              </th>
              <th scope="col" className="hidden px-2 py-2.5 text-center sm:table-cell">
                {t.groups.ga}
              </th>
              <th scope="col" className="px-1 py-2.5 text-center sm:px-2">
                {t.groups.gd}
              </th>
              <th
                scope="col"
                className="px-1.5 py-2.5 text-center font-extrabold text-brand-primary sm:px-2.5"
              >
                {t.groups.pts}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 tabular-nums">
            {group.rows.map((row) => (
              <tr
                key={row.teamId}
                className={
                  row.isTiedUnresolved
                    ? 'bg-amber-50/70'
                    : row.position === 1 && group.isComplete
                      ? 'bg-emerald-50/40'
                      : 'bg-white'
                }
              >
                <td className="px-1.5 py-2.5 text-center font-extrabold text-brand-primary sm:px-2.5 sm:py-3">
                  {row.isTiedUnresolved ? (
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-amber-200 text-[11px] font-black text-amber-950 sm:h-6 sm:w-6 sm:text-xs">
                      =
                    </span>
                  ) : (
                    `${row.position}.`
                  )}
                </td>
                <th
                  scope="row"
                  className="px-1.5 py-2.5 font-bold leading-tight text-brand-primary sm:px-2.5 sm:py-3"
                >
                  <div className="flex flex-wrap items-center gap-1">
                    <span>{row.teamName}</span>
                    {row.decidedByManual && (
                      <span className="rounded bg-slate-200 px-1 py-0.5 text-[10px] font-bold text-brand-primary">
                        TB
                      </span>
                    )}
                  </div>
                </th>
                <td className="px-1 py-2.5 text-center text-slate-700 sm:px-2 sm:py-3">
                  {row.played}
                </td>
                <td className="px-1 py-2.5 text-center text-slate-700 sm:px-2 sm:py-3">
                  {row.wins}
                </td>
                <td className="px-1 py-2.5 text-center text-slate-700 sm:px-2 sm:py-3">
                  {row.draws}
                </td>
                <td className="px-1 py-2.5 text-center text-slate-700 sm:px-2 sm:py-3">
                  {row.losses}
                </td>
                <td className="px-1 py-2.5 text-center text-slate-700 sm:hidden">
                  {row.gf}:{row.ga}
                </td>
                <td className="hidden px-2 py-3 text-center text-slate-700 sm:table-cell">
                  {row.gf}
                </td>
                <td className="hidden px-2 py-3 text-center text-slate-700 sm:table-cell">
                  {row.ga}
                </td>
                <td className="px-1 py-2.5 text-center font-semibold text-slate-800 sm:px-2 sm:py-3">
                  {row.gd > 0 ? `+${row.gd}` : row.gd}
                </td>
                <td className="px-1.5 py-2.5 text-center text-sm font-black text-brand-primary sm:px-2.5 sm:py-3">
                  {row.points}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {group.hasUnresolvedTie && (
        <div className="border-t border-amber-200 bg-amber-50 p-4 text-xs text-amber-950">
          <div className="flex items-start gap-2">
            <Hand className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <div className="space-y-1.5">
              <p className="font-bold">{t.groups.tieWarningTitle(group.groupName)}</p>
              <p>
                {group.unresolvedTies
                  .map((u) => `${u.rankStart}–${u.rankEnd}: ${u.teamNames.join(' & ')}`)
                  .join(' · ')}{' '}
                —{' '}
                {finalMethod === 'ROCK_PAPER_SCISSORS'
                  ? t.groups.tieWarningBodyRps
                  : t.groups.tieWarningBodyDraw}
              </p>
              {isCoach && (
                <button
                  type="button"
                  onClick={() => onOpenGroupTieBreak(group.groupId)}
                  className="touch-target mt-1 inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-amber-700"
                >
                  {t.groups.resolveTieBtn}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export function GroupsView({ snapshot, t, isCoach, onOpenGroupTieBreak }: GroupsViewProps) {
  const cfg = snapshot.tournament.config;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-extrabold text-brand-primary">{t.groups.title}</h2>
        <p className="text-xs text-slate-500">{t.groups.subtitle}</p>
      </div>

      <div
        className={`grid grid-cols-1 gap-5 ${
          snapshot.groups.length > 1 ? 'lg:grid-cols-2' : 'mx-auto max-w-3xl'
        }`}
      >
        {snapshot.groups.map((group) => (
          <GroupTableCard
            key={group.groupId}
            group={group}
            finalMethod={cfg.groupTieBreakFinalMethod}
            t={t}
            isCoach={isCoach}
            onOpenGroupTieBreak={onOpenGroupTieBreak}
          />
        ))}
      </div>

      <div className="flex items-start gap-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 text-xs text-slate-600">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand-primary" aria-hidden="true" />
        <p>
          {t.groups.rulesFootnote(
            cfg.points.win,
            cfg.points.draw,
            cfg.points.loss,
            cfg.groupTieBreakFinalMethod
          )}
        </p>
      </div>
    </div>
  );
}
