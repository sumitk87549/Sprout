import type { DatabaseExecutor } from '@/lib/database/serialized-database';

import type { TaskCompletionAttachment, TaskRecord } from '@/types';

import { createSqliteCompletionRepository, type StoredTaskCompletion } from '../completion-repository';
import { createSqliteTaskRepository } from '../task-repository';

interface RecordedQuery {
  source: string;
  params?: unknown;
}

class FakeSqliteDatabase {
  readonly queries: RecordedQuery[] = [];
  firstRow: unknown = null;
  allRows: unknown[] = [];

  async getFirstAsync<T>(_source: string, params?: unknown): Promise<T | null> {
    this.queries.push({ source: _source, params });
    return this.firstRow as T | null;
  }

  async getAllAsync<T>(_source: string, params?: unknown): Promise<T[]> {
    this.queries.push({ source: _source, params });
    return this.allRows as T[];
  }

  async runAsync(source: string, params?: unknown) {
    this.queries.push({ source, params });
    return { lastInsertRowId: 1, changes: 1 };
  }
}

function task(overrides: Partial<TaskRecord> = {}): TaskRecord {
  return {
    id: 'task-1',
    title: 'Write tests',
    description: 'Phase 3',
    scheduledDate: null,
    status: 'open',
    createdAt: '2025-01-01T09:00:00.000Z',
    updatedAt: '2025-01-01T09:00:00.000Z',
    ...overrides,
  };
}

function taskRow(overrides: Record<string, unknown> = {}) {
  const record = task();
  return {
    id: record.id,
    title: record.title,
    description: record.description,
    scheduled_date: record.scheduledDate,
    status: record.status,
    created_at: record.createdAt,
    updated_at: record.updatedAt,
    ...overrides,
  };
}

function completion(overrides: Partial<StoredTaskCompletion> = {}): StoredTaskCompletion {
  return {
    id: 'completion-1',
    taskId: 'task-1',
    taskTitleSnapshot: 'Write tests',
    note: 'Done',
    completedAt: '2025-01-01T10:00:00.000Z',
    createdAt: '2025-01-01T10:00:00.000Z',
    ...overrides,
  };
}

function attachment(overrides: Partial<TaskCompletionAttachment> = {}): TaskCompletionAttachment {
  return {
    id: 'attachment-1',
    completionId: 'completion-1',
    localUri: 'file:///documents/Sprout/completion-evidence/completion-1/a.jpg',
    originalFilename: 'a.jpg',
    mimeType: 'image/jpeg',
    fileSizeBytes: 123_456,
    width: 1600,
    height: 900,
    sortOrder: 0,
    createdAt: '2025-01-01T10:00:00.000Z',
    ...overrides,
  };
}

describe('sqlite task repository', () => {
  it('maps task rows and filters by status with a bound limit', async () => {
    const db = new FakeSqliteDatabase();
    db.allRows = [taskRow({ status: 'completed' })];
    const repository = createSqliteTaskRepository(db as unknown as DatabaseExecutor);

    const tasks = await repository.listTasks('completed', 5);

    expect(tasks[0]).toMatchObject({ id: 'task-1', status: 'completed' });
    const query = db.queries[0];
    expect(query.source).toContain('WHERE status = ?');
    expect(query.source).toContain('LIMIT ?');
    expect(query.params).toEqual(['completed', 5]);
  });

  it('inserts and updates tasks with parameterized values', async () => {
    const db = new FakeSqliteDatabase();
    const repository = createSqliteTaskRepository(db as unknown as DatabaseExecutor);
    const record = task({ title: "O'Brien", description: null });

    await repository.createTask(record);
    await repository.updateTaskStatus(record.id, 'archived', '2025-01-01T11:00:00.000Z');

    const insert = db.queries.find((query) => query.source.includes('INSERT INTO tasks'));
    expect(insert?.params).toEqual([
      record.id,
      record.title,
      null,
      record.scheduledDate,
      record.status,
      record.createdAt,
      record.updatedAt,
    ]);
    const update = db.queries.find((query) => query.source.includes('UPDATE tasks'));
    expect(update?.params).toEqual(['archived', '2025-01-01T11:00:00.000Z', record.id]);
  });
});

describe('sqlite completion repository', () => {
  it('inserts completion snapshots and attachment metadata', async () => {
    const db = new FakeSqliteDatabase();
    const repository = createSqliteCompletionRepository(db as unknown as DatabaseExecutor);

    await repository.insertCompletion(completion());
    await repository.insertAttachment(attachment());

    const completionInsert = db.queries.find((query) =>
      query.source.includes('INSERT INTO task_completions'),
    );
    expect(completionInsert?.params).toEqual([
      'completion-1',
      'task-1',
      'Write tests',
      'Done',
      '2025-01-01T10:00:00.000Z',
      '2025-01-01T10:00:00.000Z',
    ]);
    const attachmentInsert = db.queries.find((query) =>
      query.source.includes('INSERT INTO completion_attachments'),
    );
    expect(attachmentInsert?.params).toEqual([
      'attachment-1',
      'completion-1',
      'file:///documents/Sprout/completion-evidence/completion-1/a.jpg',
      'a.jpg',
      'image/jpeg',
      123_456,
      1600,
      900,
      0,
      '2025-01-01T10:00:00.000Z',
    ]);
  });

  it('lists attachments by sort order and counts completions in a range', async () => {
    const db = new FakeSqliteDatabase();
    db.allRows = [
      {
        id: 'attachment-2',
        completion_id: 'completion-1',
        local_uri: 'file:///b.jpg',
        original_filename: null,
        mime_type: 'image/jpeg',
        file_size_bytes: 10,
        width: 100,
        height: 100,
        sort_order: 1,
        created_at: '2025-01-01T10:00:00.000Z',
      },
    ];
    db.firstRow = { count: 2 };
    const repository = createSqliteCompletionRepository(db as unknown as DatabaseExecutor);

    const attachments = await repository.listAttachmentsForCompletion('completion-1');
    const count = await repository.countCompletionsCompletedBetween(
      '2025-01-01T00:00:00.000Z',
      '2025-01-02T00:00:00.000Z',
    );

    expect(attachments[0]).toMatchObject({ id: 'attachment-2', sortOrder: 1 });
    expect(count).toBe(2);
    expect(db.queries.at(-1)?.params).toEqual([
      '2025-01-01T00:00:00.000Z',
      '2025-01-02T00:00:00.000Z',
    ]);
  });
});
