import type { TransactionalDatabase } from '@/lib/database/serialized-database';

import type { FocusSessionRecord } from '@/types';

import {
  ActiveFocusSessionExistsError,
  createSqliteFocusSessionRepository,
} from '../focus-session-repository';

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

  async withTransactionAsync<T>(task: (txn: this) => Promise<T>): Promise<T> {
    return task(this);
  }
}

function sessionRecord(overrides: Partial<FocusSessionRecord> = {}): FocusSessionRecord {
  return {
    id: 'session-1',
    taskId: 'task-1',
    taskTitle: 'Write tests',
    startedAt: '2025-01-01T09:00:00.000Z',
    pausedAt: null,
    endedAt: null,
    accumulatedPauseMs: 0,
    elapsedMs: null,
    status: 'running',
    createdAt: '2025-01-01T09:00:00.000Z',
    updatedAt: '2025-01-01T09:00:00.000Z',
    ...overrides,
  };
}

function sessionRow(overrides: Record<string, unknown> = {}) {
  const session = sessionRecord();
  return {
    id: session.id,
    task_id: session.taskId,
    task_title: session.taskTitle,
    started_at: session.startedAt,
    paused_at: session.pausedAt,
    ended_at: session.endedAt,
    accumulated_pause_ms: session.accumulatedPauseMs,
    elapsed_ms: session.elapsedMs,
    status: session.status,
    created_at: session.createdAt,
    updated_at: session.updatedAt,
    ...overrides,
  };
}

describe('sqlite focus session repository', () => {
  it('loads the active session with parameterized status values', async () => {
    const db = new FakeSqliteDatabase();
    db.firstRow = sessionRow({ status: 'paused', paused_at: '2025-01-01T09:05:00.000Z' });
    const repository = createSqliteFocusSessionRepository(db as unknown as TransactionalDatabase);

    const session = await repository.getActiveSession();

    expect(session).toMatchObject({
      id: 'session-1',
      taskId: 'task-1',
      taskTitle: 'Write tests',
      status: 'paused',
    });
    expect(db.queries[0]?.source).toContain('status IN (?, ?)');
    expect(db.queries[0]?.params).toEqual(['running', 'paused']);
  });

  it('inserts a new session inside an exclusive transaction when none is active', async () => {
    const db = new FakeSqliteDatabase();
    db.firstRow = null;
    const repository = createSqliteFocusSessionRepository(db as unknown as TransactionalDatabase);
    const session = sessionRecord({ id: 'new-session' });

    await repository.createSession(session);

    const insert = db.queries.find((query) => query.source.includes('INSERT INTO focus_sessions'));
    expect(insert?.params).toEqual([
      session.id,
      session.taskId,
      session.taskTitle,
      session.startedAt,
      session.pausedAt,
      session.endedAt,
      session.accumulatedPauseMs,
      session.elapsedMs,
      session.status,
      session.createdAt,
      session.updatedAt,
    ]);
  });

  it('rejects creating a session while another is active', async () => {
    const db = new FakeSqliteDatabase();
    db.firstRow = sessionRow({ id: 'active-session', status: 'running' });
    const repository = createSqliteFocusSessionRepository(db as unknown as TransactionalDatabase);

    await expect(repository.createSession(sessionRecord({ id: 'second' }))).rejects.toBeInstanceOf(
      ActiveFocusSessionExistsError,
    );
    expect(
      db.queries.some((query) => query.source.includes('INSERT INTO focus_sessions')),
    ).toBe(false);
  });

  it('updates mutable session fields by id', async () => {
    const db = new FakeSqliteDatabase();
    const repository = createSqliteFocusSessionRepository(db as unknown as TransactionalDatabase);
    const session = sessionRecord({
      status: 'stopped',
      endedAt: '2025-01-01T09:10:00.000Z',
      elapsedMs: 600_000,
      updatedAt: '2025-01-01T09:10:00.000Z',
    });

    await repository.updateSession(session);

    const update = db.queries.find((query) => query.source.includes('UPDATE focus_sessions'));
    expect(update?.source).toContain('WHERE id = ?');
    expect((update?.params as unknown[]).at(-1)).toBe(session.id);
    expect(update?.params).toContain(600_000);
  });

  it('lists sessions started inside a local day range', async () => {
    const db = new FakeSqliteDatabase();
    db.allRows = [sessionRow()];
    const repository = createSqliteFocusSessionRepository(db as unknown as TransactionalDatabase);

    const sessions = await repository.listSessionsStartedBetween(
      '2025-01-01T00:00:00.000Z',
      '2025-01-02T00:00:00.000Z',
      10,
    );

    expect(sessions).toHaveLength(1);
    const query = db.queries.find((item) => item.source.includes('started_at >='));
    expect(query?.params).toEqual([
      '2025-01-01T00:00:00.000Z',
      '2025-01-02T00:00:00.000Z',
      10,
    ]);
  });

  it('aggregates task focus stats without a recent-session limit', async () => {
    const db = new FakeSqliteDatabase();
    db.firstRow = { session_count: 105, focused_ms: 6_300_000.4 };
    const repository = createSqliteFocusSessionRepository(db as unknown as TransactionalDatabase);

    const stats = await repository.getTaskFocusStats(
      'task-1',
      '2025-01-02T00:00:00.000Z',
    );

    expect(stats).toEqual({ focusedMs: 6_300_000, sessionCount: 105 });
    const query = db.queries[0];
    expect(query?.source).toContain('COUNT(*) AS session_count');
    expect(query?.source).toContain('SUM(');
    expect(query?.source).not.toContain('LIMIT');
    expect(query?.params).toEqual(['2025-01-02T00:00:00.000Z', 'task-1']);
  });
});
