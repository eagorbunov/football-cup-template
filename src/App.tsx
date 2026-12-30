import { useEffect, useMemo, useState } from 'react';
import { FlaskConical } from 'lucide-react';
import {
  computeScheduleLiveState,
  parseTimeToMinutes,
  type AppLanguage,
  type ClockParts,
  type ResolvedMatchDTO,
} from '../shared/tournament-engine';
import { ApiError, devResetTournament, logoutCoach, resetSyncMatch } from './api/client';
import { AuditLogModal } from './components/AuditLogModal';
import { Header } from './components/Header';
import { KickoffIntroSplash } from './components/KickoffIntroSplash';
import { LoginModal } from './components/LoginModal';
import { MatchEditorModal } from './components/MatchEditorModal';
import { DesktopNavigation, MobileBottomNavigation, type NavTab } from './components/Navigation';
import { RulesModal } from './components/RulesModal';
import { TieBreakModal } from './components/TieBreakModal';
import { useTournament } from './hooks/useTournament';
import { TRANSLATIONS } from './i18n/translations';
import { applyTournamentTheme } from './theme/applyTheme';
import { GroupsView } from './views/GroupsView';
import { LiveDashboard } from './views/LiveDashboard';
import { PlayoffsView } from './views/PlayoffsView';
import { ScheduleView } from './views/ScheduleView';

