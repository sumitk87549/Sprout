import { createNodeSqliteTestDatabase } from '@/lib/database/node-sqlite-test-database';
import type {
  FocusSessionRecord,
  TaskCompletionAttachment,
  TaskRecord,
} from '@/types';

import { createSqliteCompletionRepository, type StoredTaskCompletion } from '@/features/tasks/services/completion-repository';
import { createSqliteTaskRepository } from '@/features/tasks/services/task-repository';
import { createSqliteFocusSessionRepository } from '@/features/timer/services/focus-session-repository';

import { createCalendarService } from '../calendar-service';

function task(overrides: Partial<TaskRecord> = {}): TaskRecord {
  return {
    id: 'task-1',
    title: 'Scheduled task',
    description: null,
    scheduledDate: '2025-06-15',
    status: 'open',
    createdAt: '2025-06-01T09:00:00.000Z',
    updatedAt: '2025-06-01T09:00:00.000Z',
    ...overrides,
  };
}

function session(overrides: Partial<FocusSessionRecord> = {}): FocusSessionRecord {
  const startedAt = new Date(2025, 5, 15, 14, 0).toISOString();
  const endedAt = new Date(2025, 5, 15, 15, 0).toISOString();
  return {
    id: 'session-1',
    taskId: 'task-open',
    taskTitle: 'Scheduled task',
    startedAt,
    pausedAt: null,
    endedAt,
    accumulatedPauseMs: 0,
    elapsedMs: 3_600_000,
    status: 'stopped',
    createdAt: startedAt,
    updatedAt: endedAt,
    ...overrides,
  };
}

function completion(id: string, completedAt: string): StoredTaskCompletion {
  return {
    id,
    taskId: 'task-open',
    taskTitleSnapshot: 'Scheduled task',
    note: `Note ${id}`,
    completedAt,
    createdAt: completedAt,
  };
}

function attachment(completionId: string): TaskCompletionAttachment {
  return {
    id: `attachment-${completionId}`,
    completionId,
    localUri: `file:///documents/Sprout/completion-evidence/${completionId}/0.jpg`,
    originalFilename: 'proof.jpg',
    mimeType: 'image/jpeg',
    fileSizeBytes: 100_000,
    width: 800,
    height: 600,
    sortOrder: 0,
    createdAt: '2025-06-15T16:00:00.000Z',
  };
}

async function createService() {
  const { database } = await createNodeSqliteTestDatabase();
  const service = createCalendarService({
    taskRepository: createSqliteTaskRepository(database),
    focusSessionRepository: createSqliteFocusSessionRepository(database),
    completionRepository: createSqliteCompletionRepository(database),
    clock: () => new Date(2025, 5, 15, 18).getTime(),
  });
  return { database, service };
}

describe('calendar service', () => {
  it('groups planned tasks, focus sessions, and completions by local day', async () => {
    const { database, service } = await createService();
    try {
      const taskRepository = createSqliteTaskRepository(database);
      const focusRepository = createSqliteFocusSessionRepository(database);
      const completionRepository = createSqliteCompletionRepository(database);

      await taskRepository.createTask(task({ id: 'task-open', scheduledDate: '2025-06-15' }));
      await taskRepository.createTask(
        task({
          id: 'task-done',
          title: 'Completed plan',
          scheduledDate: '2025-06-15',
          status: 'completed',
        }),
      );
      await taskRepository.createTask(task({ id: 'task-next', scheduledDate: '2025-06-16' }));
      await focusRepository.createSession(session({ id: 'session-1' }));
      await focusRepository.createSession(
        session({
          id: 'session-snapshot',
          taskId: null,
          taskTitle: 'Deleted task snapshot',
          startedAt: new Date(2025, 5, 15, 22, 30).toISOString(),
          endedAt: new Date(2025, 5, 15, 23, 0).toISOString(),
          elapsedMs: 1_800_000,
        }),
      );
      await completionRepository.insertCompletion(
        completion('completion-1', new Date(2025, 5, 15, 16, 0).toISOString()),
      );
      await completionRepository.insertAttachment(attachment('completion-1'));

      const month = await service.getMonthActivity(2025, 5);

      expect(month.days['2025-06-15']).toEqual({
        plannedTasks: 2,
        focusSessions: 2,
        completions: 1,
      });
      expect(month.days['2025-06-16']).toEqual({
        plannedTasks: 1,
        focusSessions: 0,
        completions: 0,
      });

      const day = await service.getDayActivity(new Date(2025, 5, 15, 12));
      expect(day.summary).toEqual({
        plannedTaskCount: 2,
        focusedMs: 5_400_000,
        focusSessionCount: 2,
        completionCount: 1,
      });
      expect(day.plannedTasks.map((item) => item.id).sort()).toEqual([
        'task-done',
        'task-open',
      ]);
      expect(day.focusSessions.map((item) => item.taskTitle)).toContain(
        'Deleted task snapshot',
      );
      expect(day.completions[0]?.attachments[0]?.localUri).toContain('completion-1');
    } finally {
      await database.closeAsync();
    }
  });

  it('keeps day lists bounded while reporting real totals', async () => {
    const { database, service } = await createService();
    try {
      const taskRepository = createSqliteTaskRepository(database);
      const completionRepository = createSqliteCompletionRepository(database);

      await taskRepository.createTask(task({ id: 'task-open' }));
      for (let index = 0; index < 3; index += 1) {
        const id = `completion-${index}`;
        await completionRepository.insertCompletion(
          completion(id, new Date(2025, 5, 15, 16, index).toISOString()),
        );
      }

      const day = await service.getDayActivity(new Date(2025, 5, 15, 12), { limit: 2 });

      expect(day.summary.completionCount).toBe(3);
      expect(day.completions).toHaveLength(2);
      expect(day.hasMore.completions).toBe(true);
    } finally {
      await database.closeAsync();
    }
  });
});
