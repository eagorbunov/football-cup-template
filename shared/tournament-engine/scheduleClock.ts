import type { ResolvedMatchDTO, ScheduleBreak, TournamentConfig } from './types';

export interface ClockParts {
  dateStr: string;
  timeStr: string;
  minutesOfDay: number;
}

export interface ScheduleLiveState {
  clock: ClockParts;
  isEventDay: boolean;
  manualLiveMatches: ResolvedMatchDTO[];
  scheduledLiveMatches: ResolvedMatchDTO[];
  awaitingResultMatches: ResolvedMatchDTO[];
  activeBreak: ScheduleBreak | null;
  isChangeover: boolean;
  nextKickOffTime: string | null;
}

export function parseTimeToMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return -1;
  return h * 60 + m;
}

export function getZonedClockParts(now: Date, timeZone = 'Europe/Berlin'): ClockParts {
  let formatter: Intl.DateTimeFormat;
  try {
    formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });
  } catch {
    formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'UTC',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });
  }

  const parts = formatter.formatToParts(now);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? '00';

  const year = get('year');
  const month = get('month');
  const day = get('day');
  const hour = Number(get('hour'));
  const minute = Number(get('minute'));

  return {
    dateStr: `${year}-${month}-${day}`,
    timeStr: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
    minutesOfDay: hour * 60 + minute,
  };
}

export function computeScheduleLiveState(
  now: Date,
  eventDate: string,
  config: TournamentConfig,
  matches: ResolvedMatchDTO[],
  overrideClock?: ClockParts
): ScheduleLiveState {
  const clock = overrideClock ?? getZonedClockParts(now, config.timezone || 'Europe/Berlin');
  const isEventDay = clock.dateStr === eventDate;

  const manualLiveMatches = matches.filter((m) => m.status === 'LIVE');
  const manualLiveIds = new Set(manualLiveMatches.map((m) => m.id));

  let scheduledLiveMatches: ResolvedMatchDTO[] = [];
  let awaitingResultMatches: ResolvedMatchDTO[] = [];
  let activeBreak: ScheduleBreak | null = null;

  if (isEventDay) {
    const mins = clock.minutesOfDay;

    scheduledLiveMatches = matches.filter((m) => {
      if (m.status !== 'UPCOMING' || manualLiveIds.has(m.id)) return false;
      const start = parseTimeToMinutes(m.scheduledTime);
      const end = parseTimeToMinutes(m.scheduledEndTime);
      return start >= 0 && end > start && mins >= start && mins < end;
    });

    awaitingResultMatches = matches.filter((m) => {
      if (m.status !== 'UPCOMING' || manualLiveIds.has(m.id)) return false;
      if (!m.teamAId || !m.teamBId) return false;
      const end = parseTimeToMinutes(m.scheduledEndTime);
      return end >= 0 && mins >= end;
    });

    activeBreak =
      config.scheduleBreaks.find((b) => {
        const start = parseTimeToMinutes(b.startTime);
        const end = parseTimeToMinutes(b.endTime);
        return start >= 0 && end > start && mins >= start && mins < end;
      }) ?? null;
  }

  const excludedIds = new Set([
    ...scheduledLiveMatches.map((s) => s.id),
    ...awaitingResultMatches.map((s) => s.id),
  ]);
  const upcomingNotLive = matches.filter(
    (m) => m.status === 'UPCOMING' && !excludedIds.has(m.id)
  );
  const nextKickOffTime = upcomingNotLive[0]?.scheduledTime ?? null;

  const firstStart = parseTimeToMinutes(config.firstKickOff);
  const lastEnd = parseTimeToMinutes(config.expectedEnd);
  const isChangeover =
    isEventDay &&
    manualLiveMatches.length === 0 &&
    scheduledLiveMatches.length === 0 &&
    activeBreak === null &&
    upcomingNotLive.length > 0 &&
    clock.minutesOfDay >= firstStart &&
    clock.minutesOfDay < lastEnd;

  return {
    clock,
    isEventDay,
    manualLiveMatches,
    scheduledLiveMatches,
    awaitingResultMatches,
    activeBreak,
    isChangeover,
    nextKickOffTime,
  };
}