export function App() {
  const {
    snapshot,
    loading,
    error,
    isOffline,
    isRefreshing,
    lastSyncedAt,
    isCoach,
    isDevEnvironment,
    setIsCoach,
    applySnapshot,
    refresh,
    refreshSession,
  } = useTournament();

  const [lang, setLang] = useState<AppLanguage>(() => {
    try {
      const saved = localStorage.getItem('fct_lang');
      if (saved === 'en' || saved === 'de') return saved;
    } catch {
      // ignore
    }
    return 'en';
  });
  const [langInitializedFromConfig, setLangInitializedFromConfig] = useState(false);

  const [activeTab, setActiveTab] = useState<NavTab>('live');
  const [rulesOpen, setRulesOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [auditOpen, setAuditOpen] = useState(false);
  const [editingMatch, setEditingMatch] = useState<ResolvedMatchDTO | null>(null);
  const [tieBreakGroupId, setTieBreakGroupId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [devBusy, setDevBusy] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [showIntro, setShowIntro] = useState(false);

  // Apply dynamic club theme & default language from tournament config
  useEffect(() => {
    if (!snapshot) return;
    applyTournamentTheme(snapshot.tournament.config.theme, snapshot.tournament.name);

    if (!langInitializedFromConfig) {
      setLangInitializedFromConfig(true);
      try {
        if (!localStorage.getItem('fct_lang')) {
          setLang(snapshot.tournament.config.language);
        }
      } catch {
        setLang(snapshot.tournament.config.language);
      }

      if (snapshot.tournament.config.theme.introAnimation) {
        try {
          if (sessionStorage.getItem('fct_intro_seen') !== '1') {
            setShowIntro(true);
          }
        } catch {
          // ignore
        }
      }
    }

    if (!snapshot.hasKnockoutStage && activeTab === 'playoffs') {
      setActiveTab('groups');
    }
  }, [snapshot, langInitializedFromConfig, activeTab]);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 15_000);
    return () => window.clearInterval(id);
  }, []);

  const t = TRANSLATIONS[lang];

  const toggleLanguage = () => {
    const next: AppLanguage = lang === 'en' ? 'de' : 'en';
    setLang(next);
    try {
      localStorage.setItem('fct_lang', next);
    } catch {
      // ignore
    }
  };

  const handleFinishIntro = () => {
    setShowIntro(false);
    try {
      sessionStorage.setItem('fct_intro_seen', '1');
    } catch {
      // ignore
    }
  };

  const previewClockOverride = useMemo<ClockParts | undefined>(() => {
    if (!isDevEnvironment || !snapshot) return undefined;
    const params = new URLSearchParams(window.location.search);
    const pt = params.get('previewTime');
    if (!pt || !/^\d{2}:\d{2}$/.test(pt)) return undefined;
    const mins = parseTimeToMinutes(pt);
    if (mins < 0 || mins >= 24 * 60) return undefined;
    return { dateStr: snapshot.tournament.eventDate, timeStr: pt, minutesOfDay: mins };
  }, [isDevEnvironment, snapshot]);

  const scheduleState = useMemo(() => {
    if (!snapshot) return null;
    return computeScheduleLiveState(
      now,
      snapshot.tournament.eventDate,
      snapshot.tournament.config,
      snapshot.matches,
      previewClockOverride
    );
  }, [now, snapshot, previewClockOverride]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 4000);
  };

  const handleLogout = async () => {
    await logoutCoach();
    setIsCoach(false);
    setEditingMatch(null);
    setTieBreakGroupId(null);
    showToast(t.toasts.loggedOut);
  };

  const handleResetSync = async (match: ResolvedMatchDTO) => {
    const confirmed = window.confirm(`${t.matchCard.resetAndSync} (${match.code})?`);
    if (!confirmed) return;
    try {
      const next = await resetSyncMatch(match.id, match.version);
      applySnapshot(next);
      showToast(t.toasts.resetDone(match.code));
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setIsCoach(false);
        showToast(t.toasts.sessionExpired);
      } else {
        showToast(err instanceof Error ? err.message : 'Reset failed.');
      }
    }
  };

  const handleDevReset = async (mode: 'clean' | 'group_complete' | 'full_tournament') => {
    setDevBusy(true);
    try {
      const next = await devResetTournament(mode);
      applySnapshot(next);
      showToast(
        mode === 'clean'
          ? t.toasts.devClean
          : mode === 'group_complete'
            ? t.toasts.devGroups
            : t.toasts.devFull
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Dev reset failed.');
    } finally {
      setDevBusy(false);
    }
  };

  const liveCount = scheduleState
    ? scheduleState.manualLiveMatches.length + scheduleState.scheduledLiveMatches.length
    : 0;
  const hasAttentionGroups = snapshot ? snapshot.groups.some((g) => g.hasUnresolvedTie) : false;
  const hasAttentionPlayoffs = snapshot ? snapshot.hasAnyConflict : false;
  const hasKnockoutStage = snapshot?.hasKnockoutStage ?? true;

  const selectedTieBreakGroup =
    snapshot && tieBreakGroupId
      ? snapshot.groups.find((g) => g.groupId === tieBreakGroupId) ?? null
      : null;

  return (
    <div className="min-h-dvh bg-slate-50 pb-24 md:pb-10">
      <KickoffIntroSplash
        visible={showIntro}
        tournament={snapshot?.tournament ?? null}
        t={t}
        onFinish={handleFinishIntro}
      />

      <Header
        tournament={snapshot?.tournament ?? null}
        lang={lang}
        t={t}
        isCoach={isCoach}
        isOffline={isOffline}
        isRefreshing={isRefreshing}
        lastSyncedAt={lastSyncedAt}
        onToggleLanguage={toggleLanguage}
        onRefresh={() => void refresh(true)}
        onOpenRules={() => setRulesOpen(true)}
        onOpenLogin={() => setLoginOpen(true)}
        onOpenAuditLogs={() => setAuditOpen(true)}
        onLogout={() => void handleLogout()}
        onReplayIntro={
          snapshot?.tournament.config.theme.introAnimation ? () => setShowIntro(true) : undefined
        }
      />

      <DesktopNavigation
        activeTab={activeTab}
        onChange={setActiveTab}
        t={t}
        hasKnockoutStage={hasKnockoutStage}
        liveCount={liveCount}
        hasAttentionGroups={hasAttentionGroups}
        hasAttentionPlayoffs={hasAttentionPlayoffs}
      />

      {isCoach && (
        <div className="border-b border-emerald-200 bg-emerald-50">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs text-emerald-950 sm:px-6">
            <p className="font-semibold">{t.live.coachBanner}</p>
            {isDevEnvironment && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 font-bold text-emerald-800">
                  <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
                  {t.live.devDataLabel}
                </span>
                <button
                  type="button"
                  disabled={devBusy}
                  onClick={() => void handleDevReset('clean')}
                  className="rounded-lg border border-emerald-300 bg-white px-2 py-1 font-bold text-emerald-900 hover:bg-emerald-100"
                >
                  {t.live.devEmpty}
                </button>
                <button
                  type="button"
                  disabled={devBusy}
                  onClick={() => void handleDevReset('group_complete')}
                  className="rounded-lg border border-emerald-300 bg-white px-2 py-1 font-bold text-emerald-900 hover:bg-emerald-100"
                >
                  {t.live.devAfterGroups}
                </button>
                <button
                  type="button"
                  disabled={devBusy}
                  onClick={() => void handleDevReset('full_tournament')}
                  className="rounded-lg border border-emerald-300 bg-white px-2 py-1 font-bold text-emerald-900 hover:bg-emerald-100"
                >
                  {t.live.devFull}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <main className="mx-auto max-w-6xl px-3 py-5 sm:px-6 sm:py-6">
        {loading && !snapshot ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white py-16 text-center">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-primary border-t-transparent" />
            <p className="mt-3 text-sm font-semibold text-slate-600">{t.common.loading}</p>
          </div>
        ) : !snapshot ? (
          <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
            <p className="text-sm font-bold text-red-900">{error ?? 'Failed to load data.'}</p>
            <button
              type="button"
              onClick={() => void refresh(true)}
              className="touch-target mt-3 rounded-xl bg-brand-primary px-4 py-2 text-xs font-bold text-white"
            >
              {t.common.retry}
            </button>
          </div>
        ) : (
          <>
            {error && !isOffline && (
              <div
                role="status"
                className="mb-4 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900"
              >
                {error}
              </div>
            )}

            {activeTab === 'live' && scheduleState && (
              <LiveDashboard
                snapshot={snapshot}
                scheduleState={scheduleState}
                isPreviewClock={Boolean(previewClockOverride)}
                lang={lang}
                t={t}
                isCoach={isCoach}
                onEditMatch={setEditingMatch}
                onResetSyncMatch={(m) => void handleResetSync(m)}
                onNavigate={setActiveTab}
                onOpenGroupTieBreak={setTieBreakGroupId}
              />
            )}

            {activeTab === 'schedule' && (
              <ScheduleView
                snapshot={snapshot}
                t={t}
                isCoach={isCoach}
                onEditMatch={setEditingMatch}
                onResetSyncMatch={(m) => void handleResetSync(m)}
              />
            )}

            {activeTab === 'groups' && (
              <GroupsView
                snapshot={snapshot}
                t={t}
                isCoach={isCoach}
                onOpenGroupTieBreak={setTieBreakGroupId}
              />
            )}

            {activeTab === 'playoffs' && hasKnockoutStage && (
              <PlayoffsView
                snapshot={snapshot}
                t={t}
                isCoach={isCoach}
                onEditMatch={setEditingMatch}
                onResetSyncMatch={(m) => void handleResetSync(m)}
              />
            )}
          </>
        )}
      </main>

      <MobileBottomNavigation
        activeTab={activeTab}
        onChange={setActiveTab}
        t={t}
        hasKnockoutStage={hasKnockoutStage}
        liveCount={liveCount}
        hasAttentionGroups={hasAttentionGroups}
        hasAttentionPlayoffs={hasAttentionPlayoffs}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 left-1/2 z-40 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 rounded-xl bg-brand-primary px-4 py-3 text-center text-xs font-bold text-white shadow-lg md:bottom-6"
        >
          {toast}
        </div>
      )}

      <RulesModal
        open={rulesOpen}
        tournament={snapshot?.tournament ?? null}
        hasKnockoutStage={hasKnockoutStage}
        lang={lang}
        t={t}
        onClose={() => setRulesOpen(false)}
      />

      <LoginModal
        open={loginOpen}
        t={t}
        onClose={() => setLoginOpen(false)}
        onSuccess={() => {
          setIsCoach(true);
          setLoginOpen(false);
          void refreshSession();
          showToast(t.toasts.loggedIn);
        }}
      />

      <MatchEditorModal
        match={editingMatch}
        config={snapshot?.tournament.config ?? null}
        t={t}
        onClose={() => setEditingMatch(null)}
        onSaved={(next) => {
          applySnapshot(next);
          showToast(t.toasts.saved);
        }}
        onUnauthorized={() => {
          setIsCoach(false);
          showToast(t.toasts.sessionExpired);
        }}
      />

      <TieBreakModal
        group={selectedTieBreakGroup}
        finalMethod={snapshot?.tournament.config.groupTieBreakFinalMethod ?? 'ROCK_PAPER_SCISSORS'}
        t={t}
        onClose={() => setTieBreakGroupId(null)}
        onSaved={(next) => {
          applySnapshot(next);
          showToast(t.toasts.tieBreakSaved);
        }}
      />

      <AuditLogModal
        open={auditOpen}
        matches={snapshot?.matches ?? []}
        lang={lang}
        t={t}
        onClose={() => setAuditOpen(false)}
      />
    </div>
  );
}
