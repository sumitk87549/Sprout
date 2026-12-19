import type { FocusSessionRecord } from '@/types';

export type TimerClock = () => number;

export const systemTimerClock: TimerClock = () => Date.now();

export function toIsoTimestamp(epochMs: number): string {
  return new Date(epochMs).toISOString();
}

function timestampToMs(isoTimestamp: string): number {
  return Date.parse(isoTimestamp);
}

export function isActiveFocusSessionStatus(status: FocusSessionRecord['status']): boolean {
  return status === 'running' || status === 'paused';
}

export function isActiveFocusSession(session: FocusSessionRecord): boolean {
  return isActiveFocusSessionStatus(session.status);
}

export function createFocusSession({
  id,
  taskId = null,
  taskTitle,
  nowMs = systemTimerClock(),
}: {
  id: string;
  taskId?: string | null;
  taskTitle: string;
  nowMs?: number;
}): FocusSessionRecord {
  const nowIso = toIsoTimestamp(nowMs);

  return {
    id,
    taskId,
    taskTitle,
    startedAt: nowIso,
    pausedAt: null,
    endedAt: null,
    accumulatedPauseMs: 0,
    elapsedMs: null,
    status: 'running',
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export function calculateElapsedMs(
  session: FocusSessionRecord,
  nowMs = systemTimerClock(),
): number {
  const startedAtMs = timestampToMs(session.startedAt);
  const accumulatedPauseMs = Math.max(0, session.accumulatedPauseMs);
  const endMs =
    session.status === 'paused'
      ? session.pausedAt
        ? timestampToMs(session.pausedAt)
        : startedAtMs
      : nowMs;

  return Math.max(0, endMs - startedAtMs - accumulatedPauseMs);
}

export function getFocusSessionElapsedMs(
  session: FocusSessionRecord,
  nowMs = systemTimerClock(),
): number {
  if (session.status === 'stopped') {
    if (typeof session.elapsedMs === 'number') {
      return Math.max(0, session.elapsedMs);
    }

    const endedAtMs = session.endedAt ? timestampToMs(session.endedAt) : nowMs;
    const startedAtMs = timestampToMs(session.startedAt);
    return Math.max(0, endedAtMs - startedAtMs - Math.max(0, session.accumulatedPauseMs));
  }

  return calculateElapsedMs(session, nowMs);
}

function assertStatus(
  session: FocusSessionRecord,
  expectedStatus: FocusSessionRecord['status'],
  action: string,
): void {
  if (session.status !== expectedStatus) {
    throw new Error(`Cannot ${action} a focus session that is ${session.status}.`);
  }
}

export function pauseFocusSession(
  session: FocusSessionRecord,
  nowMs = systemTimerClock(),
): FocusSessionRecord {
  assertStatus(session, 'running', 'pause');

  return {
    ...session,
    pausedAt: toIsoTimestamp(nowMs),
    status: 'paused',
    updatedAt: toIsoTimestamp(nowMs),
  };
}

export function resumeFocusSession(
  session: FocusSessionRecord,
  nowMs = systemTimerClock(),
): FocusSessionRecord {
  assertStatus(session, 'paused', 'resume');
  if (!session.pausedAt) {
    throw new Error('Cannot resume a paused focus session without a pause timestamp.');
  }

  const pausedAtMs = timestampToMs(session.pausedAt);
  const pauseDurationMs = Math.max(0, nowMs - pausedAtMs);

  return {
    ...session,
    accumulatedPauseMs: session.accumulatedPauseMs + pauseDurationMs,
    pausedAt: null,
    status: 'running',
    updatedAt: toIsoTimestamp(nowMs),
  };
}

export function stopFocusSession(
  session: FocusSessionRecord,
  nowMs = systemTimerClock(),
): FocusSessionRecord {
  if (session.status === 'stopped') {
    throw new Error('Cannot stop a focus session that is already stopped.');
  }

  return {
    ...session,
    endedAt: toIsoTimestamp(nowMs),
    elapsedMs: getFocusSessionElapsedMs(session, nowMs),
    pausedAt: null,
    status: 'stopped',
    updatedAt: toIsoTimestamp(nowMs),
  };
}
