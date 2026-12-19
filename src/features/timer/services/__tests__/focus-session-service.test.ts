import { toDateKey } from '@/lib/date';
import type { FocusSessionDaySummary, FocusSessionRecord } from '@/types';

import { getFocusSessionElapsedMs, type TimerClock } from '../../domain/focus-session';
import {
  ActiveFocusSessionExistsError,
  type FocusSessionRepository,
} from '../focus-session-repository';
import { createFocusSessionService } from '../focus-session-service';

class InMemoryFocusSessionRepository implements FocusSessionRepository {
  readonly sessions = new Map<string, FocusSessionRecord>();

  async getActiveSession(): Promise<FocusSessionRecord | null> {
    return (
      [...this.sessions.values()].find(
        (session) => session.status === 'running' || session.status === 'paused',
      ) ?? null
    );
  }

  async getSessionById(id: string): Promise<FocusSessionRecord | null> {
    return this.sessions.get(id) ?? null;
  }

  async listSessions(limit = 20): Promise<FocusSessionRecord[]> {
    return [...this.sessions.values()]
      .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt))
      .slice(0, limit);
  }

  async listSessionsStartedBetween(
    startIso: string,
    endIso: string,
    limit?: number,
  ): Promise<FocusSessionRecord[]> {
    const start = Date.parse(startIso);
    const end = Date.parse(endIso);
    const sessions = [...this.sessions.values()]
      .filter((session) => {
        const startedAt = Date.parse(session.startedAt);
        return startedAt >= start && startedAt < end;
      })
      .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt));
    return limit === undefined ? sessions : sessions.slice(0, limit);
  }

  async listSessionStartTimestampsBetween(startIso: string, endIso: string): Promise<string[]> {
    const start = Date.parse(startIso);
    const end = Date.parse(endIso);
    return [...this.sessions.values()]
      .filter((session) => {
        const startedAt = Date.parse(session.startedAt);
        return startedAt >= start && startedAt < end;
      })
      .map((session) => session.startedAt);
  }

  async listSessionsForTask(taskId: string, limit = 100): Promise<FocusSessionRecord[]> {
    return [...this.sessions.values()]
      .filter((session) => session.taskId === taskId)
      .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt))
      .slice(0, limit);
  }

  async getTaskFocusStats(taskId: string, nowIso: string) {
    const nowMs = Date.parse(nowIso);
    const sessions = [...this.sessions.values()].filter(
      (session) => session.taskId === taskId,
    );
    return {
      focusedMs: sessions.reduce(
        (total, session) => total + getFocusSessionElapsedMs(session, nowMs),
        0,
      ),
      sessionCount: sessions.length,
    };
  }

  async getDayFocusStats(startIso: string, endIso: string, nowIso: string) {
    const start = Date.parse(startIso);
    const end = Date.parse(endIso);
    const nowMs = Date.parse(nowIso);
    const sessions = [...this.sessions.values()].filter((session) => {
      const startedAt = Date.parse(session.startedAt);
      return startedAt >= start && startedAt < end;
    });
    return {
      focusedMs: sessions.reduce(
        (total, session) => total + getFocusSessionElapsedMs(session, nowMs),
        0,
      ),
      sessionCount: sessions.length,
    };
  }

  async getLifetimeFocusStats(nowIso: string) {
    const nowMs = Date.parse(nowIso);
    const sessions = [...this.sessions.values()];
    return {
      focusedMs: sessions.reduce((total, session) => total + getFocusSessionElapsedMs(session, nowMs), 0),
      sessionCount: sessions.length,
    };
  }

  async listFocusedDayKeys(nowIso: string) {
    const nowMs = Date.parse(nowIso);
    const keys = new Set<string>();
    for (const session of this.sessions.values()) {
      if (getFocusSessionElapsedMs(session, nowMs) > 0) {
        keys.add(toDateKey(new Date(Date.parse(session.startedAt))));
      }
    }
    return [...keys];
  }

  async listDailyFocusStats(startIso: string, endIso: string, nowIso: string) {
    const start = Date.parse(startIso);
    const end = Date.parse(endIso);
    const nowMs = Date.parse(nowIso);
    const byDay = new Map<string, number>();
    for (const session of this.sessions.values()) {
      const startedAt = Date.parse(session.startedAt);
      if (startedAt >= start && startedAt < end) {
        const key = toDateKey(new Date(startedAt));
        byDay.set(key, (byDay.get(key) ?? 0) + getFocusSessionElapsedMs(session, nowMs));
      }
    }
    return [...byDay.entries()].map(([dateKey, focusedMs]) => ({ dateKey, focusedMs }));
  }

  async createSession(session: FocusSessionRecord): Promise<void> {
    const activeSession = await this.getActiveSession();
    if (activeSession) {
      throw new ActiveFocusSessionExistsError(activeSession);
    }
    this.sessions.set(session.id, session);
  }

  async updateSession(session: FocusSessionRecord): Promise<void> {
    this.sessions.set(session.id, session);
  }
}

