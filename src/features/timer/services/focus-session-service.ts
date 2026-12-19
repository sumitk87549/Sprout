import { randomUUID } from 'expo-crypto';

import { getLocalDayRange } from '@/lib/date';
import type {
  FocusSessionDaySummary,
  FocusSessionRecord,
  TaskFocusStats,
  TaskFocusSummary,
} from '@/types';

import {
  createFocusSession,
  pauseFocusSession,
  resumeFocusSession,
  stopFocusSession,
  systemTimerClock,
  toIsoTimestamp,
  type TimerClock,
} from '../domain/focus-session';
import type { FocusSessionRepository } from './focus-session-repository';

export class FocusSessionNotFoundError extends Error {
  readonly sessionId: string;

  constructor(sessionId: string) {
    super('The focus session could not be found.');
    this.name = 'FocusSessionNotFoundError';
    this.sessionId = sessionId;
  }
}

const TASK_FOCUS_RECENT_SESSION_LIMIT = 5;
const TASK_DAY_RECENT_SESSION_LIMIT = 5;

export interface StartFocusSessionInput {
  taskId?: string | null;
  taskTitle: string;
}

export interface FocusSessionService {
  getActiveSession(): Promise<FocusSessionRecord | null>;
  startSession(input: StartFocusSessionInput): Promise<FocusSessionRecord>;
  pauseSession(id: string): Promise<FocusSessionRecord>;
  resumeSession(id: string): Promise<FocusSessionRecord>;
  stopSession(id: string): Promise<FocusSessionRecord>;
  getDaySummary(day: Date): Promise<FocusSessionDaySummary>;
  listSessionsForTask(taskId: string, limit?: number): Promise<FocusSessionRecord[]>;
  getTaskFocusStats(taskId: string): Promise<TaskFocusStats>;
  getTaskFocusSummary(taskId: string): Promise<TaskFocusSummary>;
}

export function createFocusSessionService(
  repository: FocusSessionRepository,
  options: {
    clock?: TimerClock;
    createId?: () => string;
    assertTaskCanStartFocus?: (taskId: string) => Promise<void>;
  } = {},
): FocusSessionService {
  const clock = options.clock ?? systemTimerClock;
  const createId = options.createId ?? randomUUID;

  async function requireSession(id: string): Promise<FocusSessionRecord> {
    const session = await repository.getSessionById(id);
    if (!session) {
      throw new FocusSessionNotFoundError(id);
    }
    return session;
  }

  return {
    getActiveSession: () => repository.getActiveSession(),

    async startSession(input) {
      const taskTitle = input.taskTitle.trim();
      if (!taskTitle) {
        throw new Error('A task title is required to start a focus session.');
      }
      if (input.taskId) {
        await options.assertTaskCanStartFocus?.(input.taskId);
      }

      const session = createFocusSession({
        id: createId(),
        taskId: input.taskId ?? null,
        taskTitle,
        nowMs: clock(),
      });
      await repository.createSession(session);
      return session;
    },

    async pauseSession(id) {
      const current = await requireSession(id);
      const next = pauseFocusSession(current, clock());
      await repository.updateSession(next);
      return next;
    },

    async resumeSession(id) {
      const current = await requireSession(id);
      const next = resumeFocusSession(current, clock());
      await repository.updateSession(next);
      return next;
    },

    async stopSession(id) {
      const current = await requireSession(id);
      const next = stopFocusSession(current, clock());
      await repository.updateSession(next);
      return next;
    },

    async getDaySummary(day) {
      const { start, end } = getLocalDayRange(day);
      const startIso = start.toISOString();
      const endIso = end.toISOString();
      const [stats, recentSessions] = await Promise.all([
        repository.getDayFocusStats(startIso, endIso, toIsoTimestamp(clock())),
        repository.listSessionsStartedBetween(startIso, endIso, TASK_DAY_RECENT_SESSION_LIMIT),
      ]);

      return {
        focusedMs: stats.focusedMs,
        sessionCount: stats.sessionCount,
        recentSessions,
      };
    },

    listSessionsForTask: (taskId, limit) => repository.listSessionsForTask(taskId, limit),

    getTaskFocusStats: (taskId) =>
      repository.getTaskFocusStats(taskId, toIsoTimestamp(clock())),

    async getTaskFocusSummary(taskId) {
      const [stats, sessions] = await Promise.all([
        repository.getTaskFocusStats(taskId, toIsoTimestamp(clock())),
        repository.listSessionsForTask(taskId, TASK_FOCUS_RECENT_SESSION_LIMIT),
      ]);

      return {
        focusedMs: stats.focusedMs,
        sessionCount: stats.sessionCount,
        sessions,
      };
    },
  };
}
