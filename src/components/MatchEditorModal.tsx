import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Minus, Plus, RotateCcw, Trash2 } from 'lucide-react';
import type {
  DownstreamImpactItem,
  MatchStatus,
  ResolvedMatchDTO,
  TieBreakMethod,
  TournamentConfig,
  TournamentSnapshotDTO,
} from '../../shared/tournament-engine';
import { ApiError, updateMatch } from '../api/client';
import type { Translations } from '../i18n/translations';
import { getMatchStageLabel } from './MatchCard';
import { ModalDialog } from './ModalDialog';

interface MatchEditorModalProps {
  match: ResolvedMatchDTO | null;
  config: TournamentConfig | null;
  t: Translations;
  onClose: () => void;
  onSaved: (snapshot: TournamentSnapshotDTO) => void;
  onUnauthorized: () => void;
}

type ConfirmAction = null | { type: 'FINISH' } | { type: 'CANCEL_RESULT' };

export function MatchEditorModal({
  match,
  config,
  t,
  onClose,
  onSaved,
  onUnauthorized,
}: MatchEditorModalProps) {
  const [scoreAInput, setScoreAInput] = useState('0');
  const [scoreBInput, setScoreBInput] = useState('0');
  const [tieBreakMethod, setTieBreakMethod] = useState<TieBreakMethod | null>(null);
  const [tieBreakWinnerId, setTieBreakWinnerId] = useState<string | null>(null);
  const [expectedVersion, setExpectedVersion] = useState(1);

  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);
  const [downstreamImpacts, setDownstreamImpacts] = useState<DownstreamImpactItem[] | null>(null);
  const [pendingStatusAfterImpact, setPendingStatusAfterImpact] = useState<MatchStatus | null>(null);
  const [versionConflictMatch, setVersionConflictMatch] = useState<ResolvedMatchDTO | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!match) return;
    setScoreAInput(String(match.regularScoreA ?? match.scoreA ?? 0));
    setScoreBInput(String(match.regularScoreB ?? match.scoreB ?? 0));
    setTieBreakMethod(match.tieBreakMethod);
    setTieBreakWinnerId(match.tieBreakWinnerId);
    setExpectedVersion(match.version);
    setConfirmAction(null);
    setDownstreamImpacts(null);
    setPendingStatusAfterImpact(null);
    setVersionConflictMatch(null);
    setError(null);
  }, [match]);

  if (!match || !config) {
    return (
      <ModalDialog open={false} onClose={onClose} title="">
        <div />
      </ModalDialog>
    );
  }

  const parseInputScore = (val: string): number => {
    if (val === '') return 0;
    const n = Number.parseInt(val, 10);
    return Number.isFinite(n) && n >= 0 ? Math.min(99, n) : 0;
  };

  const scoreA = parseInputScore(scoreAInput);
  const scoreB = parseInputScore(scoreBInput);
  const hasEmptyInput = scoreAInput.trim() === '' || scoreBInput.trim() === '';

  const isKnockout = match.stage !== 'GROUP';
  const needsKnockoutTieBreak = isKnockout && !hasEmptyInput && scoreA === scoreB;
  const bonus = config.knockoutTieBreakBonusGoal;

  const teamAName = match.teamAName ?? match.placeholderA ?? 'Team A';
  const teamBName = match.teamBName ?? match.placeholderB ?? 'Team B';

  const previewScoreA =
    needsKnockoutTieBreak && tieBreakWinnerId === match.teamAId ? scoreA + bonus : scoreA;
  const previewScoreB =
    needsKnockoutTieBreak && tieBreakWinnerId === match.teamBId ? scoreB + bonus : scoreB;

  const adjustScore = (side: 'A' | 'B', delta: number) => {
    setError(null);
    if (side === 'A') setScoreAInput(String(Math.max(0, Math.min(99, scoreA + delta))));
    else setScoreBInput(String(Math.max(0, Math.min(99, scoreB + delta))));
  };

  const handleDirectInput = (side: 'A' | 'B', raw: string) => {
    setError(null);
    const digitsOnly = raw.replace(/\D/g, '').slice(0, 2);
    const normalized = digitsOnly.length > 1 ? digitsOnly.replace(/^0+/, '') || '0' : digitsOnly;
    if (side === 'A') setScoreAInput(normalized);
    else setScoreBInput(normalized);
  };

  const handleInputBlur = (side: 'A' | 'B') => {
    if (side === 'A' && scoreAInput.trim() === '') setScoreAInput('0');
    if (side === 'B' && scoreBInput.trim() === '') setScoreBInput('0');
  };

  const validateBeforeConfirm = (): boolean => {
    setError(null);
    if (hasEmptyInput) {
      setError(t.editor.errEmptyScore);
      return false;
    }
    if (needsKnockoutTieBreak) {
      if (!tieBreakMethod) {
        setError(t.editor.errSelectMethod);
        return false;
      }
      if (!tieBreakWinnerId) {
        setError(t.editor.errSelectWinner);
        return false;
      }
    }
    return true;
  };

  const executeSave = async (targetStatus: MatchStatus, acknowledgeDownstreamImpact = false) => {
    setSubmitting(true);
    setError(null);
    try {
      const snapshot = await updateMatch(match.id, {
        status: targetStatus,
        scoreA: targetStatus === 'UPCOMING' ? null : scoreA,
        scoreB: targetStatus === 'UPCOMING' ? null : scoreB,
        tieBreakMethod:
          targetStatus === 'FINISHED' && needsKnockoutTieBreak ? tieBreakMethod : null,
        tieBreakWinnerId:
          targetStatus === 'FINISHED' && needsKnockoutTieBreak ? tieBreakWinnerId : null,
        expectedVersion,
        acknowledgeDownstreamImpact,
      });
      onSaved(snapshot);
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          onUnauthorized();
          onClose();
          return;
        }
        if (err.code === 'DOWNSTREAM_IMPACT_CONFIRMATION_REQUIRED' && err.impacts) {
          setConfirmAction(null);
          setDownstreamImpacts(err.impacts);
          setPendingStatusAfterImpact(targetStatus);
          return;
        }
        if (err.code === 'MATCH_VERSION_CONFLICT') {
          setConfirmAction(null);
          if (err.snapshot) onSaved(err.snapshot);
          if (err.currentMatch) setVersionConflictMatch(err.currentMatch);
          else setError(err.message);
          return;
        }
        setError(err.message);
        setConfirmAction(null);
      } else {
        setError('Network error while saving.');
        setConfirmAction(null);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const adoptFreshMatch = () => {
    if (!versionConflictMatch) return;
    setScoreAInput(String(versionConflictMatch.regularScoreA ?? versionConflictMatch.scoreA ?? 0));
    setScoreBInput(String(versionConflictMatch.regularScoreB ?? versionConflictMatch.scoreB ?? 0));
    setTieBreakMethod(versionConflictMatch.tieBreakMethod);
    setTieBreakWinnerId(versionConflictMatch.tieBreakWinnerId);
    setExpectedVersion(versionConflictMatch.version);
    setVersionConflictMatch(null);
    setError(null);
  };

  return (
    <ModalDialog
      open={Boolean(match)}
      onClose={onClose}
      closeLabel={t.common.close}
      lightDismiss={false}
      title={`${match.code} · ${t.common.field(match.field)} (${match.scheduledTime})`}
      subtitle={`${getMatchStageLabel(match, t)} · ${teamAName} – ${teamBName}`}
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-4">
        {versionConflictMatch && (
          <div
            role="alert"
            className="rounded-xl border-2 border-amber-400 bg-amber-50 p-3.5 text-xs text-amber-950"
          >
            <p className="font-bold">{t.editor.versionConflictTitle}</p>
            <p className="mt-1">
              {t.editor.versionConflictBody(
                `${versionConflictMatch.scoreA ?? '–'} : ${versionConflictMatch.scoreB ?? '–'}`,
                versionConflictMatch.status
              )}
            </p>
            <button
              type="button"
              onClick={adoptFreshMatch}
              className="touch-target mt-2 inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 font-bold text-white hover:bg-amber-700"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              {t.editor.loadLatestBtn}
            </button>
          </div>
        )}

        {downstreamImpacts && pendingStatusAfterImpact ? (
          <div className="space-y-3 rounded-2xl border-2 border-amber-400 bg-amber-50 p-4">
            <div className="flex items-start gap-2.5 text-amber-950">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
              <div className="text-sm">
                <p className="font-extrabold">{t.editor.downstreamTitle}</p>
                <p className="mt-1 text-xs">{t.editor.downstreamBody}</p>
              </div>
            </div>
            <ul className="space-y-1.5 rounded-xl bg-white p-3 text-xs text-slate-800">
              {downstreamImpacts.map((imp) => (
                <li
                  key={imp.matchId}
                  className="border-b border-slate-100 pb-1.5 last:border-0 last:pb-0"
                >
                  <span className="font-bold text-brand-primary">{imp.matchCode}</span>
                  {imp.currentScore ? ` (${imp.currentScore})` : ''}: {imp.currentTeams} →{' '}
                  <span className="font-semibold text-amber-800">{imp.expectedTeams}</span>
                </li>
              ))}
            </ul>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                autoFocus
                disabled={submitting}
                onClick={() => {
                  setDownstreamImpacts(null);
                  setPendingStatusAfterImpact(null);
                }}
                className="touch-target w-full rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700"
              >
                {t.common.cancel}
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => executeSave(pendingStatusAfterImpact, true)}
                className="touch-target w-full rounded-xl bg-amber-600 px-4 py-2 text-sm font-bold text-white hover:bg-amber-700 disabled:opacity-60"
              >
                {submitting ? t.common.saving : t.editor.saveAnywayBtn}
              </button>
            </div>
          </div>
        ) : confirmAction ? (
          <div className="space-y-4 rounded-2xl border-2 border-brand-primary bg-slate-50 p-4">
            <h2 className="text-base font-extrabold text-brand-primary">
              {confirmAction.type === 'CANCEL_RESULT'
                ? t.editor.confirmCancelTitle
                : t.editor.confirmFinishTitle}
            </h2>

            {confirmAction.type === 'CANCEL_RESULT' ? (
              <p className="text-sm text-slate-700">
                {t.editor.confirmCancelBody(match.code, `${teamAName} – ${teamBName}`)}
              </p>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-white p-4 text-center">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {t.editor.confirmFinalScoreLabel}
                </p>
                <div className="mt-2 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                  <span className="text-right text-sm font-bold text-brand-primary">
                    {teamAName}
                  </span>
                  <span className="tabular-nums rounded-xl bg-brand-primary px-3.5 py-1.5 text-2xl font-black text-white">
                    {`${previewScoreA} : ${previewScoreB}`}
                  </span>
                  <span className="text-left text-sm font-bold text-brand-primary">
                    {teamBName}
                  </span>
                </div>

                {needsKnockoutTieBreak && tieBreakMethod && tieBreakWinnerId && (
                  <p className="mt-2.5 rounded-lg bg-brand-accent-soft px-3 py-1.5 text-xs font-semibold text-brand-accent">
                    {t.tieBreakMethods[tieBreakMethod]} ·{' '}
                    {t.editor.officialPreview(
                      previewScoreA,
                      previewScoreB,
                      tieBreakWinnerId === match.teamAId ? teamAName : teamBName,
                      bonus
                    )}
                  </p>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                autoFocus
                disabled={submitting}
                onClick={() => setConfirmAction(null)}
                className="touch-target w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-100"
              >
                {t.editor.backToEdit}
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() =>
                  executeSave(confirmAction.type === 'CANCEL_RESULT' ? 'UPCOMING' : 'FINISHED')
                }
                className={`touch-target w-full rounded-xl px-5 py-2.5 text-sm font-extrabold text-white transition disabled:opacity-60 ${
                  confirmAction.type === 'CANCEL_RESULT'
                    ? 'bg-brand-accent hover:bg-brand-accent-dark'
                    : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                {submitting
                  ? t.common.saving
                  : confirmAction.type === 'CANCEL_RESULT'
                    ? t.editor.confirmCancelBtn
                    : t.editor.confirmSaveBtn}
              </button>
            </div>
          </div>
        ) : (
          <>
            {isKnockout && (
              <p className="rounded-xl bg-slate-100 px-3 py-2 text-xs font-medium text-slate-700">
                {t.editor.koRegularHint(config.matchDurationMinutes, bonus)}
              </p>
            )}

            {/* Team A */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
              <label
                htmlFor="score-input-a"
                className="mb-2 block text-center text-sm font-extrabold text-brand-primary"
              >
                {teamAName}
              </label>
              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  aria-label={`Decrease score for ${teamAName}`}
                  onClick={() => adjustScore('A', -1)}
                  disabled={scoreA <= 0}
                  className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-slate-300 bg-white text-brand-primary shadow-xs transition active:scale-95 disabled:opacity-35"
                >
                  <Minus className="h-6 w-6" aria-hidden="true" />
                </button>
                <input
                  id="score-input-a"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={2}
                  value={scoreAInput}
                  onFocus={(e) => e.currentTarget.select()}
                  onChange={(e) => handleDirectInput('A', e.target.value)}
                  onBlur={() => handleInputBlur('A')}
                  className="tabular-nums h-14 w-20 rounded-2xl border-2 border-slate-300 bg-white text-center text-3xl font-black text-brand-primary shadow-inner focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
                />
                <button
                  type="button"
                  aria-label={`Increase score for ${teamAName}`}
                  onClick={() => adjustScore('A', 1)}
                  disabled={scoreA >= 99}
                  className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-brand-primary text-white shadow-xs transition hover:bg-brand-primary-light active:scale-95 disabled:opacity-35"
                >
                  <Plus className="h-6 w-6" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Team B */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
              <label
                htmlFor="score-input-b"
                className="mb-2 block text-center text-sm font-extrabold text-brand-primary"
              >
                {teamBName}
              </label>
              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  aria-label={`Decrease score for ${teamBName}`}
                  onClick={() => adjustScore('B', -1)}
                  disabled={scoreB <= 0}
                  className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-slate-300 bg-white text-brand-primary shadow-xs transition active:scale-95 disabled:opacity-35"
                >
                  <Minus className="h-6 w-6" aria-hidden="true" />
                </button>
                <input
                  id="score-input-b"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={2}
                  value={scoreBInput}
                  onFocus={(e) => e.currentTarget.select()}
                  onChange={(e) => handleDirectInput('B', e.target.value)}
                  onBlur={() => handleInputBlur('B')}
                  className="tabular-nums h-14 w-20 rounded-2xl border-2 border-slate-300 bg-white text-center text-3xl font-black text-brand-primary shadow-inner focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
                />
                <button
                  type="button"
                  aria-label={`Increase score for ${teamBName}`}
                  onClick={() => adjustScore('B', 1)}
                  disabled={scoreB >= 99}
                  className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-brand-primary text-white shadow-xs transition hover:bg-brand-primary-light active:scale-95 disabled:opacity-35"
                >
                  <Plus className="h-6 w-6" aria-hidden="true" />
                </button>
              </div>
              <p className="mt-2 text-center text-[11px] text-slate-500">{t.editor.inputTip}</p>
            </div>

            {/* Knockout Tie-Break Selector */}
            {needsKnockoutTieBreak && (
              <div className="space-y-3 rounded-2xl border-2 border-brand-accent/35 bg-brand-accent-soft p-4">
                <p className="text-sm font-extrabold text-brand-accent">
                  {t.editor.tiedHeader(config.matchDurationMinutes, scoreA, scoreB, bonus)}
                </p>

                <div className="space-y-1.5">
                  <span className="block text-xs font-bold text-brand-primary">
                    {t.editor.chooseMethod}
                  </span>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {config.knockoutTieBreakMethods.map((method) => (
                      <button
                        key={method}
                        type="button"
                        onClick={() => {
                          setTieBreakMethod(method);
                          setError(null);
                        }}
                        className={`touch-target rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                          tieBreakMethod === method
                            ? 'border-brand-accent bg-brand-accent text-white'
                            : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                        }`}
                      >
                        {t.tieBreakMethods[method]}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="block text-xs font-bold text-brand-primary">
                    {t.editor.chooseWinner(bonus)}
                  </span>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => {
                        setTieBreakWinnerId(match.teamAId);
                        setError(null);
                      }}
                      className={`touch-target rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                        tieBreakWinnerId === match.teamAId
                          ? 'border-brand-primary bg-brand-primary text-white'
                          : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                      }`}
                    >
                      {teamAName}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTieBreakWinnerId(match.teamBId);
                        setError(null);
                      }}
                      className={`touch-target rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                        tieBreakWinnerId === match.teamBId
                          ? 'border-brand-primary bg-brand-primary text-white'
                          : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                      }`}
                    >
                      {teamBName}
                    </button>
                  </div>
                </div>

                {tieBreakMethod && tieBreakWinnerId && (
                  <div className="rounded-xl bg-white px-3 py-2 text-center text-xs font-bold text-brand-primary">
                    {t.editor.officialPreview(
                      previewScoreA,
                      previewScoreB,
                      tieBreakWinnerId === match.teamAId ? teamAName : teamBName,
                      bonus
                    )}
                  </div>
                )}
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-800"
              >
                {error}
              </div>
            )}

            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  if (validateBeforeConfirm()) setConfirmAction({ type: 'FINISH' });
                }}
                className="touch-target flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-extrabold text-white shadow-xs transition hover:bg-emerald-700"
              >
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                {match.status === 'FINISHED' ? t.editor.saveCorrected : t.editor.saveFinal}
              </button>

              <div className={match.status !== 'UPCOMING' ? 'grid grid-cols-2 gap-2' : ''}>
                {match.status !== 'UPCOMING' && (
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setConfirmAction({ type: 'CANCEL_RESULT' });
                    }}
                    className="touch-target flex items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-bold text-red-800 hover:bg-red-100"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    {t.editor.cancelResult}
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="touch-target w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                >
                  {t.common.cancel}
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </ModalDialog>
  );
}
