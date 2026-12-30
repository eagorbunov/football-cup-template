import { useState, type FormEvent } from 'react';
import { Lock } from 'lucide-react';
import { ApiError, loginCoach } from '../api/client';
import type { Translations } from '../i18n/translations';
import { ModalDialog } from './ModalDialog';

interface LoginModalProps {
  open: boolean;
  t: Translations;
  onClose: () => void;
  onSuccess: () => void;
}

export function LoginModal({ open, t, onClose, onSuccess }: LoginModalProps) {
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleClose = () => {
    setPassword('');
    setError(null);
    onClose();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!password.trim()) {
      setError(t.login.errEmpty);
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await loginCoach(password);
      setPassword('');
      onSuccess();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Sign in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalDialog
      open={open}
      onClose={handleClose}
      closeLabel={t.common.close}
      title={t.login.title}
      subtitle={t.login.subtitle}
      maxWidthClass="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-xs text-slate-600">{t.login.description}</p>

        <div>
          <label htmlFor="coach-password-input" className="block text-sm font-bold text-brand-primary">
            {t.login.passwordLabel}
          </label>
          <div className="relative mt-1.5">
            <Lock
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="coach-password-input"
              type="password"
              autoComplete="current-password"
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={submitting}
              placeholder={t.login.placeholder}
              className="touch-target w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3 text-base text-slate-900 focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
            />
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-800"
          >
            {error}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={handleClose}
            disabled={submitting}
            className="touch-target rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            {t.common.cancel}
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="touch-target rounded-xl bg-brand-primary px-5 py-2 text-sm font-bold text-white transition hover:bg-brand-primary-light disabled:opacity-60"
          >
            {submitting ? t.login.checking : t.login.submit}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}
