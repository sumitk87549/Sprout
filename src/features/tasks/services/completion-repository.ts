import type { SQLiteBindParams, SQLiteDatabase, SQLiteRunResult } from 'expo-sqlite';

import type { TaskCompletionAttachment, TaskCompletionRecord } from '@/types';

export type StoredTaskCompletion = Omit<TaskCompletionRecord, 'attachments'>;

export interface CompletionDatabase {
  getFirstAsync<T>(source: string, params: SQLiteBindParams): Promise<T | null>;
  getAllAsync<T>(source: string, params: SQLiteBindParams): Promise<T[]>;
  runAsync(source: string, params: SQLiteBindParams): Promise<SQLiteRunResult>;
}

export interface CompletionRepository {
  insertCompletion(completion: StoredTaskCompletion): Promise<void>;
  insertAttachment(attachment: TaskCompletionAttachment): Promise<void>;
  listCompletionsForTask(taskId: string): Promise<StoredTaskCompletion[]>;
  listAttachmentsForCompletion(completionId: string): Promise<TaskCompletionAttachment[]>;
  countCompletionsCompletedBetween(startIso: string, endIso: string): Promise<number>;
}

interface CompletionRow {
  id: string;
  task_id: string;
  task_title_snapshot: string;
  note: string | null;
  completed_at: string;
  created_at: string;
}

interface AttachmentRow {
  id: string;
  completion_id: string;
  local_uri: string;
  original_filename: string | null;
  mime_type: string;
  file_size_bytes: number;
  width: number;
  height: number;
  sort_order: number;
  created_at: string;
}

const COMPLETION_COLUMNS = `
  id,
  task_id,
  task_title_snapshot,
  note,
  completed_at,
  created_at
`;

const ATTACHMENT_COLUMNS = `
  id,
  completion_id,
  local_uri,
  original_filename,
  mime_type,
  file_size_bytes,
  width,
  height,
  sort_order,
  created_at
`;

function mapCompletionRow(row: CompletionRow): StoredTaskCompletion {
  return {
    id: row.id,
    taskId: row.task_id,
    taskTitleSnapshot: row.task_title_snapshot,
    note: row.note,
    completedAt: row.completed_at,
    createdAt: row.created_at,
  };
}

function mapAttachmentRow(row: AttachmentRow): TaskCompletionAttachment {
  return {
    id: row.id,
    completionId: row.completion_id,
    localUri: row.local_uri,
    originalFilename: row.original_filename,
    mimeType: row.mime_type,
    fileSizeBytes: Number(row.file_size_bytes ?? 0),
    width: Number(row.width),
    height: Number(row.height),
    sortOrder: Number(row.sort_order),
    createdAt: row.created_at,
  };
}

async function insertCompletion(db: CompletionDatabase, completion: StoredTaskCompletion) {
  await db.runAsync(
    `INSERT INTO task_completions (
      id,
      task_id,
      task_title_snapshot,
      note,
      completed_at,
      created_at
    ) VALUES (?, ?, ?, ?, ?, ?)`,
    [
      completion.id,
      completion.taskId,
      completion.taskTitleSnapshot,
      completion.note,
      completion.completedAt,
      completion.createdAt,
    ],
  );
}

async function insertAttachment(db: CompletionDatabase, attachment: TaskCompletionAttachment) {
  await db.runAsync(
    `INSERT INTO completion_attachments (
      id,
      completion_id,
      local_uri,
      original_filename,
      mime_type,
      file_size_bytes,
      width,
      height,
      sort_order,
      created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      attachment.id,
      attachment.completionId,
      attachment.localUri,
      attachment.originalFilename,
      attachment.mimeType,
      attachment.fileSizeBytes,
      attachment.width,
      attachment.height,
      attachment.sortOrder,
      attachment.createdAt,
    ],
  );
}

async function listCompletionsForTask(
  db: CompletionDatabase,
  taskId: string,
): Promise<StoredTaskCompletion[]> {
  const rows = await db.getAllAsync<CompletionRow>(
    `SELECT ${COMPLETION_COLUMNS}
     FROM task_completions
     WHERE task_id = ?
     ORDER BY completed_at DESC`,
    [taskId],
  );
  return rows.map(mapCompletionRow);
}

async function listAttachmentsForCompletion(
  db: CompletionDatabase,
  completionId: string,
): Promise<TaskCompletionAttachment[]> {
  const rows = await db.getAllAsync<AttachmentRow>(
    `SELECT ${ATTACHMENT_COLUMNS}
     FROM completion_attachments
     WHERE completion_id = ?
     ORDER BY sort_order ASC`,
    [completionId],
  );
  return rows.map(mapAttachmentRow);
}

async function countCompletionsCompletedBetween(
  db: CompletionDatabase,
  startIso: string,
  endIso: string,
): Promise<number> {
  const row = await db.getFirstAsync<{ count: number }>(
    `SELECT COUNT(*) AS count
     FROM task_completions
     WHERE completed_at >= ? AND completed_at < ?`,
    [startIso, endIso],
  );
  return Number(row?.count ?? 0);
}

export function createSqliteCompletionRepository(db: SQLiteDatabase): CompletionRepository {
  return {
    insertCompletion: (completion) => insertCompletion(db, completion),
    insertAttachment: (attachment) => insertAttachment(db, attachment),
    listCompletionsForTask: (taskId) => listCompletionsForTask(db, taskId),
    listAttachmentsForCompletion: (completionId) =>
      listAttachmentsForCompletion(db, completionId),
    countCompletionsCompletedBetween: (startIso, endIso) =>
      countCompletionsCompletedBetween(db, startIso, endIso),
  };
}
