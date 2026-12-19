import type { SQLiteBindParams, SQLiteDatabase, SQLiteRunResult } from 'expo-sqlite';

import type { TaskRecord, TaskStatus } from '@/types';

export interface TaskDatabase {
  getFirstAsync<T>(source: string, params: SQLiteBindParams): Promise<T | null>;
  getAllAsync<T>(source: string, params: SQLiteBindParams): Promise<T[]>;
  runAsync(source: string, params: SQLiteBindParams): Promise<SQLiteRunResult>;
}

export interface TaskRepository {
  getTaskById(id: string): Promise<TaskRecord | null>;
  listTasks(status?: TaskStatus, limit?: number): Promise<TaskRecord[]>;
  createTask(task: TaskRecord): Promise<void>;
  updateTask(task: TaskRecord): Promise<void>;
  updateTaskStatus(id: string, status: TaskStatus, updatedAt: string): Promise<void>;
}

interface TaskRow {
  id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  created_at: string;
  updated_at: string;
}

const TASK_COLUMNS = `
  id,
  title,
  description,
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

async function insertTask(db: TaskDatabase, task: TaskRecord): Promise<void> {
  await db.runAsync(
    `INSERT INTO tasks (id, title, description, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [task.id, task.title, task.description, task.status, task.createdAt, task.updatedAt],
  );
}

async function updateTask(db: TaskDatabase, task: TaskRecord): Promise<void> {
  await db.runAsync(
    `UPDATE tasks
     SET title = ?,
         description = ?,
         status = ?,
         created_at = ?,
         updated_at = ?
     WHERE id = ?`,
    [task.title, task.description, task.status, task.createdAt, task.updatedAt, task.id],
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

export function createSqliteTaskRepository(db: SQLiteDatabase): TaskRepository {
  return {
    getTaskById: (id) => getTaskById(db, id),
    listTasks: (status, limit) => listTasks(db, status, limit),
    createTask: (task) => insertTask(db, task),
    updateTask: (task) => updateTask(db, task),
    updateTaskStatus: (id, status, updatedAt) => updateTaskStatus(db, id, status, updatedAt),
  };
}
