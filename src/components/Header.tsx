import {
  BookOpen,
  ClipboardList,
  Lock,
  LogOut,
  RefreshCw,
  ShieldCheck,
  WifiOff,
} from 'lucide-react';
import type { AppLanguage, TournamentSnapshotDTO } from '../../shared/tournament-engine';
import { formatEventDate, type Translations } from '../i18n/translations';

interface HeaderProps {
  tournament: TournamentSnapshotDTO['tournament'] | null;
  lang: AppLanguage;
  t: Translations;
  isCoach: boolean;
  isOffline: boolean;
  isRefreshing: boolean;
  lastSyncedAt: Date | null;
  onToggleLanguage: () => void;
  onRefresh: () => void;
  onOpenRules: () => void;
  onOpenLogin: () => void;
  onOpenAuditLogs: () => void;
  onLogout: () => void;
  onReplayIntro?: () => void;
}

export function Header({
  tournament,
  lang,
  t,
  isCoach,
  isOffline,
  isRefreshing,
  lastSyncedAt,
  onToggleLanguage,
  onRefresh,
  onOpenRules,
  onOpenLogin,
  onOpenAuditLogs,
  onLogout,
  onReplayIntro,
}: HeaderProps) {
  const syncLabel = lastSyncedAt
    ? lastSyncedAt.toLocaleTimeString(lang === 'de' ? 'de-DE' : 'en-GB', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : null;

  const logoPath = tournament?.config.theme.logoPath || '/icons/club-logo.svg';
  const dateLabel = tournament ? formatEventDate(tournament.eventDate, lang) : '';

  return (
    <header className="sticky top-0 z-30 border-b-4 border-brand-accent bg-brand-primary text-white shadow-md">
      <div className="mx-auto max-w-6xl px-3 py-2.5 sm:px-6 sm:py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Brand & Event Title */}
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={onReplayIntro}
              aria-label={tournament?.name ?? 'Club Logo'}
              className="shrink-0 rounded-xl bg-white/95 p-1 shadow-sm transition hover:scale-105 active:scale-95"
            >
              <img
                src={logoPath}
                alt={tournament?.organizer ?? 'Club Crest'}
                className="h-9 w-9 object-contain sm:h-10 sm:w-10"
              />
            </button>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <h1 className="text-base font-extrabold tracking-tight text-white sm:text-xl">
                  {tournament?.name ?? 'Football Cup Live'}
                </h1>
                {tournament?.config.category && (
                  <span className="inline-flex items-center rounded-md bg-brand-accent px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white">
                    {tournament.config.category}
                  </span>
                )}
              </div>
              {tournament && (
                <p className="text-xs text-slate-200/85">
                  {tournament.organizer} · {dateLabel}
                  <span className="hidden sm:inline"> · {tournament.venue}</span>
                </p>
              )}
            </div>
          </div>

          {/* Right Action Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Live EN / DE Switcher */}
            <button
              type="button"
              onClick={onToggleLanguage}
              aria-label={lang === 'en' ? 'Auf Deutsch umschalten' : 'Switch to English'}
              className="touch-target inline-flex items-center rounded-lg border border-white/20 bg-white/10 px-2 py-1 text-xs font-extrabold uppercase tracking-wider text-white transition hover:bg-white/20"
            >
              {lang === 'en' ? 'DE' : 'EN'}
            </button>

            <button
              type="button"
              onClick={onRefresh}
              aria-label={t.header.refresh}
              title={syncLabel ? t.header.syncedAt(syncLabel) : t.header.refresh}
              className="touch-target inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1.5 text-xs font-medium text-slate-100 transition hover:bg-white/20"
            >
              {isOffline ? (
                <WifiOff className="h-4 w-4 text-amber-300" aria-hidden="true" />
              ) : (
                <RefreshCw
                  className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
              )}
              <span className="hidden md:inline">
                {isOffline ? t.header.offline : syncLabel ? t.header.syncedAt(syncLabel) : t.header.refresh}
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenRules}
              aria-label={t.header.rules}
              className="touch-target inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1.5 text-xs font-medium text-slate-100 transition hover:bg-white/20"
            >
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">{t.header.rules}</span>
            </button>

            {isCoach ? (
              <>
                <button
                  type="button"
                  onClick={onOpenAuditLogs}
                  aria-label={t.header.auditLog}
                  className="touch-target inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1.5 text-xs font-medium text-slate-100 transition hover:bg-white/20"
                >
                  <ClipboardList className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden lg:inline">{t.header.auditLog}</span>
                </button>
                <button
                  type="button"
                  onClick={onLogout}
                  aria-label={t.header.coachLogout}
                  className="touch-target inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700"
                >
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden sm:inline">{t.header.coach}</span>
                  <LogOut className="h-3.5 w-3.5 opacity-80" aria-hidden="true" />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onOpenLogin}
                aria-label={t.header.coachLogin}
                className="touch-target inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-white/15 hover:text-white"
              >
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.header.coachLogin}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {isOffline && (
        <div className="bg-amber-500 px-3 py-1.5 text-center text-xs font-semibold text-slate-950">
          {t.header.offlineBanner}
        </div>
      )}
    </header>
  );
}
