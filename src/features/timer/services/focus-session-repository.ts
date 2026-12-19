import type { SQLiteBindParams, SQLiteDatabase, SQLiteRunResult } from 'expo-sqlite';

import type { FocusSessionRecord, FocusSessionStatus, TaskFocusStats } from '@/types';

export interface FocusSessionDatabase {
  getFirstAsync<T>(source: string, params: SQLiteBindParams): Promise<T | null>;
  getAllAsync<T>(source: string, params: SQLiteBindParams): Promise<T[]>;
  runAsync(source: string, params: SQLiteBindParams): Promise<SQLiteRunResult>;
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
  listSessionsForTask(taskId: string, limit?: number): Promise<FocusSessionRecord[]>;
  getTaskFocusStats(taskId: string, nowIso: string): Promise<TaskFocusStats>;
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
            SUM(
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
            ) AS focused_ms
     FROM focus_sessions, current_now
     WHERE task_id = ?`,
    [nowIso, taskId],
  );

  return {
    focusedMs: Math.max(0, Math.round(Number(row?.focused_ms ?? 0))),
    sessionCount: Number(row?.session_count ?? 0),
  };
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
  db: SQLiteDatabase,
): FocusSessionRepository {
  return {
    getActiveSession: () => getActiveFocusSession(db),
    getSessionById: (id) => getFocusSessionById(db, id),
    listSessions: (limit) => listFocusSessions(db, limit),
    listSessionsStartedBetween: (startIso, endIso, limit) =>
      listFocusSessionsStartedBetween(db, startIso, endIso, limit),
    listSessionsForTask: (taskId, limit) => listFocusSessionsForTask(db, taskId, limit),
    getTaskFocusStats: (taskId, nowIso) => getTaskFocusStats(db, taskId, nowIso),
    async createSession(session) {
      await db.withExclusiveTransactionAsync(async (txn) => {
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
