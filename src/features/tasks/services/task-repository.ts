import type { SQLiteBindParams } from 'expo-sqlite';

import type { DatabaseExecutor } from '@/lib/database/serialized-database';
import type { TaskRecord, TaskStatus } from '@/types';

export type TaskDatabase = DatabaseExecutor;

export interface ScheduledDateCount {
  dateKey: string;
  count: number;
}

export interface TaskRepository {
  getTaskById(id: string): Promise<TaskRecord | null>;
  listTasks(status?: TaskStatus, limit?: number): Promise<TaskRecord[]>;
  listTasksScheduledOn(dateKey: string, limit?: number): Promise<TaskRecord[]>;
  countTasksScheduledOn(dateKey: string): Promise<number>;
  listScheduledDateCountsBetween(
    startDateKey: string,
    endDateKeyExclusive: string,
  ): Promise<ScheduledDateCount[]>;
  createTask(task: TaskRecord): Promise<void>;
  updateTask(task: TaskRecord): Promise<void>;
  updateTaskStatus(id: string, status: TaskStatus, updatedAt: string): Promise<void>;
}

interface TaskRow {
  id: string;
  title: string;
  description: string | null;
  scheduled_date: string | null;
  status: TaskStatus;
  created_at: string;
  updated_at: string;
}

const TASK_COLUMNS = `
  id,
  title,
  description,
  scheduled_date,
  status,
  created_at,
  updated_at
`;

const TASK_STATUSES: TaskStatus[] = ['open', 'completed', 'archived'];

function mapTaskRow(row: TaskRow): TaskRecord {
  if (!TASK_STATUSES.includes(row.status)) {
    throw new Error(`Unknown task status: ${String(row.status)}`);
  }

  return {
    id: row.id,
    title: row.title,
    description: row.description,
    scheduledDate: row.scheduled_date,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function getTaskById(db: TaskDatabase, id: string): Promise<TaskRecord | null> {
  const row = await db.getFirstAsync<TaskRow>(
    `SELECT ${TASK_COLUMNS}
     FROM tasks
     WHERE id = ?
     LIMIT 1`,
    [id],
  );

  return row ? mapTaskRow(row) : null;
}

async function listTasks(
  db: TaskDatabase,
  status?: TaskStatus,
  limit?: number,
): Promise<TaskRecord[]> {
  const conditions: string[] = [];
  const params: SQLiteBindParams = [];

  if (status) {
    conditions.push('status = ?');
    params.push(status);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const limitClause = limit === undefined ? '' : 'LIMIT ?';
  if (limit !== undefined) {
    params.push(limit);
  }

  const rows = await db.getAllAsync<TaskRow>(
    `SELECT ${TASK_COLUMNS}
     FROM tasks
     ${whereClause}
     ORDER BY created_at DESC
     ${limitClause}`,
    params,
  );

  return rows.map(mapTaskRow);
}

async function listTasksScheduledOn(
  db: TaskDatabase,
  dateKey: string,
  limit?: number,
): Promise<TaskRecord[]> {
  const limitClause = limit === undefined ? '' : 'LIMIT ?';
  const params = limit === undefined ? [dateKey] : [dateKey, limit];
  const rows = await db.getAllAsync<TaskRow>(
    `SELECT ${TASK_COLUMNS}
     FROM tasks
     WHERE scheduled_date = ?
     ORDER BY CASE status WHEN 'open' THEN 0 WHEN 'completed' THEN 1 ELSE 2 END,
              updated_at DESC
     ${limitClause}`,
    params,
  );

  return rows.map(mapTaskRow);
}

async function countTasksScheduledOn(db: TaskDatabase, dateKey: string): Promise<number> {
  const row = await db.getFirstAsync<{ count: number }>(
    `SELECT COUNT(*) AS count
     FROM tasks
     WHERE scheduled_date = ?`,
    [dateKey],
  );
  return Number(row?.count ?? 0);
}

async function listScheduledDateCountsBetween(
  db: TaskDatabase,
  startDateKey: string,
  endDateKeyExclusive: string,
): Promise<ScheduledDateCount[]> {
  const rows = await db.getAllAsync<{ date_key: string; count: number }>(
    `SELECT scheduled_date AS date_key, COUNT(*) AS count
     FROM tasks
     WHERE scheduled_date IS NOT NULL
       AND scheduled_date >= ?
       AND scheduled_date < ?
     GROUP BY scheduled_date
     ORDER BY scheduled_date`,
    [startDateKey, endDateKeyExclusive],
  );

  return rows.map((row) => ({
    dateKey: row.date_key,
    count: Number(row.count),
  }));
}

async function insertTask(db: TaskDatabase, task: TaskRecord): Promise<void> {
  await db.runAsync(
    `INSERT INTO tasks (id, title, description, scheduled_date, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      task.id,
      task.title,
      task.description,
      task.scheduledDate,
      task.status,
      task.createdAt,
      task.updatedAt,
    ],
  );
}

async function updateTask(db: TaskDatabase, task: TaskRecord): Promise<void> {
  await db.runAsync(
    `UPDATE tasks
     SET title = ?,
         description = ?,
         scheduled_date = ?,
         status = ?,
         created_at = ?,
         updated_at = ?
     WHERE id = ?`,
    [
      task.title,
      task.description,
      task.scheduledDate,
      task.status,
      task.createdAt,
      task.updatedAt,
      task.id,
    ],
  );
}

async function updateTaskStatus(
  db: TaskDatabase,
  id: string,
  status: TaskStatus,
  updatedAt: string,
): Promise<void> {
  await db.runAsync(
    `UPDATE tasks
     SET status = ?, updated_at = ?
     WHERE id = ?`,
    [status, updatedAt, id],
  );
}

export function createSqliteTaskRepository(db: DatabaseExecutor): TaskRepository {
  return {
    getTaskById: (id) => getTaskById(db, id),
    listTasks: (status, limit) => listTasks(db, status, limit),
    listTasksScheduledOn: (dateKey, limit) => listTasksScheduledOn(db, dateKey, limit),
    countTasksScheduledOn: (dateKey) => countTasksScheduledOn(db, dateKey),
    listScheduledDateCountsBetween: (startDateKey, endDateKeyExclusive) =>
      listScheduledDateCountsBetween(db, startDateKey, endDateKeyExclusive),
    createTask: (task) => insertTask(db, task),
    updateTask: (task) => updateTask(db, task),
    updateTaskStatus: (id, status, updatedAt) => updateTaskStatus(db, id, status, updatedAt),
  };
}
