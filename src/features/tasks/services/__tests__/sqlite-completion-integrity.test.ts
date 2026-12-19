import { createNodeSqliteTestDatabase } from '@/lib/database/node-sqlite-test-database';
import type { TaskCompletionAttachment, TaskRecord } from '@/types';

import { TaskStateError } from '../../domain/task';
import { createTaskCompletionDatabase } from '../completion-database';
import { createSqliteCompletionRepository, type StoredTaskCompletion } from '../completion-repository';
import type {
  CompletionEvidenceService,
  ProcessedEvidencePhoto,
  StoredEvidencePhoto,
} from '../completion-evidence';
import { createTaskCompletionService } from '../completion-service';
import { createSqliteTaskRepository } from '../task-repository';

class FakeEvidenceService implements CompletionEvidenceService {
  readonly deletedCompletionIds: string[] = [];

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
    return photos.map<StoredEvidencePhoto>((photo, index) => ({
      localUri: `file:///documents/Sprout/completion-evidence/${completionId}/${index}.jpg`,
      originalFilename: photo.originalFilename,
      mimeType: 'image/jpeg',
      fileSizeBytes: photo.fileSizeBytes,
      width: photo.width,
      height: photo.height,
      sortOrder: index,
    }));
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
    title: 'Persist me',
    description: null,
    scheduledDate: null,
    status: 'open',
    createdAt: '2025-01-01T09:00:00.000Z',
    updatedAt: '2025-01-01T09:00:00.000Z',
    ...overrides,
  };
}

function photo(index = 1): ProcessedEvidencePhoto {
  return {
    uri: `file:///cache/photo-${index}.jpg`,
    width: 1200,
    height: 900,
    mimeType: 'image/jpeg',
    fileSizeBytes: 100_000,
    originalFilename: `photo-${index}.jpg`,
  };
}

function storedCompletion(id: string, taskId = 'task-1'): StoredTaskCompletion {
  return {
    id,
    taskId,
    taskTitleSnapshot: 'Persist me',
    note: null,
    completedAt: '2025-01-01T10:00:00.000Z',
    createdAt: '2025-01-01T10:00:00.000Z',
  };
}

function attachment(completionId: string): TaskCompletionAttachment {
  return {
    id: `attachment-${completionId}`,
    completionId,
    localUri: `file:///documents/Sprout/completion-evidence/${completionId}/0.jpg`,
    originalFilename: '0.jpg',
    mimeType: 'image/jpeg',
    fileSizeBytes: 100_000,
    width: 1200,
    height: 900,
    sortOrder: 0,
    createdAt: '2025-01-01T10:00:00.000Z',
  };
}

