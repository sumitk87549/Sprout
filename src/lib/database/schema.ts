export const DATABASE_NAME = 'sprout.db';
export const DATABASE_VERSION = 3;

export const FOCUS_SESSIONS_TABLE = 'focus_sessions';
export const TASKS_TABLE = 'tasks';
export const TASK_COMPLETIONS_TABLE = 'task_completions';
export const COMPLETION_ATTACHMENTS_TABLE = 'completion_attachments';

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

export const TASKS_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL CHECK (status IN ('open', 'completed', 'archived')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_tasks_status
  ON tasks(status);

CREATE INDEX IF NOT EXISTS idx_tasks_created_at
  ON tasks(created_at);
`;

export const TASK_COMPLETIONS_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS task_completions (
  id TEXT PRIMARY KEY NOT NULL,
  task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE RESTRICT,
  task_title_snapshot TEXT NOT NULL,
  note TEXT,
  completed_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_task_completions_task_id
  ON task_completions(task_id);

CREATE INDEX IF NOT EXISTS idx_task_completions_completed_at
  ON task_completions(completed_at);
`;

export const COMPLETION_ATTACHMENTS_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS completion_attachments (
  id TEXT PRIMARY KEY NOT NULL,
  completion_id TEXT NOT NULL REFERENCES task_completions(id) ON DELETE CASCADE,
  local_uri TEXT NOT NULL,
  original_filename TEXT,
  mime_type TEXT NOT NULL,
  file_size_bytes INTEGER NOT NULL CHECK (file_size_bytes >= 0),
  width INTEGER NOT NULL CHECK (width > 0),
  height INTEGER NOT NULL CHECK (height > 0),
  sort_order INTEGER NOT NULL CHECK (sort_order >= 0),
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_completion_attachments_completion_id
  ON completion_attachments(completion_id);

CREATE INDEX IF NOT EXISTS idx_completion_attachments_sort_order
  ON completion_attachments(completion_id, sort_order);
`;

export const PHASE_THREE_SCHEMA_SQL = `
${TASKS_SCHEMA_SQL}
${TASK_COMPLETIONS_SCHEMA_SQL}
${COMPLETION_ATTACHMENTS_SCHEMA_SQL}
`;

export const PHASE_FOUR_SCHEMA_SQL = `
ALTER TABLE tasks ADD COLUMN scheduled_date TEXT NULL;

CREATE INDEX IF NOT EXISTS idx_tasks_scheduled_date
  ON tasks(scheduled_date);
`;
