import type { SQLiteBindParams, SQLiteDatabase, SQLiteRunResult } from 'expo-sqlite';

import { createSerializedDatabase } from '../serialized-database';

class FakeRawDatabase {
  active = 0;
  maxActive = 0;
  failNextRun = false;

  private async track<T>(operation: () => T | Promise<T>): Promise<T> {
    this.active += 1;
    this.maxActive = Math.max(this.maxActive, this.active);
    try {
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
      return await operation();
    } finally {
      this.active -= 1;
    }
  }

  getFirstAsync<T>(_source: string, _params: SQLiteBindParams): Promise<T | null> {
    return this.track(async () => null as T | null);
  }

  getAllAsync<T>(_source: string, _params: SQLiteBindParams): Promise<T[]> {
    return this.track(async () => [] as T[]);
  }

  runAsync(_source: string, _params: SQLiteBindParams): Promise<SQLiteRunResult> {
    return this.track(async () => {
      if (this.failNextRun) {
        this.failNextRun = false;
        throw new Error('write failed');
      }
      return { lastInsertRowId: 1, changes: 1 };
    });
  }

  async withTransactionAsync(task: () => Promise<void>): Promise<void> {
    await task();
  }

  async closeAsync(): Promise<void> {}
}

describe('serialized database', () => {
  it('serializes reads and writes through one connection', async () => {
    const raw = new FakeRawDatabase();
    const database = createSerializedDatabase(raw as unknown as SQLiteDatabase);

    await Promise.all([
      database.getFirstAsync('SELECT 1', []),
      database.getAllAsync('SELECT 2', []),
      database.runAsync('UPDATE test SET value = 1', []),
    ]);

    expect(raw.maxActive).toBe(1);
  });

  it('keeps transaction work indivisible and recovers after errors', async () => {
    const raw = new FakeRawDatabase();
    const database = createSerializedDatabase(raw as unknown as SQLiteDatabase);

    await Promise.all([
      database.withTransactionAsync(async (txn) => {
        await txn.runAsync('INSERT INTO test VALUES (1)', []);
        await txn.getFirstAsync('SELECT 1', []);
      }),
      database.getFirstAsync('SELECT outside', []),
    ]);
    expect(raw.maxActive).toBe(1);

    raw.failNextRun = true;
    await expect(database.runAsync('INSERT INTO test VALUES (2)', [])).rejects.toThrow(
      'write failed',
    );
    await expect(database.getFirstAsync('SELECT 3', [])).resolves.toBeNull();
  });
});
