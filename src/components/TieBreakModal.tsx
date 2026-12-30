import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Hand } from 'lucide-react';
import type {
  ComputedGroupStandings,
  GroupFinalTieBreakMethod,
  TournamentSnapshotDTO,
} from '../../shared/tournament-engine';
import { ApiError, saveGroupTieBreak } from '../api/client';
import type { Translations } from '../i18n/translations';
import { ModalDialog } from './ModalDialog';

interface TieBreakModalProps {
  group: ComputedGroupStandings | null;
  finalMethod: GroupFinalTieBreakMethod;
  t: Translations;
  onClose: () => void;
  onSaved: (snapshot: TournamentSnapshotDTO) => void;
}

export function TieBreakModal({
  group,
  finalMethod,
  t,
  onClose,
  onSaved,
}: TieBreakModalProps) {
  const [orderedIds, setOrderedIds] = useState<string[]>([]);
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!group) return;
    setOrderedIds(group.unresolvedTies.flatMap((u) => u.teamIds));
    setConfirming(false);
    setError(null);
  }, [group]);

  if (!group) {
    return (
      <ModalDialog open={false} onClose={onClose} title="">
        <div />
      </ModalDialog>
    );
  }

  const teamNameMap = new Map(group.rows.map((r) => [r.teamId, r.teamName]));
  const baseRank = group.unresolvedTies[0]?.rankStart ?? 1;

  const move = (index: number, delta: -1 | 1) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= orderedIds.length) return;
    const copy = [...orderedIds];
    [copy[index], copy[nextIdx]] = [copy[nextIdx], copy[index]];
    setOrderedIds(copy);
  };

  const handleSave = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const snapshot = await saveGroupTieBreak(
        group.groupId,
        orderedIds,
        finalMethod === 'ROCK_PAPER_SCISSORS' ? 'Rock, Paper, Scissors' : 'Organizer draw'
      );
      onSaved(snapshot);
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save tie-break.');
      setConfirming(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalDialog
      open={Boolean(group)}
      onClose={onClose}
      closeLabel={t.common.close}
      lightDismiss={false}
      title={`${group.groupName} · ${
        finalMethod === 'ROCK_PAPER_SCISSORS'
          ? t.tieBreakMethods.ROCK_PAPER_SCISSORS
          : t.groups.resolveTieBtn
      }`}
      subtitle={t.tieBreakModal.subtitle}
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-4">
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950">
          <div className="flex items-start gap-2">
            <Hand className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            {finalMethod === 'ROCK_PAPER_SCISSORS' ? (
              <div className="space-y-1">
                <p className="font-bold">{t.tieBreakModal.rpsInstructionsTitle}</p>
                <ol className="list-decimal space-y-0.5 pl-4">
                  {t.tieBreakModal.rpsSteps.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
              </div>
            ) : (
              <p className="font-medium">{t.tieBreakModal.drawInstructions}</p>
            )}
          </div>
        </div>

        {confirming ? (
          <div className="space-y-3 rounded-xl border-2 border-brand-primary bg-slate-50 p-4">
            <p className="text-sm font-extrabold text-brand-primary">
              {t.tieBreakModal.confirmTitle}
            </p>
            <ol className="space-y-1.5 rounded-lg bg-white p-3 text-sm font-bold text-brand-primary">
              {orderedIds.map((id, idx) => (
                <li key={id}>
                  {t.tieBreakModal.placeLabel(baseRank + idx)}: {teamNameMap.get(id) ?? id}
                </li>
              ))}
            </ol>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                autoFocus
                disabled={submitting}
                onClick={() => setConfirming(false)}
                className="touch-target rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700"
              >
                {t.common.back}
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleSave}
                className="touch-target rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {submitting ? t.common.saving : t.editor.confirmSaveBtn}
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="space-y-2">
              <p className="text-xs font-bold text-slate-700">{t.tieBreakModal.sortPrompt}</p>
              {orderedIds.map((teamId, idx) => (
                <div
                  key={teamId}
                  className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3.5 py-2.5"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-primary text-xs font-extrabold text-white">
                      {baseRank + idx}.
                    </span>
                    <span className="text-sm font-bold text-brand-primary">
                      {teamNameMap.get(teamId) ?? teamId}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label={`Move ${teamNameMap.get(teamId)} up`}
                      disabled={idx === 0}
                      onClick={() => move(idx, -1)}
                      className="touch-target inline-flex items-center justify-center rounded-lg border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-30"
                    >
                      <ArrowUp className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Move ${teamNameMap.get(teamId)} down`}
                      disabled={idx === orderedIds.length - 1}
                      onClick={() => move(idx, 1)}
                      className="touch-target inline-flex items-center justify-center rounded-lg border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-30"
                    >
                      <ArrowDown className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-800"
              >
                {error}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="touch-target rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700"
              >
                {t.common.cancel}
              </button>
              <button
                type="button"
                onClick={() => setConfirming(true)}
                className="touch-target rounded-xl bg-brand-primary px-4 py-2 text-sm font-bold text-white hover:bg-brand-primary-light"
              >
                {t.tieBreakModal.applyOrder}
              </button>
            </div>
          </>
        )}
      </div>
    </ModalDialog>
  );
}