describe('sqlite persistence integrity', () => {
  it('enforces foreign keys and keeps the serialized queue usable after errors', async () => {
    const { database } = await createNodeSqliteTestDatabase();
    try {
      const pragma = await database.getFirstAsync<{ foreign_keys: number }>(
        'PRAGMA foreign_keys',
        [],
      );
      expect(pragma?.foreign_keys).toBe(1);

      await expect(
        database.runAsync(
          `INSERT INTO task_completions (
            id, task_id, task_title_snapshot, note, completed_at, created_at
          ) VALUES (?, ?, ?, ?, ?, ?)`,
          ['completion-missing-task', 'missing-task', 'Missing', null, '2025-01-01T10:00:00.000Z', '2025-01-01T10:00:00.000Z'],
        ),
      ).rejects.toThrow(/FOREIGN KEY|constraint/i);

      await expect(
        database.runAsync(
          `INSERT INTO completion_attachments (
            id, completion_id, local_uri, original_filename, mime_type,
            file_size_bytes, width, height, sort_order, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          ['attachment-missing', 'missing-completion', 'file:///x.jpg', 'x.jpg', 'image/jpeg', 1, 1, 1, 0, '2025-01-01T10:00:00.000Z'],
        ),
      ).rejects.toThrow(/FOREIGN KEY|constraint/i);

      await expect(
        database.getFirstAsync<{ one: number }>('SELECT 1 AS one', []),
      ).resolves.toEqual({ one: 1 });
      await expect(database.runAsync('INSERT INTO missing_table (id) VALUES (?)', ['x'])).rejects.toThrow();
      await expect(
        database.getFirstAsync<{ one: number }>('SELECT 1 AS one', []),
      ).resolves.toEqual({ one: 1 });
    } finally {
      await database.closeAsync();
    }
  });

  it('commits completion, attachment, and task status atomically', async () => {
    const { database } = await createNodeSqliteTestDatabase();
    try {
      const taskRepository = createSqliteTaskRepository(database);
      const completionRepository = createSqliteCompletionRepository(database);
      const evidenceService = new FakeEvidenceService();
      const service = createTaskCompletionService({
        taskRepository,
        completionRepository,
        database: createTaskCompletionDatabase(database),
        evidenceService,
        clock: () => Date.UTC(2025, 0, 1, 10),
        createId: () => 'completion-atomic',
      });
      await taskRepository.createTask(task());

      const completion = await service.saveCompletion({
        taskId: 'task-1',
        note: 'Finished',
        photos: [photo()],
      });

      expect(completion.attachments).toHaveLength(1);
      expect((await taskRepository.getTaskById('task-1'))?.status).toBe('completed');
      await expect(completionRepository.listCompletionsForTask('task-1')).resolves.toHaveLength(1);
      await expect(
        completionRepository.listAttachmentsForCompletion(completion.id),
      ).resolves.toHaveLength(1);
    } finally {
      await database.closeAsync();
    }
  });

  it('rolls back task, completion, and attachment writes when the transaction fails', async () => {
    const { database } = await createNodeSqliteTestDatabase();
    try {
      const taskRepository = createSqliteTaskRepository(database);
      const completionRepository = createSqliteCompletionRepository(database);

      await expect(
        database.withTransactionAsync(async (txn) => {
          const txnTasks = createSqliteTaskRepository(txn);
          const txnCompletions = createSqliteCompletionRepository(txn);
          await txnTasks.createTask(task());
          await txnCompletions.insertCompletion(storedCompletion('completion-rollback'));
          await txnCompletions.insertAttachment(attachment('completion-rollback'));
          throw new Error('force rollback');
        }),
      ).rejects.toThrow('force rollback');

      expect(await taskRepository.getTaskById('task-1')).toBeNull();
      await expect(completionRepository.listCompletionIds()).resolves.toEqual([]);
      await expect(completionRepository.listAttachments()).resolves.toEqual([]);
    } finally {
      await database.closeAsync();
    }
  });

  it('keeps one consistent completion when two submissions race', async () => {
    const { database } = await createNodeSqliteTestDatabase();
    try {
      const taskRepository = createSqliteTaskRepository(database);
      const completionRepository = createSqliteCompletionRepository(database);
      const evidenceService = new FakeEvidenceService();
      let id = 0;
      const service = createTaskCompletionService({
        taskRepository,
        completionRepository,
        database: createTaskCompletionDatabase(database),
        evidenceService,
        clock: () => Date.UTC(2025, 0, 1, 10),
        createId: () => `completion-race-${++id}`,
      });
      await taskRepository.createTask(task());

      const results = await Promise.allSettled([
        service.saveCompletion({ taskId: 'task-1', note: 'first' }),
        service.saveCompletion({ taskId: 'task-1', note: 'second' }),
      ]);

      const fulfilled = results.filter((result) => result.status === 'fulfilled');
      const rejected = results.filter((result) => result.status === 'rejected');
      expect(fulfilled).toHaveLength(1);
      expect(rejected).toHaveLength(1);
      expect((rejected[0] as PromiseRejectedResult).reason).toBeInstanceOf(TaskStateError);
      expect((await taskRepository.getTaskById('task-1'))?.status).toBe('completed');
      await expect(completionRepository.listCompletionsForTask('task-1')).resolves.toHaveLength(1);
      expect(evidenceService.deletedCompletionIds).toHaveLength(1);
    } finally {
      await database.closeAsync();
    }
  });

  it('preserves completion history when a task is archived', async () => {
    const { database } = await createNodeSqliteTestDatabase();
    try {
      const taskRepository = createSqliteTaskRepository(database);
      const completionRepository = createSqliteCompletionRepository(database);
      const evidenceService = new FakeEvidenceService();
      const service = createTaskCompletionService({
        taskRepository,
        completionRepository,
        database: createTaskCompletionDatabase(database),
        evidenceService,
        clock: () => Date.UTC(2025, 0, 1, 10),
        createId: () => 'completion-history',
      });
      await taskRepository.createTask(task());
      await service.saveCompletion({ taskId: 'task-1', note: 'done' });

      await taskRepository.updateTaskStatus('task-1', 'archived', '2025-01-02T10:00:00.000Z');

      await expect(completionRepository.listCompletionsForTask('task-1')).resolves.toHaveLength(1);
      await expect(
        database.runAsync('DELETE FROM tasks WHERE id = ?', ['task-1']),
      ).rejects.toThrow(/FOREIGN KEY|constraint/i);
      await expect(completionRepository.listCompletionsForTask('task-1')).resolves.toHaveLength(1);
    } finally {
      await database.closeAsync();
    }
  });
});
