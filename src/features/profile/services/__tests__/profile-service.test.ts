import { createNodeSqliteTestDatabase } from '@/lib/database/node-sqlite-test-database';
import type { FocusSessionRecord, TaskCompletionAttachment, TaskRecord } from '@/types';
import { createSqliteCompletionRepository, type StoredTaskCompletion } from '@/features/tasks/services/completion-repository';
import { createSqliteTaskRepository } from '@/features/tasks/services/task-repository';
import { createSqliteFocusSessionRepository } from '@/features/timer/services/focus-session-repository';
import { createProfileService } from '../profile-service';

function task(id: string): TaskRecord {
  return { id, title: `Task ${id}`, description: null, scheduledDate: null, status: 'open', createdAt: '2025-01-01T00:00:00.000Z', updatedAt: '2025-01-01T00:00:00.000Z' };
}
function session(id: string, startedAt: string, overrides: Partial<FocusSessionRecord> = {}): FocusSessionRecord {
  return { id, taskId: 'task-1', taskTitle: 'Focus task', startedAt, pausedAt: null, endedAt: null, accumulatedPauseMs: 0, elapsedMs: null, status: 'stopped', createdAt: startedAt, updatedAt: startedAt, ...overrides };
}
function completion(id: string, taskId: string, completedAt: string, note: string | null = null): StoredTaskCompletion {
  return { id, taskId, taskTitleSnapshot: `Done ${id}`, note, completedAt, createdAt: completedAt };
}
function attachment(completionId: string): TaskCompletionAttachment {
  return { id: `a-${completionId}`, completionId, localUri: `file:///x/${completionId}.jpg`, originalFilename: 'p.jpg', mimeType: 'image/jpeg', fileSizeBytes: 1, width: 1, height: 1, sortOrder: 0, createdAt: '2025-01-01T00:00:00.000Z' };
}
async function setup(clockMs: number) {
  const { database } = await createNodeSqliteTestDatabase();
  const tasks = createSqliteTaskRepository(database);
  const focus = createSqliteFocusSessionRepository(database);
  const completions = createSqliteCompletionRepository(database);
  await tasks.createTask(task('task-1'));
  const service = createProfileService({ focusSessionRepository: focus, completionRepository: completions, clock: () => clockMs });
  return { database, tasks, focus, completions, service };
}

describe('profile service', () => {
  it('returns zeros and empty week/activity when there is no history', async () => {
    const { database, service } = await setup(new Date(2025, 5, 18, 12).getTime());
    try {
      const data = await service.getProfileData(new Date(2025, 5, 18, 12));
      expect(data.lifetime).toEqual({ focusedMs: 0, completionCount: 0, currentStreakDays: 0 });
      expect(data.week).toHaveLength(7);
      expect(data.week.every((day) => day.focusedMs === 0 && day.completionCount === 0)).toBe(true);
      expect(data.recentActivity).toEqual([]);
    } finally { await database.closeAsync(); }
  });

  it('aggregates lifetime focus, completions, streak, week, and recent activity', async () => {
    const now = new Date(2025, 5, 18, 12);
    const { database, focus, completions, service } = await setup(now.getTime());
    try {
      await focus.createSession(session('s1', new Date(2025, 5, 18, 9).toISOString(), { elapsedMs: 1_800_000 }));
      await focus.createSession(session('s2', new Date(2025, 5, 17, 9).toISOString(), { elapsedMs: 3_600_000 }));
      await focus.createSession(session('s3', new Date(2025, 5, 16, 9).toISOString(), { elapsedMs: 0 }));
      await completions.insertCompletion(completion('c1', 'task-1', new Date(2025, 5, 18, 10).toISOString(), 'Note here'));
      await completions.insertAttachment(attachment('c1'));
      await completions.insertCompletion(completion('c2', 'task-1', new Date(2025, 5, 16, 10).toISOString()));

      const data = await service.getProfileData(now);
      expect(data.lifetime.focusedMs).toBe(5_400_000);
      expect(data.lifetime.completionCount).toBe(2);
      expect(data.lifetime.currentStreakDays).toBe(3);
      expect(data.week.find((day) => day.isToday)?.focusedMs).toBe(1_800_000);
      expect(data.week.find((day) => day.dateKey === '2025-06-17')?.focusedMs).toBe(3_600_000);
      const completionItem = data.recentActivity.find((item) => item.kind === 'completion');
      expect(completionItem).toMatchObject({ title: 'Done c1', noteSnippet: 'Note here', attachmentCount: 1 });
      expect(data.recentActivity[0]?.occurredAt >= data.recentActivity[1]?.occurredAt).toBe(true);
    } finally { await database.closeAsync(); }
  });

  it('counts a day ending yesterday when today has no activity and ignores future dates', async () => {
    const now = new Date(2025, 11, 31, 12); // Dec 31 2025; yesterday Dec 30
    const { database, focus, service } = await setup(now.getTime());
    try {
      await focus.createSession(session('s1', new Date(2025, 11, 30, 9).toISOString(), { elapsedMs: 60_000 }));
      await focus.createSession(session('future', new Date(2026, 0, 2, 9).toISOString(), { elapsedMs: 60_000 }));
      const stats = await service.getLifetimeStats(now);
      expect(stats.currentStreakDays).toBe(1);
    } finally { await database.closeAsync(); }
  });

  it('uses running and paused timestamp calculations for lifetime and week totals', async () => {
    const now = new Date(2025, 5, 18, 12);
    const { database, focus, service } = await setup(now.getTime());
    try {
      await focus.createSession(session('run', new Date(2025, 5, 18, 10).toISOString(), { status: 'running', elapsedMs: null }));
      const lifetime = await service.getLifetimeStats(now);
      expect(lifetime.focusedMs).toBe(7_200_000);
      const paused = await focus.getSessionById('run');
      await focus.updateSession({ ...paused!, status: 'paused', pausedAt: new Date(2025, 5, 18, 11).toISOString(), updatedAt: new Date(2025, 5, 18, 11).toISOString() });
      const afterPause = await service.getLifetimeStats(now);
      expect(afterPause.focusedMs).toBe(3_600_000);
    } finally { await database.closeAsync(); }
  });
});
