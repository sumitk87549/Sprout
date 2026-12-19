import {
  canArchiveTask,
  canCompleteTask,
  canEditTask,
  canReopenTask,
  canStartFocusForTask,
  MAX_TASK_DESCRIPTION_LENGTH,
  MAX_TASK_TITLE_LENGTH,
  normalizeTaskDescription,
  normalizeTaskTitle,
  TaskValidationError,
  taskStatusLabel,
  validateTaskInput,
} from '../task';

describe('task domain', () => {
  it('normalizes and validates task input', () => {
    expect(validateTaskInput({ title: '  Write\n  tests  ', description: '  Details  ' })).toEqual({
      title: 'Write tests',
      description: 'Details',
    });
    expect(validateTaskInput({ title: 'Title', description: '   ' }).description).toBeNull();
    expect(normalizeTaskTitle('  a   b  ')).toBe('a b');
    expect(normalizeTaskDescription(undefined)).toBeNull();
  });

  it('rejects empty and over-limit titles and descriptions', () => {
    expect(() => validateTaskInput({ title: '   ' })).toThrow(TaskValidationError);
    expect(() => validateTaskInput({ title: 'x'.repeat(MAX_TASK_TITLE_LENGTH + 1) })).toThrow(
      TaskValidationError,
    );
    expect(() =>
      validateTaskInput({ title: 'Ok', description: 'x'.repeat(MAX_TASK_DESCRIPTION_LENGTH + 1) }),
    ).toThrow(TaskValidationError);
  });

  it('encodes status transition rules', () => {
    expect(canEditTask('open')).toBe(true);
    expect(canEditTask('completed')).toBe(true);
    expect(canEditTask('archived')).toBe(false);
    expect(canCompleteTask('open')).toBe(true);
    expect(canCompleteTask('completed')).toBe(false);
    expect(canCompleteTask('archived')).toBe(false);
    expect(canArchiveTask('open')).toBe(true);
    expect(canArchiveTask('completed')).toBe(true);
    expect(canArchiveTask('archived')).toBe(false);
    expect(canReopenTask('completed')).toBe(true);
    expect(canReopenTask('archived')).toBe(true);
    expect(canReopenTask('open')).toBe(false);
    expect(canStartFocusForTask('open')).toBe(true);
    expect(canStartFocusForTask('completed')).toBe(false);
    expect(canStartFocusForTask('archived')).toBe(false);
  });

  it('labels statuses for users', () => {
    expect(taskStatusLabel('open')).toBe('Open');
    expect(taskStatusLabel('completed')).toBe('Completed');
    expect(taskStatusLabel('archived')).toBe('Archived');
  });
});
