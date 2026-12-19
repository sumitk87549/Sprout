import type { SQLiteDatabase } from 'expo-sqlite';

import { NodeSqliteDatabase } from '../node-sqlite-test-database';
import { migrateDatabase } from '../migrations';
import { FOCUS_SESSIONS_SCHEMA_SQL, PHASE_THREE_SCHEMA_SQL } from '../schema';

describe('database migrations', () => {
  it('migrates a version 2 database to version 3 without losing tasks', async () => {
    const nodeDatabase = new NodeSqliteDatabase();
    const sqlite = nodeDatabase as unknown as SQLiteDatabase;

    try {
      await sqlite.execAsync(FOCUS_SESSIONS_SCHEMA_SQL);
      await sqlite.execAsync(PHASE_THREE_SCHEMA_SQL);
      await sqlite.execAsync('PRAGMA user_version = 2;');
      await sqlite.runAsync(
        `INSERT INTO tasks (id, title, description, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          'legacy-task',
          'Legacy task',
          'Keep me',
          'open',
          '2025-01-01T09:00:00.000Z',
          '2025-01-01T09:00:00.000Z',
        ],
      );

      await migrateDatabase(sqlite);

      const version = await sqlite.getFirstAsync<{ user_version: number }>(
        'PRAGMA user_version',
        [],
      );
      expect(version?.user_version).toBe(3);

      const columns = await sqlite.getAllAsync<{ name: string }>(
        'PRAGMA table_info(tasks)',
        [],
      );
      expect(columns.map((column) => column.name)).toContain('scheduled_date');

      const indexes = await sqlite.getAllAsync<{ name: string }>(
        `SELECT name
         FROM sqlite_master
         WHERE type = 'index' AND name = 'idx_tasks_scheduled_date'`,
        [],
      );
      expect(indexes).toHaveLength(1);

      const task = await sqlite.getFirstAsync<{
        id: string;
        title: string;
        scheduled_date: string | null;
      }>('SELECT id, title, scheduled_date FROM tasks WHERE id = ?', ['legacy-task']);
      expect(task).toMatchObject({
        id: 'legacy-task',
        title: 'Legacy task',
        scheduled_date: null,
      });
    } finally {
      await nodeDatabase.closeAsync();
    }
  });
});