function createService(
  repository: InMemoryFocusSessionRepository,
  nowMs: number,
  createId: () => string = () => `session-${repository.sessions.size + 1}`,
) {
  const clock: TimerClock = () => nowMs;
  return createFocusSessionService(repository, { clock, createId });
}

describe('focus session service', () => {
  it('starts a persisted running session with a task title snapshot', async () => {
    const repository = new InMemoryFocusSessionRepository();
    const service = createService(repository, Date.UTC(2025, 0, 1, 9));

    const session = await service.startSession({
      taskId: 'task-1',
      taskTitle: '  Write tests  ',
    });

    expect(session).toMatchObject({
      id: 'session-1',
      taskId: 'task-1',
      taskTitle: 'Write tests',
      status: 'running',
    });
    expect(await repository.getSessionById(session.id)).toEqual(session);
  });

  it('pauses, resumes, and stops with timestamp-based elapsed time', async () => {
    const repository = new InMemoryFocusSessionRepository();
    let nowMs = Date.UTC(2025, 0, 1, 9);
    const service = createFocusSessionService(repository, {
      clock: () => nowMs,
      createId: () => 'session-1',
    });

    await service.startSession({ taskTitle: 'Run' });
    nowMs += 10_000;
    const paused = await service.pauseSession('session-1');
    expect(paused.status).toBe('paused');

    nowMs += 20_000;
    const resumed = await service.resumeSession('session-1');
    expect(resumed.status).toBe('running');
    expect(resumed.accumulatedPauseMs).toBe(20_000);

    nowMs += 15_000;
    const stopped = await service.stopSession('session-1');
    expect(stopped.status).toBe('stopped');
    expect(stopped.elapsedMs).toBe(25_000);
  });

  it('enforces one active session across running and paused states', async () => {
    const repository = new InMemoryFocusSessionRepository();
    const service = createService(repository, Date.UTC(2025, 0, 1, 9));
    await service.startSession({ taskTitle: 'First' });

    await expect(service.startSession({ taskTitle: 'Second' })).rejects.toBeInstanceOf(
      ActiveFocusSessionExistsError,
    );
  });

  it('allows multiple stopped sessions for the same task', async () => {
    const repository = new InMemoryFocusSessionRepository();
    let nowMs = Date.UTC(2025, 0, 1, 9);
    const service = createFocusSessionService(repository, {
      clock: () => nowMs,
      createId: (() => {
        let index = 0;
        return () => `session-${++index}`;
      })(),
    });

    await service.startSession({ taskId: 'task-1', taskTitle: 'Same task' });
    nowMs += 10_000;
    await service.stopSession('session-1');

    nowMs += 10_000;
    await service.startSession({ taskId: 'task-1', taskTitle: 'Same task' });
    nowMs += 20_000;
    await service.stopSession('session-2');

    const sessions = await repository.listSessions();
    expect(sessions).toHaveLength(2);
    expect(sessions.every((session) => session.taskId === 'task-1')).toBe(true);
    expect(sessions.every((session) => session.status === 'stopped')).toBe(true);
  });

  it('recovers a running session for a new service instance', async () => {
    const repository = new InMemoryFocusSessionRepository();
    const firstService = createService(repository, Date.UTC(2025, 0, 1, 9));
    await firstService.startSession({ taskId: 'task-1', taskTitle: 'Recovered' });

    const restartedService = createService(repository, Date.UTC(2025, 0, 1, 9, 30));
    const recovered = await restartedService.getActiveSession();

    expect(recovered).toMatchObject({ status: 'running', taskTitle: 'Recovered' });
    expect(recovered?.startedAt).toBe('2025-01-01T09:00:00.000Z');
  });

  it('recovers a paused session without resuming it', async () => {
    const repository = new InMemoryFocusSessionRepository();
    let nowMs = Date.UTC(2025, 0, 1, 9);
    const service = createFocusSessionService(repository, {
      clock: () => nowMs,
      createId: () => 'session-1',
    });
    await service.startSession({ taskTitle: 'Paused' });
    nowMs += 5_000;
    await service.pauseSession('session-1');

    const restartedService = createFocusSessionService(repository, {
      clock: () => nowMs + 60_000,
      createId: () => 'unused',
    });
    const recovered = await restartedService.getActiveSession();

    expect(recovered?.status).toBe('paused');
    expect(recovered?.pausedAt).toBe(new Date(nowMs).toISOString());
  });

  it('summarizes only sessions started on the selected local day', async () => {
    const repository = new InMemoryFocusSessionRepository();
    let nowMs = new Date(2025, 0, 1, 10).getTime();
    const service = createFocusSessionService(repository, {
      clock: () => nowMs,
      createId: (() => {
        let index = 0;
        return () => `session-${++index}`;
      })(),
    });

    await service.startSession({ taskTitle: 'Yesterday' });
    nowMs += 5_000;
    await service.stopSession('session-1');

    nowMs = new Date(2025, 0, 2, 10).getTime();
    await service.startSession({ taskTitle: 'Today' });
    nowMs += 30_000;
    await service.stopSession('session-2');

    const summary: FocusSessionDaySummary = await service.getDaySummary(new Date(2025, 0, 2, 12));

    expect(summary.sessionCount).toBe(1);
    expect(summary.focusedMs).toBe(30_000);
    expect(summary.recentSessions[0]?.taskTitle).toBe('Today');
  });

  it('aggregates every task session while bounding recent history', async () => {
    const repository = new InMemoryFocusSessionRepository();
    const baseMs = Date.UTC(2025, 0, 1, 9);

    for (let index = 0; index < 105; index += 1) {
      const startedMs = baseMs + index * 1_000;
      const startedAt = new Date(startedMs).toISOString();
      const endedAt = new Date(startedMs + 60_000).toISOString();
      repository.sessions.set(`bulk-${index}`, {
        id: `bulk-${index}`,
        taskId: 'task-bulk',
        taskTitle: 'Bulk task',
        startedAt,
        pausedAt: null,
        endedAt,
        accumulatedPauseMs: 0,
        elapsedMs: 60_000,
        status: 'stopped',
        createdAt: startedAt,
        updatedAt: endedAt,
      });
    }

    const service = createService(repository, baseMs + 1_000_000);

    const stats = await service.getTaskFocusStats('task-bulk');
    const summary = await service.getTaskFocusSummary('task-bulk');

    expect(stats).toEqual({ focusedMs: 6_300_000, sessionCount: 105 });
    expect(summary.focusedMs).toBe(6_300_000);
    expect(summary.sessionCount).toBe(105);
    expect(summary.sessions).toHaveLength(5);
    expect(summary.sessions[0]?.id).toBe('bulk-104');
  });
});
