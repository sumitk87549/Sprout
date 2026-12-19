import type { TaskRecord, TaskStatus } from '@/types';

import { TaskStateError, TaskValidationError } from '../../domain/task';
import { TaskNotFoundError, createTaskService } from '../task-service';
import type { TaskRepository } from '../task-repository';

class InMemoryTaskRepository implements TaskRepository {
  readonly tasks = new Map<string, TaskRecord>();

  async getTaskById(id: string) {
    return this.tasks.get(id) ?? null;
  }

  async listTasks(status?: TaskStatus, limit?: number) {
    return [...this.tasks.values()]
      .filter((task) => !status || task.status === status)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .slice(0, limit ?? Number.POSITIVE_INFINITY);
  }

  async listTasksScheduledOn(dateKey: string, limit?: number) {
    return [...this.tasks.values()]
      .filter((task) => task.scheduledDate === dateKey)
      .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
      .slice(0, limit ?? Number.POSITIVE_INFINITY);
  }

  async countTasksScheduledOn(dateKey: string) {
    return [...this.tasks.values()].filter((task) => task.scheduledDate === dateKey).length;
  }

  async listScheduledDateCountsBetween(startDateKey: string, endDateKeyExclusive: string) {
    const counts = new Map<string, number>();
    for (const task of this.tasks.values()) {
      if (
        task.scheduledDate &&
        task.scheduledDate >= startDateKey &&
        task.scheduledDate < endDateKeyExclusive
      ) {
        counts.set(task.scheduledDate, (counts.get(task.scheduledDate) ?? 0) + 1);
      }
    }
    return [...counts.entries()]
      .map(([dateKey, count]) => ({ dateKey, count }))
      .sort((a, b) => a.dateKey.localeCompare(b.dateKey));
  }

  async createTask(task: TaskRecord) {
    this.tasks.set(task.id, task);
  }

  async updateTask(task: TaskRecord) {
    this.tasks.set(task.id, task);
  }

  async updateTaskStatus(id: string, status: TaskStatus, updatedAt: string) {
    const task = this.tasks.get(id);
    if (task) {
      this.tasks.set(id, { ...task, status, updatedAt });
    }
  }
}

function createService(repository = new InMemoryTaskRepository(), now = Date.UTC(2025, 0, 1, 9)) {
  let id = 0;
  const service = createTaskService(repository, {
    clock: () => now,
    createId: () => `task-${++id}`,
  });
  return { repository, service };
}

describe('task service', () => {
  it('creates validated open tasks', async () => {
    const { repository, service } = createService();

    const task = await service.createTask({ title: '  Write tests  ', description: ' Phase 3 ' });

    expect(task).toMatchObject({
      id: 'task-1',
      title: 'Write tests',
      description: 'Phase 3',
      status: 'open',
      createdAt: '2025-01-01T09:00:00.000Z',
    });
    expect(await repository.getTaskById(task.id)).toEqual(task);
  });

  it('rejects invalid input and missing tasks', async () => {
    const { service } = createService();

    await expect(service.createTask({ title: ' ' })).rejects.toBeInstanceOf(TaskValidationError);
    await expect(service.getTask('missing')).resolves.toBeNull();
    await expect(service.archiveTask('missing')).rejects.toBeInstanceOf(TaskNotFoundError);
  });

  it('edits open and completed tasks but not archived tasks', async () => {
    const { repository, service } = createService();
    const task = await service.createTask({ title: 'Original' });

    const edited = await service.updateTaskDetails(task.id, { title: 'Renamed', description: null });
    expect(edited.title).toBe('Renamed');
    expect(repository.tasks.get(task.id)?.title).toBe('Renamed');

    await service.archiveTask(task.id);
    await expect(
      service.updateTaskDetails(task.id, { title: 'Nope' }),
    ).rejects.toBeInstanceOf(TaskStateError);
  });

  it('archives, reopens, and preserves completion history boundary', async () => {
    const { repository, service } = createService();
    const task = await service.createTask({ title: 'Archive me' });

    const archived = await service.archiveTask(task.id);
    expect(archived.status).toBe('archived');
    await service.archiveTask(task.id);
    expect(repository.tasks.get(task.id)?.status).toBe('archived');

    const reopened = await service.reopenTask(task.id);
    expect(reopened.status).toBe('open');
    await service.reopenTask(task.id);
    expect(repository.tasks.get(task.id)?.status).toBe('open');
  });

  it('marks completion only from open and blocks focus for non-open tasks', async () => {
    const { service } = createService();
    const task = await service.createTask({ title: 'Complete me' });

    await service.markTaskCompleted(task.id, '2025-01-01T10:00:00.000Z');
    await expect(service.assertTaskCanStartFocus(task.id)).rejects.toBeInstanceOf(TaskStateError);
    await expect(
      service.markTaskCompleted(task.id, '2025-01-01T11:00:00.000Z'),
    ).rejects.toBeInstanceOf(TaskStateError);

    await service.reopenTask(task.id);
    await expect(service.assertTaskCanStartFocus(task.id)).resolves.toBeUndefined();

    const archived = await service.archiveTask(task.id);
    expect(archived.status).toBe('archived');
    await expect(service.assertTaskCanStartFocus(task.id)).rejects.toBeInstanceOf(TaskStateError);
  });

  it('lists tasks by status with a limit', async () => {
    const { service } = createService();
    const first = await service.createTask({ title: 'First' });
    const second = await service.createTask({ title: 'Second' });
    await service.archiveTask(second.id);

    await expect(service.listTasks('open')).resolves.toHaveLength(1);
    await expect(service.listTasks('archived')).resolves.toEqual([
      expect.objectContaining({ id: second.id }),
    ]);
    expect(first.id).not.toBe(second.id);
  });

  it('stores, preserves, updates, and clears local scheduled dates', async () => {
    const { repository, service } = createService();

    const task = await service.createTask({ title: 'Plan me', scheduledDate: '2025-02-28' });
    expect(task.scheduledDate).toBe('2025-02-28');
    expect(repository.tasks.get(task.id)?.scheduledDate).toBe('2025-02-28');

    const renamed = await service.updateTaskDetails(task.id, { title: 'Plan me renamed' });
    expect(renamed.scheduledDate).toBe('2025-02-28');

    const rescheduled = await service.updateTaskDetails(task.id, {
      title: 'Plan me renamed',
      scheduledDate: '2024-02-29',
    });
    expect(rescheduled.scheduledDate).toBe('2024-02-29');

    const cleared = await service.updateTaskDetails(task.id, {
      title: 'Plan me renamed',
      scheduledDate: null,
    });
    expect(cleared.scheduledDate).toBeNull();
  });

  it('rejects invalid scheduled dates', async () => {
    const { service } = createService();

    await expect(
      service.createTask({ title: 'Bad date', scheduledDate: '2025-02-29' }),
    ).rejects.toBeInstanceOf(TaskValidationError);
    await expect(
      service.createTask({ title: 'Bad format', scheduledDate: '06/15/2025' }),
    ).rejects.toBeInstanceOf(TaskValidationError);
  });
});
