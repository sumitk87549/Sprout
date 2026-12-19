import type { DatabaseExecutor } from '@/lib/database/serialized-database';
import type { TaskCompletionAttachment, TaskCompletionRecord } from '@/types';

export type StoredTaskCompletion = Omit<TaskCompletionRecord, 'attachments'>;

export type CompletionDatabase = DatabaseExecutor;

export interface DailyCompletionCount {
  dateKey: string;
  count: number;
}

export interface CompletionRepository {
  insertCompletion(completion: StoredTaskCompletion): Promise<void>;
  insertAttachment(attachment: TaskCompletionAttachment): Promise<void>;
  listCompletionsForTask(taskId: string): Promise<StoredTaskCompletion[]>;
  listCompletionsCompletedBetween(
    startIso: string,
    endIso: string,
    limit?: number,
  ): Promise<StoredTaskCompletion[]>;
  listAttachmentsForCompletion(completionId: string): Promise<TaskCompletionAttachment[]>;
  listAttachmentsForCompletions(
    completionIds: string[],
  ): Promise<TaskCompletionAttachment[]>;
  listCompletionIds(): Promise<string[]>;
  listAttachments(): Promise<TaskCompletionAttachment[]>;
  listCompletionTimestampsBetween(startIso: string, endIso: string): Promise<string[]>;
  countCompletionsCompletedBetween(startIso: string, endIso: string): Promise<number>;
  countAllCompletions(): Promise<number>;
  listCompletionDayKeys(): Promise<string[]>;
  listDailyCompletionCounts(startIso: string, endIso: string): Promise<DailyCompletionCount[]>;
  listRecentCompletions(limit?: number): Promise<StoredTaskCompletion[]>;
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

async function listCompletionsCompletedBetween(
  db: CompletionDatabase,
  startIso: string,
  endIso: string,
  limit?: number,
): Promise<StoredTaskCompletion[]> {
  const limitClause = limit === undefined ? '' : 'LIMIT ?';
  const params = limit === undefined ? [startIso, endIso] : [startIso, endIso, limit];
  const rows = await db.getAllAsync<CompletionRow>(
    `SELECT ${COMPLETION_COLUMNS}
     FROM task_completions
     WHERE completed_at >= ? AND completed_at < ?
     ORDER BY completed_at DESC
     ${limitClause}`,
    params,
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

async function listAttachmentsForCompletions(
  db: CompletionDatabase,
  completionIds: string[],
): Promise<TaskCompletionAttachment[]> {
  if (completionIds.length === 0) {
    return [];
  }
  const placeholders = completionIds.map(() => '?').join(', ');
  const rows = await db.getAllAsync<AttachmentRow>(
    `SELECT ${ATTACHMENT_COLUMNS}
     FROM completion_attachments
     WHERE completion_id IN (${placeholders})
     ORDER BY completion_id, sort_order ASC`,
    completionIds,
  );
  return rows.map(mapAttachmentRow);
}

async function listCompletionTimestampsBetween(
  db: CompletionDatabase,
  startIso: string,
  endIso: string,
): Promise<string[]> {
  const rows = await db.getAllAsync<{ completed_at: string }>(
    `SELECT completed_at
     FROM task_completions
     WHERE completed_at >= ? AND completed_at < ?`,
    [startIso, endIso],
  );
  return rows.map((row) => row.completed_at);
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

async function countAllCompletions(db: CompletionDatabase): Promise<number> {
  const row = await db.getFirstAsync<{ count: number }>(
    `SELECT COUNT(*) AS count
     FROM task_completions`,
    [],
  );
  return Number(row?.count ?? 0);
}

async function listCompletionDayKeys(db: CompletionDatabase): Promise<string[]> {
  const rows = await db.getAllAsync<{ day_key: string }>(
    `SELECT DISTINCT date(completed_at, 'localtime') AS day_key
     FROM task_completions
     WHERE date(completed_at, 'localtime') IS NOT NULL`,
    [],
  );
  return rows.map((row) => row.day_key);
}

async function listDailyCompletionCounts(
  db: CompletionDatabase,
  startIso: string,
  endIso: string,
): Promise<DailyCompletionCount[]> {
  const rows = await db.getAllAsync<{ date_key: string; count: number }>(
    `SELECT date(completed_at, 'localtime') AS date_key, COUNT(*) AS count
     FROM task_completions
     WHERE completed_at >= ? AND completed_at < ?
       AND date(completed_at, 'localtime') IS NOT NULL
     GROUP BY date(completed_at, 'localtime')`,
    [startIso, endIso],
  );
  return rows.map((row) => ({ dateKey: row.date_key, count: Number(row.count) }));
}

async function listRecentCompletions(
  db: CompletionDatabase,
  limit = 10,
): Promise<StoredTaskCompletion[]> {
  const rows = await db.getAllAsync<CompletionRow>(
    `SELECT ${COMPLETION_COLUMNS}
     FROM task_completions
     ORDER BY completed_at DESC
     LIMIT ?`,
    [limit],
  );
  return rows.map(mapCompletionRow);
}

async function listCompletionIds(db: CompletionDatabase): Promise<string[]> {
  const rows = await db.getAllAsync<{ id: string }>(
    `SELECT id
     FROM task_completions`,
    [],
  );
  return rows.map((row) => row.id);
}

async function listAttachments(db: CompletionDatabase): Promise<TaskCompletionAttachment[]> {
  const rows = await db.getAllAsync<AttachmentRow>(
    `SELECT ${ATTACHMENT_COLUMNS}
     FROM completion_attachments`,
    [],
  );
  return rows.map(mapAttachmentRow);
}

export function createSqliteCompletionRepository(db: DatabaseExecutor): CompletionRepository {
  return {
    insertCompletion: (completion) => insertCompletion(db, completion),
    insertAttachment: (attachment) => insertAttachment(db, attachment),
    listCompletionsForTask: (taskId) => listCompletionsForTask(db, taskId),
    listCompletionsCompletedBetween: (startIso, endIso, limit) =>
      listCompletionsCompletedBetween(db, startIso, endIso, limit),
    listAttachmentsForCompletion: (completionId) =>
      listAttachmentsForCompletion(db, completionId),
    listAttachmentsForCompletions: (completionIds) =>
      listAttachmentsForCompletions(db, completionIds),
    countCompletionsCompletedBetween: (startIso, endIso) =>
      countCompletionsCompletedBetween(db, startIso, endIso),
    listCompletionTimestampsBetween: (startIso, endIso) =>
      listCompletionTimestampsBetween(db, startIso, endIso),
    countAllCompletions: () => countAllCompletions(db),
    listCompletionDayKeys: () => listCompletionDayKeys(db),
    listDailyCompletionCounts: (startIso, endIso) =>
      listDailyCompletionCounts(db, startIso, endIso),
    listRecentCompletions: (limit) => listRecentCompletions(db, limit),
    listCompletionIds: () => listCompletionIds(db),
    listAttachments: () => listAttachments(db),
  };
}
