import { toDateKey } from '@/lib/date';
import type { TaskCompletionAttachment, TaskCompletionRecord, TaskRecord, TaskStatus } from '@/types';

import type { TaskRepository } from '../task-repository';
import type {
  CompletionRepository,
  StoredTaskCompletion,
} from '../completion-repository';
import {
  MAX_COMPLETION_NOTE_LENGTH,
  createTaskCompletionService,
  type CompletionTransactionDatabase,
  type CompletionTransactionRepositories,
} from '../completion-service';
import type {
  CompletionEvidenceService,
  ProcessedEvidencePhoto,
  StoredEvidencePhoto,
} from '../completion-evidence';
import { TaskNotFoundError } from '../task-service';
import { TaskStateError } from '../../domain/task';

class InMemoryTaskRepository implements TaskRepository {
  readonly tasks = new Map<string, TaskRecord>();

  seed(task: TaskRecord) {
    this.tasks.set(task.id, task);
  }

  async getTaskById(id: string) {
    return this.tasks.get(id) ?? null;
  }

  async listTasks(status?: TaskStatus) {
    return [...this.tasks.values()].filter((task) => !status || task.status === status);
  }

  async listTasksScheduledOn(dateKey: string, limit?: number) {
    return [...this.tasks.values()]
      .filter((task) => task.scheduledDate === dateKey)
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
    return [...counts.entries()].map(([dateKey, count]) => ({ dateKey, count }));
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

class InMemoryCompletionRepository implements CompletionRepository {
  readonly completions = new Map<string, StoredTaskCompletion>();
  readonly attachments = new Map<string, TaskCompletionAttachment[]>();

  async insertCompletion(completion: StoredTaskCompletion) {
    this.completions.set(completion.id, completion);
  }

  async insertAttachment(attachment: TaskCompletionAttachment) {
    const list = this.attachments.get(attachment.completionId) ?? [];
    list.push(attachment);
    this.attachments.set(attachment.completionId, list);
  }

  async listCompletionsForTask(taskId: string) {
    return [...this.completions.values()]
      .filter((completion) => completion.taskId === taskId)
      .sort((a, b) => Date.parse(b.completedAt) - Date.parse(a.completedAt));
  }

  async listCompletionsCompletedBetween(startIso: string, endIso: string, limit?: number) {
    const start = Date.parse(startIso);
    const end = Date.parse(endIso);
    return [...this.completions.values()]
      .filter((completion) => {
        const completedAt = Date.parse(completion.completedAt);
        return completedAt >= start && completedAt < end;
      })
      .sort((a, b) => Date.parse(b.completedAt) - Date.parse(a.completedAt))
      .slice(0, limit ?? Number.POSITIVE_INFINITY);
  }

  async listAttachmentsForCompletion(completionId: string) {
    return (this.attachments.get(completionId) ?? []).sort(
      (a, b) => a.sortOrder - b.sortOrder,
    );
  }

  async listAttachmentsForCompletions(completionIds: string[]) {
    return completionIds
      .flatMap((completionId) => this.attachments.get(completionId) ?? [])
      .sort((a, b) => a.completionId.localeCompare(b.completionId) || a.sortOrder - b.sortOrder);
  }

  async listCompletionTimestampsBetween(startIso: string, endIso: string) {
    const start = Date.parse(startIso);
    const end = Date.parse(endIso);
    return [...this.completions.values()]
      .filter((completion) => {
        const completedAt = Date.parse(completion.completedAt);
        return completedAt >= start && completedAt < end;
      })
      .map((completion) => completion.completedAt);
  }

  async countCompletionsCompletedBetween(startIso: string, endIso: string) {
    const start = Date.parse(startIso);
    const end = Date.parse(endIso);
    return [...this.completions.values()].filter((completion) => {
      const completedAt = Date.parse(completion.completedAt);
      return completedAt >= start && completedAt < end;
    }).length;
  }

  async countAllCompletions() {
    return this.completions.size;
  }

  async listCompletionDayKeys() {
    return [...new Set([...this.completions.values()].map((completion) => toDateKey(new Date(Date.parse(completion.completedAt)))))];
  }

  async listDailyCompletionCounts(startIso: string, endIso: string) {
    const start = Date.parse(startIso);
    const end = Date.parse(endIso);
    const byDay = new Map<string, number>();
    for (const completion of this.completions.values()) {
      const completedAt = Date.parse(completion.completedAt);
      if (completedAt >= start && completedAt < end) {
        const key = toDateKey(new Date(completedAt));
        byDay.set(key, (byDay.get(key) ?? 0) + 1);
      }
    }
    return [...byDay.entries()].map(([dateKey, count]) => ({ dateKey, count }));
  }

  async listRecentCompletions(limit = 10) {
    return [...this.completions.values()]
      .sort((a, b) => Date.parse(b.completedAt) - Date.parse(a.completedAt))
      .slice(0, limit);
  }

  async listCompletionIds() {
    return [...this.completions.keys()];
  }

  async listAttachments() {
    return [...this.attachments.values()].flat();
  }
}

class FakeDatabase implements CompletionTransactionDatabase {
  failNext = false;
  transactions = 0;
  private tail: Promise<void> = Promise.resolve();

  constructor(private readonly repositories: CompletionTransactionRepositories) {}

  withTransactionAsync<T>(
    task: (repositories: CompletionTransactionRepositories) => Promise<T>,
  ): Promise<T> {
    const result = this.tail.then(async () => {
      this.transactions += 1;
      if (this.failNext) {
        this.failNext = false;
        throw new Error('database write failed');
      }
      return task(this.repositories);
    });
    this.tail = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }
}

class FakeEvidenceService implements CompletionEvidenceService {
  readonly deletedCompletionIds: string[] = [];
  failStore = false;
  storedPhotos: StoredEvidencePhoto[] = [];

  async capturePhoto() {
    return null;
  }

  async choosePhoto() {
    return null;
  }

  async recoverPendingPhoto() {
    return null;
  }

  async storePhotos(completionId: string, photos: ProcessedEvidencePhoto[]) {
    if (this.failStore) {
      throw new Error('photo storage failed');
    }
    this.storedPhotos = photos.map((photo, index) => ({
      localUri: `file:///documents/Sprout/completion-evidence/${completionId}/${index}.jpg`,
      originalFilename: photo.originalFilename,
      mimeType: 'image/jpeg',
      fileSizeBytes: photo.fileSizeBytes,
      width: photo.width,
      height: photo.height,
      sortOrder: index,
    }));
    return this.storedPhotos;
  }

  async deleteStoredPhotos(completionId: string) {
    this.deletedCompletionIds.push(completionId);
  }

  storedPhotoExists() {
    return true;
  }
}

function task(overrides: Partial<TaskRecord> = {}): TaskRecord {
  return {
    id: 'task-1',
    title: 'Original title',
    description: null,
    scheduledDate: null,
    status: 'open',
    createdAt: '2025-01-01T08:00:00.000Z',
    updatedAt: '2025-01-01T08:00:00.000Z',
    ...overrides,
  };
}

function photo(index: number): ProcessedEvidencePhoto {
  return {
    uri: `file:///cache/photo-${index}.jpg`,
    width: 1200,
    height: 900,
    mimeType: 'image/jpeg',
    fileSizeBytes: 100_000 + index,
    originalFilename: `photo-${index}.jpg`,
  };
}

function createHarness() {
  const taskRepository = new InMemoryTaskRepository();
  const completionRepository = new InMemoryCompletionRepository();
  const database = new FakeDatabase({ taskRepository, completionRepository });
  const evidenceService = new FakeEvidenceService();
  let id = 0;
  const service = createTaskCompletionService({
    taskRepository,
    completionRepository,
    database,
    evidenceService,
    clock: () => Date.UTC(2025, 0, 1, 10),
    createId: () => `id-${++id}`,
  });
  return { taskRepository, completionRepository, database, evidenceService, service };
}

describe('task completion service', () => {
  it('saves a note-only completion and marks the task completed atomically', async () => {
    const { taskRepository, completionRepository, service } = createHarness();
    taskRepository.seed(task());

    const completion = await service.saveCompletion({ taskId: 'task-1', note: '  Done  ' });

    expect(completion).toMatchObject({
      id: 'id-1',
      taskId: 'task-1',
      taskTitleSnapshot: 'Original title',
      note: 'Done',
      completedAt: '2025-01-01T10:00:00.000Z',
      attachments: [],
    });
    expect(completionRepository.completions.get('id-1')?.note).toBe('Done');
    expect(taskRepository.tasks.get('task-1')?.status).toBe('completed');
  });

  it('saves photo-only and note-plus-photo completions with ordered attachments', async () => {
    const harness = createHarness();
    harness.taskRepository.seed(task());

    const photoOnly = await harness.service.saveCompletion({
      taskId: 'task-1',
      photos: [photo(1)],
    });
    expect(photoOnly.note).toBeNull();
    expect(photoOnly.attachments).toHaveLength(1);
    expect(photoOnly.attachments[0]).toMatchObject({
      completionId: photoOnly.id,
      mimeType: 'image/jpeg',
      sortOrder: 0,
    });

    harness.taskRepository.tasks.get('task-1')!.status = 'open';
    const withNote = await harness.service.saveCompletion({
      taskId: 'task-1',
      note: 'With proof',
      photos: [photo(2), photo(3), photo(4)],
    });
    expect(withNote.attachments.map((attachment) => attachment.sortOrder)).toEqual([0, 1, 2]);
    await expect(harness.completionRepository.listAttachmentsForCompletion(withNote.id)).resolves.toHaveLength(3);
  });

  it('supports an empty completion and multiple records after reopen', async () => {
    const { taskRepository, completionRepository, service } = createHarness();
    taskRepository.seed(task());

    const first = await service.saveCompletion({ taskId: 'task-1' });
    expect(first.attachments).toEqual([]);
    expect(taskRepository.tasks.get('task-1')?.status).toBe('completed');

    await taskRepository.updateTaskStatus('task-1', 'open', '2025-01-01T10:05:00.000Z');
    const second = await service.saveCompletion({ taskId: 'task-1', note: 'Again' });

    const history = await service.listCompletionsForTask('task-1');
    expect(new Set(history.map((completion: TaskCompletionRecord) => completion.id))).toEqual(
      new Set([first.id, second.id]),
    );
    expect(completionRepository.completions.size).toBe(2);
  });

  it('rejects completed, archived, missing, over-limit, and over-photo inputs', async () => {
    const { taskRepository, service } = createHarness();
    taskRepository.seed(task({ status: 'completed' }));
    taskRepository.seed(task({ id: 'archived', status: 'archived' }));

    await expect(service.saveCompletion({ taskId: 'task-1' })).rejects.toBeInstanceOf(
      TaskStateError,
    );
    await expect(service.saveCompletion({ taskId: 'archived' })).rejects.toBeInstanceOf(
      TaskStateError,
    );
    await expect(service.saveCompletion({ taskId: 'missing' })).rejects.toBeInstanceOf(
      TaskNotFoundError,
    );

    taskRepository.seed(task({ id: 'open' }));
    await expect(
      service.saveCompletion({ taskId: 'open', note: 'x'.repeat(MAX_COMPLETION_NOTE_LENGTH + 1) }),
    ).rejects.toThrow('Completion notes');
    await expect(
      service.saveCompletion({
        taskId: 'open',
        photos: [photo(1), photo(2), photo(3), photo(4)],
      }),
    ).rejects.toThrow('at most 3 photos');
  });

  it('cleans stored photos when database persistence fails', async () => {
    const { taskRepository, database, evidenceService, service } = createHarness();
    taskRepository.seed(task());
    database.failNext = true;

    await expect(
      service.saveCompletion({ taskId: 'task-1', photos: [photo(1)] }),
    ).rejects.toThrow('database write failed');

    expect(evidenceService.deletedCompletionIds).toEqual(['id-1']);
    expect(taskRepository.tasks.get('task-1')?.status).toBe('open');
  });

  it('cleans stored photos when photo storage partially fails', async () => {
    const { taskRepository, evidenceService, service } = createHarness();
    taskRepository.seed(task());
    evidenceService.failStore = true;

    await expect(
      service.saveCompletion({ taskId: 'task-1', photos: [photo(1)] }),
    ).rejects.toThrow('photo storage failed');

    expect(evidenceService.deletedCompletionIds).toEqual(['id-1']);
    expect(taskRepository.tasks.get('task-1')?.status).toBe('open');
  });

  it('counts completions inside the selected local day', async () => {
    const { taskRepository, service } = createHarness();
    taskRepository.seed(task());
    await service.saveCompletion({ taskId: 'task-1' });

    await expect(service.countCompletionsForDay(new Date(2025, 0, 1, 12))).resolves.toBe(1);
    await expect(service.countCompletionsForDay(new Date(2025, 0, 2, 12))).resolves.toBe(0);
  });
});
