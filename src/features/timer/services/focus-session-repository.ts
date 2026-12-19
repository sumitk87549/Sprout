import type {
  DatabaseExecutor,
  TransactionalDatabase,
} from '@/lib/database/serialized-database';
import type { FocusSessionRecord, FocusSessionStatus, TaskFocusStats } from '@/types';

export type FocusSessionDatabase = DatabaseExecutor;

export interface DailyFocusStat {
  dateKey: string;
  focusedMs: number;
}

export interface FocusSessionRepository {
  getActiveSession(): Promise<FocusSessionRecord | null>;
  getSessionById(id: string): Promise<FocusSessionRecord | null>;
  listSessions(limit?: number): Promise<FocusSessionRecord[]>;
  listSessionsStartedBetween(
    startIso: string,
    endIso: string,
    limit?: number,
  ): Promise<FocusSessionRecord[]>;
  listSessionStartTimestampsBetween(startIso: string, endIso: string): Promise<string[]>;
  listSessionsForTask(taskId: string, limit?: number): Promise<FocusSessionRecord[]>;
  getTaskFocusStats(taskId: string, nowIso: string): Promise<TaskFocusStats>;
  getDayFocusStats(startIso: string, endIso: string, nowIso: string): Promise<TaskFocusStats>;
  getLifetimeFocusStats(nowIso: string): Promise<TaskFocusStats>;
  listFocusedDayKeys(nowIso: string): Promise<string[]>;
  listDailyFocusStats(
    startIso: string,
    endIso: string,
    nowIso: string,
  ): Promise<DailyFocusStat[]>;
  createSession(session: FocusSessionRecord): Promise<void>;
  updateSession(session: FocusSessionRecord): Promise<void>;
}

export class ActiveFocusSessionExistsError extends Error {
  readonly activeSession: FocusSessionRecord;

  constructor(activeSession: FocusSessionRecord) {
    super('A focus session is already active.');
    this.name = 'ActiveFocusSessionExistsError';
    this.activeSession = activeSession;
  }
}

interface FocusSessionRow {
  id: string;
  task_id: string | null;
  task_title: string;
  started_at: string;
  paused_at: string | null;
  ended_at: string | null;
  accumulated_pause_ms: number;
  elapsed_ms: number | null;
  status: FocusSessionStatus;
  created_at: string;
  updated_at: string;
}

const SESSION_COLUMNS = `
  id,
  task_id,
  task_title,
  started_at,
  paused_at,
  ended_at,
  accumulated_pause_ms,
  elapsed_ms,
  status,
  created_at,
  updated_at
`;

const ACTIVE_STATUSES: FocusSessionStatus[] = ['running', 'paused'];

const FOCUSED_MS_SQL = `MAX(
  0,
  CASE
    WHEN status = 'stopped' THEN COALESCE(
      elapsed_ms,
      MAX(
        0,
        (julianday(COALESCE(ended_at, now_value)) - julianday(started_at)) * 86400000
          - MAX(0, accumulated_pause_ms)
      )
    )
    WHEN status = 'paused' THEN
      CASE
        WHEN paused_at IS NULL THEN 0
        ELSE MAX(
          0,
          (julianday(paused_at) - julianday(started_at)) * 86400000
            - MAX(0, accumulated_pause_ms)
        )
      END
    WHEN status = 'running' THEN MAX(
      0,
      (julianday(now_value) - julianday(started_at)) * 86400000
        - MAX(0, accumulated_pause_ms)
    )
    ELSE 0
  END
)`;

