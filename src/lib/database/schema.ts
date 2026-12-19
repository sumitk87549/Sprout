export const DATABASE_NAME = 'sprout.db';
export const DATABASE_VERSION = 1;

export const FOCUS_SESSIONS_TABLE = 'focus_sessions';

export const FOCUS_SESSIONS_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS focus_sessions (
  id TEXT PRIMARY KEY NOT NULL,
  task_id TEXT,
  task_title TEXT NOT NULL,
  started_at TEXT NOT NULL,
  paused_at TEXT,
  ended_at TEXT,
  accumulated_pause_ms INTEGER NOT NULL DEFAULT 0,
  elapsed_ms INTEGER,
  status TEXT NOT NULL CHECK (status IN ('running', 'paused', 'stopped')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_focus_sessions_started_at
  ON focus_sessions(started_at);

CREATE INDEX IF NOT EXISTS idx_focus_sessions_status
  ON focus_sessions(status);

CREATE INDEX IF NOT EXISTS idx_focus_sessions_task_id
  ON focus_sessions(task_id);

CREATE UNIQUE INDEX IF NOT EXISTS idx_focus_sessions_one_active
  ON focus_sessions((1))
  WHERE status IN ('running', 'paused');
`;
