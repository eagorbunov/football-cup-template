import { useCallback, useEffect, useRef, useState } from 'react';
import type { TournamentSnapshotDTO } from '../../shared/tournament-engine';
import { fetchSession, fetchTournamentSnapshot } from '../api/client';

const BASE_POLL_MS = 5_000;
const MAX_BACKOFF_MS = 20_000;

export function useTournament() {
  const [snapshot, setSnapshot] = useState<TournamentSnapshotDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);

  const [isCoach, setIsCoach] = useState(false);
  const [isDevEnvironment, setIsDevEnvironment] = useState(false);

  const etagRef = useRef<string | null>(null);
  const consecutiveErrorsRef = useRef(0);
  const timerRef = useRef<number | null>(null);
  const mountedRef = useRef(true);

  const applySnapshot = useCallback((next: TournamentSnapshotDTO) => {
    setSnapshot(next);
    etagRef.current = `"${next.tournament.id}-v${next.tournament.stateVersion}-${next.tournament.updatedAt}"`;
    setLastSyncedAt(new Date());
    setError(null);
    consecutiveErrorsRef.current = 0;
  }, []);

  const refresh = useCallback(async (force = false) => {
    if (!mountedRef.current) return;
    if (force) setIsRefreshing(true);

    try {
      const result = await fetchTournamentSnapshot(force ? null : etagRef.current);
      if (!mountedRef.current) return;

      if (!result.notModified) {
        setSnapshot(result.snapshot);
        etagRef.current =
          result.etag ??
          `"${result.snapshot.tournament.id}-v${result.snapshot.tournament.stateVersion}-${result.snapshot.tournament.updatedAt}"`;
      }
      setLastSyncedAt(new Date());
      setError(null);
      setIsOffline(false);
      consecutiveErrorsRef.current = 0;
    } catch (err) {
      if (!mountedRef.current) return;
      consecutiveErrorsRef.current += 1;
      if (!navigator.onLine) setIsOffline(true);
      setError(err instanceof Error ? err.message : 'Connection interrupted.');
    } finally {
      if (mountedRef.current) {
        setLoading(false);
        setIsRefreshing(false);
      }
    }
  }, []);

  const refreshSession = useCallback(async () => {
    try {
      const s = await fetchSession();
      if (mountedRef.current) {
        setIsCoach(s.authenticated);
        setIsDevEnvironment(s.isDevEnvironment);
      }
    } catch {
      // Ignore transient errors
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    void refresh(true);
    void refreshSession();

    const scheduleNext = () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      const delay = Math.min(
        BASE_POLL_MS * Math.pow(1.5, consecutiveErrorsRef.current),
        MAX_BACKOFF_MS
      );
      timerRef.current = window.setTimeout(async () => {
        if (document.visibilityState === 'visible') {
          await refresh(false);
        }
        if (mountedRef.current) scheduleNext();
      }, delay);
    };

    scheduleNext();

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') void refresh(false);
    };
    const handleOnline = () => {
      setIsOffline(false);
      void refresh(false);
    };
    const handleOffline = () => setIsOffline(true);

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      mountedRef.current = false;
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [refresh, refreshSession]);

  return {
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
  };
}
