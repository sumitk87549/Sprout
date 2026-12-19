import type { SQLiteBindParams, SQLiteDatabase, SQLiteRunResult } from 'expo-sqlite';

export interface DatabaseExecutor {
  getFirstAsync<T>(source: string, params: SQLiteBindParams): Promise<T | null>;
  getAllAsync<T>(source: string, params: SQLiteBindParams): Promise<T[]>;
  runAsync(source: string, params: SQLiteBindParams): Promise<SQLiteRunResult>;
}

export interface TransactionalDatabase extends DatabaseExecutor {
  withTransactionAsync<T>(task: (db: DatabaseExecutor) => Promise<T>): Promise<T>;
  closeAsync(): Promise<void>;
}

function createTransactionExecutor(database: SQLiteDatabase): DatabaseExecutor {
  return {
    getFirstAsync: (source, params) => database.getFirstAsync(source, params),
    getAllAsync: (source, params) => database.getAllAsync(source, params),
    runAsync: (source, params) => database.runAsync(source, params),
  };
}

export function createSerializedDatabase(database: SQLiteDatabase): TransactionalDatabase {
  let tail: Promise<void> = Promise.resolve();

  function enqueue<T>(operation: () => Promise<T>): Promise<T> {
    const result = tail.then(operation);
    tail = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }

  const executor: DatabaseExecutor = {
    getFirstAsync: (source, params) => enqueue(() => database.getFirstAsync(source, params)),
    getAllAsync: (source, params) => enqueue(() => database.getAllAsync(source, params)),
    runAsync: (source, params) => enqueue(() => database.runAsync(source, params)),
  };

  async function withTransactionAsync<T>(
    task: (db: DatabaseExecutor) => Promise<T>,
  ): Promise<T> {
    return enqueue(async () => {
      let result!: T;
      await database.withTransactionAsync(async () => {
        result = await task(createTransactionExecutor(database));
      });
      return result;
    });
  }

  return {
    ...executor,
    withTransactionAsync,
    closeAsync: () => enqueue(() => database.closeAsync()),
  };
}
