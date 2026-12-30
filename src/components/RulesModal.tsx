import type { AppLanguage, TournamentSnapshotDTO } from '../../shared/tournament-engine';
import { formatEventDate, type Translations } from '../i18n/translations';
import { ModalDialog } from './ModalDialog';

interface RulesModalProps {
  open: boolean;
  tournament: TournamentSnapshotDTO['tournament'] | null;
  hasKnockoutStage: boolean;
  lang: AppLanguage;
  t: Translations;
  onClose: () => void;
}

export function RulesModal({
  open,
  tournament,
  hasKnockoutStage,
  lang,
  t,
  onClose,
}: RulesModalProps) {
  if (!tournament) return null;
  const cfg = tournament.config;
  const methodsText = cfg.knockoutTieBreakMethods.map((m) => t.tieBreakMethods[m]).join(' → ');

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      closeLabel={t.common.close}
      title={t.rulesModal.title}
      subtitle={`${tournament.name} · ${tournament.organizer}`}
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-4 text-sm text-slate-700">
        <section className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-xs sm:grid-cols-3">
          <div>
            <span className="block font-semibold text-slate-500">{t.rulesModal.date}</span>
            <span className="font-bold text-brand-primary">
              {formatEventDate(tournament.eventDate, lang)}
            </span>
          </div>
          <div>
            <span className="block font-semibold text-slate-500">{t.rulesModal.arrivalKickoff}</span>
            <span className="font-bold text-brand-primary">
              {cfg.arrivalTime} / {cfg.firstKickOff}
            </span>
          </div>
          <div>
            <span className="block font-semibold text-slate-500">{t.rulesModal.expectedEnd}</span>
            <span className="font-bold text-brand-primary">~{cfg.expectedEnd}</span>
          </div>
          <div>
            <span className="block font-semibold text-slate-500">{t.rulesModal.format}</span>
            <span className="font-bold text-brand-primary">{cfg.category}</span>
          </div>
          <div>
            <span className="block font-semibold text-slate-500">{t.rulesModal.matchDuration}</span>
            <span className="font-bold text-brand-primary">{cfg.matchDurationMinutes} min</span>
          </div>
          <div>
            <span className="block font-semibold text-slate-500">{t.rulesModal.fields}</span>
            <span className="font-bold text-brand-primary">{cfg.fields}</span>
          </div>
        </section>

        <section>
          <h2 className="font-bold text-brand-primary">{t.rulesModal.groupSectionTitle}</h2>
          <p className="mt-1 text-xs sm:text-sm">
            {t.groups.rulesFootnote(
              cfg.points.win,
              cfg.points.draw,
              cfg.points.loss,
              cfg.groupTieBreakFinalMethod
            )}
          </p>
        </section>

        {hasKnockoutStage && (
          <section className="rounded-xl border border-brand-accent/25 bg-brand-accent-soft p-3.5">
            <h2 className="font-bold text-brand-accent">{t.rulesModal.koSectionTitle}</h2>
            <p className="mt-1 text-xs text-slate-800 sm:text-sm">
              {t.playoffs.koRuleBanner(
                cfg.matchDurationMinutes,
                methodsText,
                cfg.knockoutTieBreakBonusGoal
              )}
            </p>
            <p className="mt-2 rounded-lg bg-white px-3 py-2 text-xs font-semibold text-brand-primary">
              {cfg.knockoutTieBreakBonusGoal === 1
                ? t.rulesModal.bonusNote
                : t.rulesModal.noBonusNote}
            </p>
          </section>
        )}

        <section>
          <h2 className="font-bold text-brand-primary">{t.rulesModal.venueSectionTitle}</h2>
          <p className="mt-1">{tournament.venue}</p>
        </section>
      </div>
    </ModalDialog>
  );
}