function mapFocusSessionRow(row: FocusSessionRow): FocusSessionRecord {
  if (!ACTIVE_STATUSES.includes(row.status) && row.status !== 'stopped') {
    throw new Error(`Unknown focus session status: ${String(row.status)}`);
  }

  return {
    id: row.id,
    taskId: row.task_id,
    taskTitle: row.task_title,
    startedAt: row.started_at,
    pausedAt: row.paused_at,
    endedAt: row.ended_at,
    accumulatedPauseMs: Number(row.accumulated_pause_ms ?? 0),
    elapsedMs: row.elapsed_ms === null ? null : Number(row.elapsed_ms),
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function getActiveFocusSession(
  db: FocusSessionDatabase,
): Promise<FocusSessionRecord | null> {
  const row = await db.getFirstAsync<FocusSessionRow>(
    `SELECT ${SESSION_COLUMNS}
     FROM focus_sessions
     WHERE status IN (?, ?)
     ORDER BY started_at DESC
     LIMIT 1`,
    ACTIVE_STATUSES,
  );

  return row ? mapFocusSessionRow(row) : null;
}

async function getFocusSessionById(
  db: FocusSessionDatabase,
  id: string,
): Promise<FocusSessionRecord | null> {
  const row = await db.getFirstAsync<FocusSessionRow>(
    `SELECT ${SESSION_COLUMNS}
     FROM focus_sessions
     WHERE id = ?
     LIMIT 1`,
    [id],
  );

  return row ? mapFocusSessionRow(row) : null;
}

async function listFocusSessions(
  db: FocusSessionDatabase,
  limit = 20,
): Promise<FocusSessionRecord[]> {
  const rows = await db.getAllAsync<FocusSessionRow>(
    `SELECT ${SESSION_COLUMNS}
     FROM focus_sessions
     ORDER BY started_at DESC
     LIMIT ?`,
    [limit],
  );

  return rows.map(mapFocusSessionRow);
}

async function listFocusSessionsStartedBetween(
  db: FocusSessionDatabase,
  startIso: string,
  endIso: string,
  limit?: number,
): Promise<FocusSessionRecord[]> {
  const limitClause = limit === undefined ? '' : 'LIMIT ?';
  const params = limit === undefined ? [startIso, endIso] : [startIso, endIso, limit];
  const rows = await db.getAllAsync<FocusSessionRow>(
    `SELECT ${SESSION_COLUMNS}
     FROM focus_sessions
     WHERE started_at >= ? AND started_at < ?
     ORDER BY started_at DESC
     ${limitClause}`,
    params,
  );

  return rows.map(mapFocusSessionRow);
}

async function listSessionStartTimestampsBetween(
  db: FocusSessionDatabase,
  startIso: string,
  endIso: string,
): Promise<string[]> {
  const rows = await db.getAllAsync<{ started_at: string }>(
    `SELECT started_at
     FROM focus_sessions
     WHERE started_at >= ? AND started_at < ?`,
    [startIso, endIso],
  );
  return rows.map((row) => row.started_at);
}

async function listFocusSessionsForTask(
  db: FocusSessionDatabase,
  taskId: string,
  limit = 100,
): Promise<FocusSessionRecord[]> {
  const rows = await db.getAllAsync<FocusSessionRow>(
    `SELECT ${SESSION_COLUMNS}
     FROM focus_sessions
     WHERE task_id = ?
     ORDER BY started_at DESC
     LIMIT ?`,
    [taskId, limit],
  );

  return rows.map(mapFocusSessionRow);
}

async function getTaskFocusStats(
  db: FocusSessionDatabase,
  taskId: string,
  nowIso: string,
): Promise<TaskFocusStats> {
  const row = await db.getFirstAsync<{ session_count: number; focused_ms: number | null }>(
    `WITH current_now(now_value) AS (SELECT ?)
     SELECT COUNT(*) AS session_count,
            SUM(${FOCUSED_MS_SQL}) AS focused_ms
     FROM focus_sessions, current_now
     WHERE task_id = ?`,
    [nowIso, taskId],
  );

  return {
    focusedMs: Math.max(0, Math.round(Number(row?.focused_ms ?? 0))),
    sessionCount: Number(row?.session_count ?? 0),
  };
}

async function getDayFocusStats(
  db: FocusSessionDatabase,
  startIso: string,
  endIso: string,
  nowIso: string,
): Promise<TaskFocusStats> {
  const row = await db.getFirstAsync<{ session_count: number; focused_ms: number | null }>(
    `WITH current_now(now_value) AS (SELECT ?)
     SELECT COUNT(*) AS session_count,
            SUM(${FOCUSED_MS_SQL}) AS focused_ms
     FROM focus_sessions, current_now
     WHERE started_at >= ? AND started_at < ?`,
    [nowIso, startIso, endIso],
  );

  return {
    focusedMs: Math.max(0, Math.round(Number(row?.focused_ms ?? 0))),
    sessionCount: Number(row?.session_count ?? 0),
  };
}

async function getLifetimeFocusStats(
  db: FocusSessionDatabase,
  nowIso: string,
): Promise<TaskFocusStats> {
  const row = await db.getFirstAsync<{ session_count: number; focused_ms: number | null }>(
    `WITH current_now(now_value) AS (SELECT ?)
     SELECT COUNT(*) AS session_count,
            SUM(${FOCUSED_MS_SQL}) AS focused_ms
     FROM focus_sessions, current_now`,
    [nowIso],
  );

  return {
    focusedMs: Math.max(0, Math.round(Number(row?.focused_ms ?? 0))),
    sessionCount: Number(row?.session_count ?? 0),
  };
}

async function listFocusedDayKeys(
  db: FocusSessionDatabase,
  nowIso: string,
): Promise<string[]> {
  const rows = await db.getAllAsync<{ day_key: string }>(
    `WITH current_now(now_value) AS (SELECT ?)
     SELECT DISTINCT date(started_at, 'localtime') AS day_key
     FROM focus_sessions, current_now
     WHERE date(started_at, 'localtime') IS NOT NULL
       AND ${FOCUSED_MS_SQL} > 0`,
    [nowIso],
  );
  return rows.map((row) => row.day_key);
}

async function listDailyFocusStats(
  db: FocusSessionDatabase,
  startIso: string,
  endIso: string,
  nowIso: string,
): Promise<DailyFocusStat[]> {
  const rows = await db.getAllAsync<{ date_key: string; focused_ms: number | null }>(
    `WITH current_now(now_value) AS (SELECT ?)
     SELECT date(started_at, 'localtime') AS date_key,
            SUM(${FOCUSED_MS_SQL}) AS focused_ms
     FROM focus_sessions, current_now
     WHERE started_at >= ? AND started_at < ?
       AND date(started_at, 'localtime') IS NOT NULL
     GROUP BY date(started_at, 'localtime')`,
    [nowIso, startIso, endIso],
  );

  return rows.map((row) => ({
    dateKey: row.date_key,
    focusedMs: Math.max(0, Math.round(Number(row.focused_ms ?? 0))),
  }));
}

async function insertFocusSession(
  db: FocusSessionDatabase,
  session: FocusSessionRecord,
): Promise<void> {
  await db.runAsync(
    `INSERT INTO focus_sessions (
      id,
      task_id,
      task_title,
      started_at,
      paused_at,
      ended_at,
      accumulated_pause_ms,
      elapsed_ms,
      status,
      created_at,
      updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      session.id,
      session.taskId,
      session.taskTitle,
      session.startedAt,
      session.pausedAt,
      session.endedAt,
      session.accumulatedPauseMs,
      session.elapsedMs,
      session.status,
      session.createdAt,
      session.updatedAt,
    ],
  );
}

async function updateFocusSession(
  db: FocusSessionDatabase,
  session: FocusSessionRecord,
): Promise<void> {
  await db.runAsync(
    `UPDATE focus_sessions
     SET task_id = ?,
         task_title = ?,
         started_at = ?,
         paused_at = ?,
         ended_at = ?,
         accumulated_pause_ms = ?,
         elapsed_ms = ?,
         status = ?,
         created_at = ?,
         updated_at = ?
     WHERE id = ?`,
    [
      session.taskId,
      session.taskTitle,
      session.startedAt,
      session.pausedAt,
      session.endedAt,
      session.accumulatedPauseMs,
      session.elapsedMs,
      session.status,
      session.createdAt,
      session.updatedAt,
      session.id,
    ],
  );
}

export function createSqliteFocusSessionRepository(
  db: TransactionalDatabase,
): FocusSessionRepository {
  return {
    getActiveSession: () => getActiveFocusSession(db),
    getSessionById: (id) => getFocusSessionById(db, id),
    listSessions: (limit) => listFocusSessions(db, limit),
    listSessionsStartedBetween: (startIso, endIso, limit) =>
      listFocusSessionsStartedBetween(db, startIso, endIso, limit),
    listSessionStartTimestampsBetween: (startIso, endIso) =>
      listSessionStartTimestampsBetween(db, startIso, endIso),
    listSessionsForTask: (taskId, limit) => listFocusSessionsForTask(db, taskId, limit),
    getTaskFocusStats: (taskId, nowIso) => getTaskFocusStats(db, taskId, nowIso),
    getDayFocusStats: (startIso, endIso, nowIso) =>
      getDayFocusStats(db, startIso, endIso, nowIso),
    getLifetimeFocusStats: (nowIso) => getLifetimeFocusStats(db, nowIso),
    listFocusedDayKeys: (nowIso) => listFocusedDayKeys(db, nowIso),
    listDailyFocusStats: (startIso, endIso, nowIso) =>
      listDailyFocusStats(db, startIso, endIso, nowIso),
    async createSession(session) {
      await db.withTransactionAsync(async (txn) => {
        const activeSession = await getActiveFocusSession(txn);
        if (activeSession) {
          throw new ActiveFocusSessionExistsError(activeSession);
        }
        await insertFocusSession(txn, session);
      });
    },
    updateSession: (session) => updateFocusSession(db, session),
  };
}
