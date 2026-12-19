import { randomUUID } from 'expo-crypto';

import { getLocalDayRange } from '@/lib/date';
import type { TaskCompletionAttachment, TaskCompletionRecord } from '@/types';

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

export interface CompletionTransactionDatabase {
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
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
        throw new TaskStateError(
          task.status === 'archived'
            ? 'An archived task must be reopened before it can be completed.'
            : 'This task is already completed. Reopen it before completing it again.',
          task.status,
        );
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
        // removed so no orphaned proof remains.
        await database.withTransactionAsync(async () => {
          await completionRepository.insertCompletion(completion);
          for (const attachment of attachments) {
            await completionRepository.insertAttachment(attachment);
          }
          await taskRepository.updateTaskStatus(task.id, 'completed', nowIso);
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
