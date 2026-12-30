import type {
  AuditLogRecord,
  DownstreamImpactItem,
  MatchUpdateInput,
  ResolvedMatchDTO,
  TournamentSnapshotDTO,
} from '../../shared/tournament-engine';

export class ApiError extends Error {
  status: number;
  code?: string;
  impacts?: DownstreamImpactItem[];
  currentMatch?: ResolvedMatchDTO;
  snapshot?: TournamentSnapshotDTO;

  constructor(
    message: string,
    status: number,
    extras?: {
      code?: string;
      impacts?: DownstreamImpactItem[];
      currentMatch?: ResolvedMatchDTO;
      snapshot?: TournamentSnapshotDTO;
    }
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = extras?.code;
    this.impacts = extras?.impacts;
    this.currentMatch = extras?.currentMatch;
    this.snapshot = extras?.snapshot;
  }
}

const MUTATION_HEADERS = {
  'Content-Type': 'application/json',
  'X-Requested-With': 'fetch',
};

async function parseJsonSafe(res: Response): Promise<Record<string, unknown>> {
  try {
    return (await res.json()) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export async function fetchTournamentSnapshot(
  currentEtag: string | null
): Promise<
  | { notModified: true }
  | { notModified: false; snapshot: TournamentSnapshotDTO; etag: string | null }
> {
  const headers: Record<string, string> = {};
  if (currentEtag) headers['If-None-Match'] = currentEtag;

  const res = await fetch('/api/tournament', { method: 'GET', headers, cache: 'no-cache' });
  if (res.status === 304) return { notModified: true };

  if (!res.ok) {
    const body = await parseJsonSafe(res);
    throw new ApiError((body.error as string) || 'Failed to load tournament data.', res.status);
  }

  const snapshot = (await res.json()) as TournamentSnapshotDTO;
  return { notModified: false, snapshot, etag: res.headers.get('ETag') };
}

export async function fetchSession(): Promise<{
  authenticated: boolean;
  isDevEnvironment: boolean;
}> {
  const res = await fetch('/api/auth/session', { cache: 'no-store' });
  if (!res.ok) return { authenticated: false, isDevEnvironment: false };
  return (await res.json()) as { authenticated: boolean; isDevEnvironment: boolean };
}

export async function loginCoach(password: string): Promise<void> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: MUTATION_HEADERS,
    body: JSON.stringify({ password }),
  });

  if (!res.ok) {
    const body = await parseJsonSafe(res);
    throw new ApiError((body.error as string) || 'Sign in failed.', res.status);
  }
}

export async function logoutCoach(): Promise<void> {
  await fetch('/api/auth/logout', { method: 'POST', headers: MUTATION_HEADERS });
}

export async function updateMatch(
  matchId: string,
  payload: MatchUpdateInput
): Promise<TournamentSnapshotDTO> {
  const res = await fetch(`/api/admin/matches/${encodeURIComponent(matchId)}`, {
    method: 'PATCH',
    headers: MUTATION_HEADERS,
    body: JSON.stringify(payload),
  });

  const body = await parseJsonSafe(res);
  if (!res.ok) {
    throw new ApiError((body.error as string) || 'Could not save match.', res.status, {
      code: body.code as string | undefined,
      impacts: body.impacts as DownstreamImpactItem[] | undefined,
      currentMatch: body.currentMatch as ResolvedMatchDTO | undefined,
      snapshot: body.snapshot as TournamentSnapshotDTO | undefined,
    });
  }

  return body.snapshot as TournamentSnapshotDTO;
}

export async function resetSyncMatch(
  matchId: string,
  expectedVersion: number
): Promise<TournamentSnapshotDTO> {
  const res = await fetch(`/api/admin/matches/${encodeURIComponent(matchId)}/reset-sync`, {
    method: 'POST',
    headers: MUTATION_HEADERS,
    body: JSON.stringify({ expectedVersion }),
  });

  const body = await parseJsonSafe(res);
  if (!res.ok) {
    throw new ApiError((body.error as string) || 'Reset failed.', res.status, {
      code: body.code as string | undefined,
      snapshot: body.snapshot as TournamentSnapshotDTO | undefined,
    });
  }

  return body.snapshot as TournamentSnapshotDTO;
}

export async function saveGroupTieBreak(
  groupId: string,
  orderedTeamIds: string[],
  note?: string
): Promise<TournamentSnapshotDTO> {
  const res = await fetch(`/api/admin/groups/${encodeURIComponent(groupId)}/tie-break`, {
    method: 'PUT',
    headers: MUTATION_HEADERS,
    body: JSON.stringify({ orderedTeamIds, note }),
  });

  const body = await parseJsonSafe(res);
  if (!res.ok) {
    throw new ApiError((body.error as string) || 'Could not save tie-break.', res.status);
  }

  return body.snapshot as TournamentSnapshotDTO;
}

export async function fetchAuditLogs(): Promise<AuditLogRecord[]> {
  const res = await fetch('/api/admin/audit-logs', { cache: 'no-store' });
  if (!res.ok) {
    const body = await parseJsonSafe(res);
    throw new ApiError((body.error as string) || 'Failed to load audit log.', res.status);
  }
  const body = (await res.json()) as { logs: AuditLogRecord[] };
  return body.logs;
}

export async function devResetTournament(
  mode: 'clean' | 'group_complete' | 'full_tournament'
): Promise<TournamentSnapshotDTO> {
  const res = await fetch('/api/admin/dev/reset', {
    method: 'POST',
    headers: MUTATION_HEADERS,
    body: JSON.stringify({ mode }),
  });
  const body = await parseJsonSafe(res);
  if (!res.ok) {
    throw new ApiError((body.error as string) || 'Reset failed.', res.status);
  }
  return body.snapshot as TournamentSnapshotDTO;
}
