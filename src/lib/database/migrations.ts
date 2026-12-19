import type { SQLiteDatabase } from 'expo-sqlite';

import { DATABASE_VERSION, FOCUS_SESSIONS_SCHEMA_SQL } from './schema';

export async function migrateDatabase(db: SQLiteDatabase): Promise<void> {
  await db.execAsync('PRAGMA journal_mode = WAL;');

  const versionRow = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  if (versionRow === null) {
    throw new Error('Could not read the Sprout database schema version.');
  }
  if (versionRow.user_version > DATABASE_VERSION) {
    throw new Error('The Sprout database schema is newer than this app supports.');
  }
  if (versionRow.user_version === DATABASE_VERSION) {
    return;
  }

  await db.withTransactionAsync(async () => {
    await db.execAsync(FOCUS_SESSIONS_SCHEMA_SQL);
    await db.execAsync(`PRAGMA user_version = ${DATABASE_VERSION}`);
  });
}
