import { randomUUID } from 'expo-crypto';

import type { TaskRecord, TaskStatus } from '@/types';

import {
  canArchiveTask,
  canCompleteTask,
  canEditTask,
  canReopenTask,
  canStartFocusForTask,
  normalizeScheduledDate,
  TaskStateError,
  validateTaskInput,
} from '../domain/task';
import type { TaskRepository } from './task-repository';

export class TaskNotFoundError extends Error {
  readonly taskId: string;

  constructor(taskId: string) {
    super('The task could not be found.');
    this.name = 'TaskNotFoundError';
    this.taskId = taskId;
  }
}

export interface TaskService {
  listTasks(status?: TaskStatus, limit?: number): Promise<TaskRecord[]>;
  getTask(id: string): Promise<TaskRecord | null>;
  createTask(input: {
    title: string;
    description?: string | null;
    scheduledDate?: string | null;
  }): Promise<TaskRecord>;
  updateTaskDetails(
    id: string,
    input: {
      title: string;
      description?: string | null;
      scheduledDate?: string | null;
    },
  ): Promise<TaskRecord>;
  archiveTask(id: string): Promise<TaskRecord>;
  reopenTask(id: string): Promise<TaskRecord>;
  markTaskCompleted(id: string, completedAt: string): Promise<void>;
  assertTaskCanStartFocus(taskId: string): Promise<void>;
}

function toIsoTimestamp(epochMs: number): string {
  return new Date(epochMs).toISOString();
}

export function createTaskService(
  repository: TaskRepository,
  options: { clock?: () => number; createId?: () => string } = {},
): TaskService {
  const clock = options.clock ?? (() => Date.now());
  const createId = options.createId ?? randomUUID;

  async function requireTask(id: string): Promise<TaskRecord> {
    const task = await repository.getTaskById(id);
    if (!task) {
      throw new TaskNotFoundError(id);
    }
    return task;
  }

  return {
    listTasks: (status, limit) => repository.listTasks(status, limit),
    getTask: (id) => repository.getTaskById(id),

    async createTask(input) {
      const { title, description } = validateTaskInput(input);
      const scheduledDate = normalizeScheduledDate(input.scheduledDate);
      const nowIso = toIsoTimestamp(clock());
      const task: TaskRecord = {
        id: createId(),
        title,
        description,
        scheduledDate,
        status: 'open',
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      await repository.createTask(task);
      return task;
    },

    async updateTaskDetails(id, input) {
      const task = await requireTask(id);
      if (!canEditTask(task.status)) {
        throw new TaskStateError(
          `An archived task cannot be edited. Reopen it first.`,
          task.status,
        );
      }
      const { title, description } = validateTaskInput(input);
      const scheduledDate =
        input.scheduledDate === undefined
          ? task.scheduledDate
          : normalizeScheduledDate(input.scheduledDate);
      const next: TaskRecord = {
        ...task,
        title,
        description,
        scheduledDate,
        updatedAt: toIsoTimestamp(clock()),
      };
      await repository.updateTask(next);
      return next;
    },

    async archiveTask(id) {
      const task = await requireTask(id);
      if (!canArchiveTask(task.status)) {
        return task;
      }
      const next: TaskRecord = {
        ...task,
        status: 'archived',
        updatedAt: toIsoTimestamp(clock()),
      };
      await repository.updateTask(next);
      return next;
    },

    async reopenTask(id) {
      const task = await requireTask(id);
      if (!canReopenTask(task.status)) {
        return task;
      }
      const next: TaskRecord = {
        ...task,
        status: 'open',
        updatedAt: toIsoTimestamp(clock()),
      };
      await repository.updateTask(next);
      return next;
    },

    async markTaskCompleted(id, completedAt) {
      const task = await requireTask(id);
      if (!canCompleteTask(task.status)) {
        throw new TaskStateError(
          task.status === 'archived'
            ? 'An archived task must be reopened before it can be completed.'
            : 'This task is already completed. Reopen it before completing it again.',
          task.status,
        );
      }
      await repository.updateTaskStatus(id, 'completed', completedAt);
    },

    async assertTaskCanStartFocus(taskId) {
      const task = await repository.getTaskById(taskId);
      if (!task) {
        throw new TaskNotFoundError(taskId);
      }
      if (!canStartFocusForTask(task.status)) {
        throw new TaskStateError(
          task.status === 'archived'
            ? 'This task is archived. Reopen it before starting a focus session.'
            : 'This task is completed. Reopen it before starting a new focus session.',
          task.status,
        );
      }
    },
  };
}
