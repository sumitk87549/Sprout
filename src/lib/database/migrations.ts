import type { SQLiteDatabase } from 'expo-sqlite';

import {
  DATABASE_VERSION,
  FOCUS_SESSIONS_SCHEMA_SQL,
  PHASE_FOUR_SCHEMA_SQL,
  PHASE_THREE_SCHEMA_SQL,
} from './schema';

export async function migrateDatabase(db: SQLiteDatabase): Promise<void> {
  // journal_mode is persistent; foreign_keys is per-connection and must be set
  // before any transaction on this connection. Runtime access is serialized
  // through createSerializedDatabase, so FK-dependent writes stay on this
  // connection inside one indivisible queued transaction.
  await db.execAsync('PRAGMA journal_mode = WAL;');
  await db.execAsync('PRAGMA foreign_keys = ON;');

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

  const fromVersion = versionRow.user_version;

  await db.withTransactionAsync(async () => {
    if (fromVersion < 1) {
      await db.execAsync(FOCUS_SESSIONS_SCHEMA_SQL);
    }
    if (fromVersion < 2) {
      await db.execAsync(PHASE_THREE_SCHEMA_SQL);
    }
    if (fromVersion < 3) {
      await db.execAsync(PHASE_FOUR_SCHEMA_SQL);
    }
    await db.execAsync(`PRAGMA user_version = ${DATABASE_VERSION}`);
  });
}
