import { isDateKey } from '@/lib/date';
import type { TaskStatus } from '@/types';

export const MAX_TASK_TITLE_LENGTH = 120;
export const MAX_TASK_DESCRIPTION_LENGTH = 1000;

export class TaskValidationError extends Error {
  readonly field: 'title' | 'description' | 'scheduledDate';

  constructor(field: 'title' | 'description' | 'scheduledDate', message: string) {
    super(message);
    this.name = 'TaskValidationError';
    this.field = field;
  }
}

export class TaskStateError extends Error {
  readonly status: TaskStatus;

  constructor(message: string, status: TaskStatus) {
    super(message);
    this.name = 'TaskStateError';
    this.status = status;
  }
}

export function normalizeTaskTitle(title: string): string {
  return title.trim().replace(/\s+/g, ' ');
}

export function normalizeTaskDescription(description: string | null | undefined): string | null {
  if (description === null || description === undefined) {
    return null;
  }
  const trimmed = description.trim();
  return trimmed.length === 0 ? null : trimmed;
}

export function normalizeScheduledDate(value: string | null | undefined): string | null {
  if (value === null || value === undefined) {
    return null;
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  if (!isDateKey(trimmed)) {
    throw new TaskValidationError('scheduledDate', 'Schedule date must be a valid calendar date.');
  }
  return trimmed;
}

export function validateTaskInput(input: {
  title: string;
  description?: string | null;
}): { title: string; description: string | null } {
  const title = normalizeTaskTitle(input.title);
  if (!title) {
    throw new TaskValidationError('title', 'Task title is required.');
  }
  if (title.length > MAX_TASK_TITLE_LENGTH) {
    throw new TaskValidationError(
      'title',
      `Task title must be ${MAX_TASK_TITLE_LENGTH} characters or fewer.`,
    );
  }

  const description = normalizeTaskDescription(input.description);
  if (description && description.length > MAX_TASK_DESCRIPTION_LENGTH) {
    throw new TaskValidationError(
      'description',
      `Task description must be ${MAX_TASK_DESCRIPTION_LENGTH} characters or fewer.`,
    );
  }

  return { title, description };
}

export function canEditTask(status: TaskStatus): boolean {
  return status === 'open' || status === 'completed';
}

export function canCompleteTask(status: TaskStatus): boolean {
  return status === 'open';
}

export function canArchiveTask(status: TaskStatus): boolean {
  return status !== 'archived';
}

export function canReopenTask(status: TaskStatus): boolean {
  return status === 'completed' || status === 'archived';
}

export function canStartFocusForTask(status: TaskStatus): boolean {
  return status === 'open';
}

export function taskStatusLabel(status: TaskStatus): string {
  switch (status) {
    case 'open':
      return 'Open';
    case 'completed':
      return 'Completed';
    case 'archived':
      return 'Archived';
  }
}
