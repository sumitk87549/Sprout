import {
  COMPLETION_ATTACHMENTS_SCHEMA_SQL,
  DATABASE_VERSION,
  FOCUS_SESSIONS_SCHEMA_SQL,
  PHASE_FOUR_SCHEMA_SQL,
  TASKS_SCHEMA_SQL,
  TASK_COMPLETIONS_SCHEMA_SQL,
} from '../schema';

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

  it('uses the Phase 4A schema version', () => {
    expect(DATABASE_VERSION).toBe(3);
  });
});

describe('phase 3 schema', () => {
  it('creates persistent tasks with status checks and indexes', () => {
    expect(TASKS_SCHEMA_SQL).toContain('CREATE TABLE IF NOT EXISTS tasks');
    expect(TASKS_SCHEMA_SQL).toContain("status IN ('open', 'completed', 'archived')");
    expect(TASKS_SCHEMA_SQL).toContain('idx_tasks_status');
    expect(TASKS_SCHEMA_SQL).toContain('idx_tasks_created_at');
  });

  it('creates completion history with title snapshots and task foreign keys', () => {
    expect(TASK_COMPLETIONS_SCHEMA_SQL).toContain('CREATE TABLE IF NOT EXISTS task_completions');
    expect(TASK_COMPLETIONS_SCHEMA_SQL).toContain('task_title_snapshot TEXT NOT NULL');
    expect(TASK_COMPLETIONS_SCHEMA_SQL).toContain('REFERENCES tasks(id) ON DELETE RESTRICT');
    expect(TASK_COMPLETIONS_SCHEMA_SQL).toContain('idx_task_completions_task_id');
    expect(TASK_COMPLETIONS_SCHEMA_SQL).toContain('idx_task_completions_completed_at');
  });

  it('creates attachment metadata with completion foreign keys and ordering', () => {
    expect(COMPLETION_ATTACHMENTS_SCHEMA_SQL).toContain(
      'CREATE TABLE IF NOT EXISTS completion_attachments',
    );
    expect(COMPLETION_ATTACHMENTS_SCHEMA_SQL).toContain(
      'REFERENCES task_completions(id) ON DELETE CASCADE',
    );
    expect(COMPLETION_ATTACHMENTS_SCHEMA_SQL).toContain('local_uri TEXT NOT NULL');
    expect(COMPLETION_ATTACHMENTS_SCHEMA_SQL).toContain('sort_order INTEGER NOT NULL');
    expect(COMPLETION_ATTACHMENTS_SCHEMA_SQL).toContain('idx_completion_attachments_sort_order');
  });
});

describe('phase 4A schema', () => {
  it('adds an optional local scheduled date to tasks', () => {
    expect(PHASE_FOUR_SCHEMA_SQL).toContain('ALTER TABLE tasks ADD COLUMN scheduled_date TEXT NULL');
    expect(PHASE_FOUR_SCHEMA_SQL).toContain('idx_tasks_scheduled_date');
    expect(PHASE_FOUR_SCHEMA_SQL).toContain('ON tasks(scheduled_date)');
  });
});
