import type { SQLiteBindParams, SQLiteDatabase, SQLiteRunResult } from 'expo-sqlite';

import { migrateDatabase } from './migrations';
import { createSerializedDatabase, type TransactionalDatabase } from './serialized-database';

type SqlValue = string | number | null;

interface NodeSqliteStatementSync {
  get(...params: SqlValue[]): unknown;
  all(...params: SqlValue[]): unknown[];
  run(...params: SqlValue[]): { changes: number; lastInsertRowid: number };
}

interface NodeSqliteDatabaseSync {
  exec(source: string): void;
  prepare(source: string): NodeSqliteStatementSync;
  close(): void;
}

const { DatabaseSync } = jest.requireActual('node:sqlite') as {
  DatabaseSync: new (path?: string) => NodeSqliteDatabaseSync;
};

export class NodeSqliteDatabase {
  readonly raw = new DatabaseSync(':memory:');

  private bindValues(params: SQLiteBindParams | undefined): SqlValue[] {
    return Array.isArray(params) ? (params as SqlValue[]) : [];
  }

  async execAsync(source: string): Promise<void> {
    this.raw.exec(source);
  }

  async getFirstAsync<T>(source: string, params: SQLiteBindParams = []): Promise<T | null> {
    const row = this.raw.prepare(source).get(...this.bindValues(params));
    return (row ?? null) as T | null;
  }

  async getAllAsync<T>(source: string, params: SQLiteBindParams = []): Promise<T[]> {
    return this.raw.prepare(source).all(...this.bindValues(params)) as T[];
  }

  async runAsync(source: string, params: SQLiteBindParams = []): Promise<SQLiteRunResult> {
    const result = this.raw.prepare(source).run(...this.bindValues(params));
    return {
      lastInsertRowId: Number(result.lastInsertRowid),
      changes: Number(result.changes),
    };
  }

  async withTransactionAsync(task: () => Promise<void>): Promise<void> {
    this.raw.exec('BEGIN IMMEDIATE');
    try {
      await task();
      this.raw.exec('COMMIT');
    } catch (cause) {
      this.raw.exec('ROLLBACK');
      throw cause;
    }
  }

  async closeAsync(): Promise<void> {
    this.raw.close();
  }
}

export interface NodeSqliteTestDatabase {
  nodeDatabase: NodeSqliteDatabase;
  sqlite: SQLiteDatabase;
  database: TransactionalDatabase;
}

export async function createNodeSqliteTestDatabase(): Promise<NodeSqliteTestDatabase> {
  const nodeDatabase = new NodeSqliteDatabase();
  const sqlite = nodeDatabase as unknown as SQLiteDatabase;
  await migrateDatabase(sqlite);
  return {
    nodeDatabase,
    sqlite,
    database: createSerializedDatabase(sqlite),
  };
}
