import { randomUUID } from 'expo-crypto';

import { getLocalDayRange } from '@/lib/date';
import type {
  TaskCompletionAttachment,
  TaskCompletionRecord,
  TaskStatus,
} from '@/types';

import { canCompleteTask, TaskStateError } from '../domain/task';
import { TaskNotFoundError } from './task-service';
import type { TaskRepository } from './task-repository';
import type {
  CompletionRepository,
  StoredTaskCompletion,
} from './completion-repository';
import {
  MAX_EVIDENCE_ATTACHMENTS,
  type CompletionEvidenceService,
  type ProcessedEvidencePhoto,
} from './completion-evidence';

export const MAX_COMPLETION_NOTE_LENGTH = 2000;

export interface CompletionTransactionRepositories {
  taskRepository: TaskRepository;
  completionRepository: CompletionRepository;
}

export interface CompletionTransactionDatabase {
  withTransactionAsync<T>(
    task: (repositories: CompletionTransactionRepositories) => Promise<T>,
  ): Promise<T>;
}

export interface SaveTaskCompletionInput {
  taskId: string;
  note?: string | null;
  photos?: ProcessedEvidencePhoto[];
}

export interface TaskCompletionService {
  saveCompletion(input: SaveTaskCompletionInput): Promise<TaskCompletionRecord>;
  listCompletionsForTask(taskId: string): Promise<TaskCompletionRecord[]>;
  countCompletionsForDay(day: Date): Promise<number>;
}

function normalizeNote(note: string | null | undefined): string | null {
  if (note === null || note === undefined) {
    return null;
  }
  const trimmed = note.trim();
  if (!trimmed) {
    return null;
  }
  if (trimmed.length > MAX_COMPLETION_NOTE_LENGTH) {
    throw new Error(
      `Completion notes must be ${MAX_COMPLETION_NOTE_LENGTH} characters or fewer.`,
    );
  }
  return trimmed;
}

function toIsoTimestamp(epochMs: number): string {
  return new Date(epochMs).toISOString();
}

function completionStateError(status: TaskStatus): TaskStateError {
  return new TaskStateError(
    status === 'archived'
      ? 'An archived task must be reopened before it can be completed.'
      : 'This task is already completed. Reopen it before completing it again.',
    status,
  );
}

export function createTaskCompletionService({
  taskRepository,
  completionRepository,
  database,
  evidenceService,
  clock = () => Date.now(),
  createId = randomUUID,
}: {
  taskRepository: TaskRepository;
  completionRepository: CompletionRepository;
  database: CompletionTransactionDatabase;
  evidenceService: CompletionEvidenceService;
  clock?: () => number;
  createId?: () => string;
}): TaskCompletionService {
  return {
    async saveCompletion(input) {
      const task = await taskRepository.getTaskById(input.taskId);
      if (!task) {
        throw new TaskNotFoundError(input.taskId);
      }
      if (!canCompleteTask(task.status)) {
        throw completionStateError(task.status);
      }

      const note = normalizeNote(input.note);
      const photos = input.photos ?? [];
      if (photos.length > MAX_EVIDENCE_ATTACHMENTS) {
        throw new Error(
          `A completion can include at most ${MAX_EVIDENCE_ATTACHMENTS} photos.`,
        );
      }

      const completionId = createId();
      const nowIso = toIsoTimestamp(clock());
      const completion: StoredTaskCompletion = {
        id: completionId,
        taskId: task.id,
        taskTitleSnapshot: task.title,
        note,
        completedAt: nowIso,
        createdAt: nowIso,
      };

      let storedPhotos;
      try {
        storedPhotos = await evidenceService.storePhotos(completionId, photos);
      } catch (cause) {
        await evidenceService.deleteStoredPhotos(completionId);
        throw cause;
      }

      const attachments: TaskCompletionAttachment[] = storedPhotos.map((photo) => ({
        id: createId(),
        completionId,
        localUri: photo.localUri,
        originalFilename: photo.originalFilename,
        mimeType: photo.mimeType,
        fileSizeBytes: photo.fileSizeBytes,
        width: photo.width,
        height: photo.height,
        sortOrder: photo.sortOrder,
        createdAt: nowIso,
      }));

      try {
        // Filesystem and SQLite cannot share one transaction. Files are stored
        // first; if the database write fails, the copied evidence directory is
        // removed, and startup reconciliation covers process death before commit.
        await database.withTransactionAsync(async (transaction) => {
          const currentTask = await transaction.taskRepository.getTaskById(task.id);
          if (!currentTask) {
            throw new TaskNotFoundError(task.id);
          }
          if (!canCompleteTask(currentTask.status)) {
            throw completionStateError(currentTask.status);
          }
          await transaction.completionRepository.insertCompletion(completion);
          for (const attachment of attachments) {
            await transaction.completionRepository.insertAttachment(attachment);
          }
          await transaction.taskRepository.updateTaskStatus(task.id, 'completed', nowIso);
        });
      } catch (cause) {
        await evidenceService.deleteStoredPhotos(completionId);
        throw cause;
      }

      return { ...completion, attachments };
    },

    async listCompletionsForTask(taskId) {
      const completions = await completionRepository.listCompletionsForTask(taskId);
      return Promise.all(
        completions.map(async (completion) => ({
          ...completion,
          attachments: await completionRepository.listAttachmentsForCompletion(completion.id),
        })),
      );
    },

    async countCompletionsForDay(day) {
      const { start, end } = getLocalDayRange(day);
      return completionRepository.countCompletionsCompletedBetween(
        start.toISOString(),
        end.toISOString(),
      );
    },
  };
}
