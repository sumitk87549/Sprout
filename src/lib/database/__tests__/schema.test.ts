import { DATABASE_VERSION, FOCUS_SESSIONS_SCHEMA_SQL } from '../schema';

describe('focus session schema', () => {
  it('creates the focus_sessions table with timestamp-based fields', () => {
    expect(FOCUS_SESSIONS_SCHEMA_SQL).toContain('CREATE TABLE IF NOT EXISTS focus_sessions');
    for (const column of [
      'id TEXT PRIMARY KEY NOT NULL',
      'task_id TEXT',
      'task_title TEXT NOT NULL',
      'started_at TEXT NOT NULL',
      'paused_at TEXT',
      'ended_at TEXT',
      'accumulated_pause_ms INTEGER NOT NULL DEFAULT 0',
      'elapsed_ms INTEGER',
      'status TEXT NOT NULL',
      'created_at TEXT NOT NULL',
      'updated_at TEXT NOT NULL',
    ]) {
      expect(FOCUS_SESSIONS_SCHEMA_SQL).toContain(column);
    }
  });

  it('enforces at most one running or paused session', () => {
    expect(FOCUS_SESSIONS_SCHEMA_SQL).toContain('CREATE UNIQUE INDEX');
    expect(FOCUS_SESSIONS_SCHEMA_SQL).toContain('idx_focus_sessions_one_active');
    expect(FOCUS_SESSIONS_SCHEMA_SQL).toContain("WHERE status IN ('running', 'paused')");
  });

  it('uses the initial schema version', () => {
    expect(DATABASE_VERSION).toBe(1);
  });
});
