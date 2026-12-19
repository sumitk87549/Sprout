import { Alert } from 'react-native';
import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { useRouter } from 'expo-router';

import { formatLongDate, parseDateKey } from '@/lib/date';

import type { FocusSessionService } from '@/features/timer/services/focus-session-service';
import { TaskCompletionScreen } from '@/features/tasks/task-completion-screen';
import { TaskDetailsScreen } from '@/features/tasks/task-details-screen';
import { TaskFormScreen } from '@/features/tasks/task-form-screen';
import { MyTasksScreen } from '@/features/tasks/my-tasks-screen';
import type { CompletionEvidenceService, ProcessedEvidencePhoto } from '@/features/tasks/services/completion-evidence';
import type { TaskCompletionService } from '@/features/tasks/services/completion-service';
import type { TaskService } from '@/features/tasks/services/task-service';
import type { FocusSessionRecord, TaskRecord, TaskStatus } from '@/types';

jest.mock('expo-router', () => ({
  useRouter: jest.fn(),
}));

jest.mock('@/lib/database', () => ({
  useOptionalDatabase: jest.fn(() => null),
  useDatabase: jest.fn(),
}));

const mockPush = jest.fn();
const mockBack = jest.fn();
const mockUseRouter = useRouter as jest.MockedFunction<typeof useRouter>;

function task(overrides: Partial<TaskRecord> = {}): TaskRecord {
  return {
    id: 'task-1',
    title: 'Write Phase 3 tests',
    description: 'Cover tasks and completions',
    scheduledDate: null,
    status: 'open',
    createdAt: '2025-01-01T09:00:00.000Z',
    updatedAt: '2025-01-01T09:00:00.000Z',
    ...overrides,
  };
}

function taskService(overrides: Partial<TaskService> = {}): TaskService {
  return {
    listTasks: jest.fn(async () => []),
    getTask: jest.fn(async () => task()),
    createTask: jest.fn(async (input) => task({ title: input.title })),
    updateTaskDetails: jest.fn(async (_id, input) => task({ title: input.title })),
    archiveTask: jest.fn(async () => task({ status: 'archived' })),
    reopenTask: jest.fn(async () => task({ status: 'open' })),
    markTaskCompleted: jest.fn(async () => undefined),
    assertTaskCanStartFocus: jest.fn(async () => undefined),
    ...overrides,
  };
}

function focusService(overrides: Partial<FocusSessionService> = {}): FocusSessionService {
  return {
    getActiveSession: jest.fn(async () => null),
    startSession: jest.fn(),
    pauseSession: jest.fn(),
    resumeSession: jest.fn(),
    stopSession: jest.fn(),
    getDaySummary: jest.fn(async () => ({ focusedMs: 0, sessionCount: 0, recentSessions: [] })),
    listSessionsForTask: jest.fn(async () => []),
    getTaskFocusStats: jest.fn(async () => ({ focusedMs: 0, sessionCount: 0 })),
    getTaskFocusSummary: jest.fn(async () => ({ focusedMs: 0, sessionCount: 0, sessions: [] })),
    ...overrides,
  };
}

function completionService(overrides: Partial<TaskCompletionService> = {}): TaskCompletionService {
  return {
    saveCompletion: jest.fn(async () => ({
      id: 'completion-1',
      taskId: 'task-1',
      taskTitleSnapshot: 'Write Phase 3 tests',
      note: null,
      completedAt: '2025-01-01T10:00:00.000Z',
      createdAt: '2025-01-01T10:00:00.000Z',
      attachments: [],
    })),
    listCompletionsForTask: jest.fn(async () => []),
    countCompletionsForDay: jest.fn(async () => 0),
    ...overrides,
  };
}

function evidenceService(overrides: Partial<CompletionEvidenceService> = {}): CompletionEvidenceService {
  return {
    capturePhoto: jest.fn(async () => null),
    choosePhoto: jest.fn(async () => null),
    recoverPendingPhoto: jest.fn(async () => null),
    storePhotos: jest.fn(async () => []),
    deleteStoredPhotos: jest.fn(async () => undefined),
    storedPhotoExists: jest.fn(() => true),
    ...overrides,
  };
}

function processedPhoto(): ProcessedEvidencePhoto {
  return {
    uri: 'file:///cache/proof.jpg',
    width: 800,
    height: 600,
    mimeType: 'image/jpeg',
    fileSizeBytes: 100_000,
    originalFilename: 'proof.jpg',
  };
}

describe('task screens', () => {
  beforeEach(() => {
    mockPush.mockClear();
    mockBack.mockClear();
    mockUseRouter.mockReturnValue({
      push: mockPush,
      back: mockBack,
    } as unknown as ReturnType<typeof useRouter>);
    jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('creates a task from the form', async () => {
    const service = taskService();

    await render(<TaskFormScreen mode="create" taskService={service} />);
    await fireEvent.changeText(screen.getByTestId('task-title-input'), '  New task  ');
    await fireEvent.changeText(screen.getByTestId('task-description-input'), 'Details');
    await fireEvent.press(screen.getByTestId('save-task-button'));

    expect(service.createTask).toHaveBeenCalledWith({
      title: '  New task  ',
      description: 'Details',
      scheduledDate: null,
    });
    expect(mockBack).toHaveBeenCalled();
  });

  it('loads and edits an existing task', async () => {
    const service = taskService();

    await render(<TaskFormScreen mode="edit" taskId="task-1" taskService={service} />);

    expect(await screen.findByDisplayValue('Write Phase 3 tests')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('task-title-input'), 'Renamed task');
    await fireEvent.press(screen.getByTestId('save-task-button'));

    expect(service.updateTaskDetails).toHaveBeenCalledWith('task-1', {
      title: 'Renamed task',
      description: 'Cover tasks and completions',
      scheduledDate: null,
    });
    expect(mockBack).toHaveBeenCalled();
  });

  it('prefills a scheduled date from the calendar route and clears it before saving', async () => {
    const service = taskService();
    const scheduledDate = '2025-06-17';

    await render(
      <TaskFormScreen
        initialScheduledDate={scheduledDate}
        mode="create"
        taskService={service}
      />,
    );

    expect(screen.getByText(formatLongDate(parseDateKey(scheduledDate)!))).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('task-title-input'), 'Calendar task');
    await fireEvent.press(screen.getByTestId('clear-schedule-date-button'));
    expect(screen.getByText('Not scheduled')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('save-task-button'));

    expect(service.createTask).toHaveBeenCalledWith({
      title: 'Calendar task',
      description: '',
      scheduledDate: null,
    });
  });

  it('preserves an existing scheduled date when editing task details', async () => {
    const service = taskService({
      getTask: jest.fn(async () => task({ scheduledDate: '2025-06-18' })),
    });

    await render(<TaskFormScreen mode="edit" taskId="task-1" taskService={service} />);

    expect(await screen.findByText(formatLongDate(parseDateKey('2025-06-18')!))).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('task-title-input'), 'Renamed planned task');
    await fireEvent.press(screen.getByTestId('save-task-button'));

    expect(service.updateTaskDetails).toHaveBeenCalledWith('task-1', {
      title: 'Renamed planned task',
      description: 'Cover tasks and completions',
      scheduledDate: '2025-06-18',
    });
  });

  it('renders task details and reopens a completed task', async () => {
    const service = taskService({
      getTask: jest.fn(async () => task({ status: 'completed' })),
      reopenTask: jest.fn(async () => task({ status: 'open' })),
    });

    await render(
      <TaskDetailsScreen
        taskId="task-1"
        taskService={service}
        focusService={focusService()}
        completionService={completionService()}
      />,
    );

    expect(await screen.findByText('Write Phase 3 tests')).toBeTruthy();
    expect(screen.getByText('Completed')).toBeTruthy();
    expect(screen.getByText(/Reopen it before starting a new focus session/)).toBeTruthy();

    await fireEvent.press(screen.getByTestId('task-reopen'));
    expect(service.reopenTask).toHaveBeenCalledWith('task-1');
  });

  it('shows aggregate focus totals separately from bounded recent sessions', async () => {
    const recentSession: FocusSessionRecord = {
      id: 'recent-1',
      taskId: 'task-1',
      taskTitle: 'Write Phase 3 tests',
      startedAt: '2025-01-01T09:00:00.000Z',
      pausedAt: null,
      endedAt: '2025-01-01T09:30:00.000Z',
      accumulatedPauseMs: 0,
      elapsedMs: 1_800_000,
      status: 'stopped',
      createdAt: '2025-01-01T09:00:00.000Z',
      updatedAt: '2025-01-01T09:30:00.000Z',
    };
    const focus = focusService({
      getTaskFocusSummary: jest.fn(async () => ({
        focusedMs: 6_300_000,
        sessionCount: 105,
        sessions: [recentSession],
      })),
    });

    await render(
      <TaskDetailsScreen
        taskId="task-1"
        taskService={taskService()}
        focusService={focus}
        completionService={completionService()}
      />,
    );

    expect(await screen.findByText('105')).toBeTruthy();
    expect(screen.getByText('1h 45m')).toBeTruthy();
    expect(screen.getByText('30m · Saved')).toBeTruthy();
    expect(focus.getTaskFocusSummary).toHaveBeenCalledWith('task-1');
  });

  it('saves a completion with a note and photo through the completion service', async () => {
    const completions = completionService();
    const evidence = evidenceService({
      capturePhoto: jest.fn(async () => processedPhoto()),
    });
    const focus = focusService();

    await render(
      <TaskCompletionScreen
        taskId="task-1"
        taskService={taskService()}
        completionService={completions}
        evidenceService={evidence}
        focusService={focus}
      />,
    );

    expect(await screen.findByText('Write Phase 3 tests')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('completion-note-input'), 'Finished it');
    await fireEvent.press(screen.getByTestId('take-photo-button'));
    await fireEvent.press(screen.getByTestId('save-completion-button'));

    expect(completions.saveCompletion).toHaveBeenCalledWith({
      taskId: 'task-1',
      note: 'Finished it',
      photos: [processedPhoto()],
    });
    expect(focus.getActiveSession).toHaveBeenCalled();
    expect(Alert.alert).toHaveBeenCalledWith(
      'Completion saved',
      expect.any(String),
      expect.any(Array),
    );
  });

  it('recovers a pending Android photo once for the completion flow', async () => {
    const completions = completionService();
    const recoverPendingPhoto = jest.fn(
      async (): Promise<ProcessedEvidencePhoto | null> => processedPhoto(),
    );
    const evidence = evidenceService({ recoverPendingPhoto });

    await render(
      <TaskCompletionScreen
        taskId="task-1"
        taskService={taskService()}
        completionService={completions}
        evidenceService={evidence}
        focusService={focusService()}
      />,
    );

    expect(await screen.findByTestId('remove-photo-0')).toBeTruthy();
    expect(await screen.findByText('Write Phase 3 tests')).toBeTruthy();
    expect(recoverPendingPhoto).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('remove-photo-1')).toBeNull();
  });

  it('lists archived tasks with history metadata and restores one', async () => {
    const archived = task({
      id: 'archived-1',
      title: 'Old launch plan',
      description: 'Keep the historical record',
      status: 'archived',
      createdAt: '2024-12-01T09:00:00.000Z',
      updatedAt: '2025-01-02T09:00:00.000Z',
    });
    const service = taskService({
      listTasks: jest.fn(async (status?: TaskStatus) =>
        status === 'archived' ? [archived] : [],
      ),
      reopenTask: jest.fn(async () => task({ id: archived.id, status: 'open' })),
    });
    const focus = focusService({
      getTaskFocusStats: jest.fn(async (taskId: string) =>
        taskId === archived.id
          ? { focusedMs: 3_600_000, sessionCount: 120 }
          : { focusedMs: 0, sessionCount: 0 },
      ),
    });

    await render(<MyTasksScreen taskService={service} focusService={focus} />);
    await fireEvent.press(screen.getByTestId('my-tasks-filter-archived'));

    const row = await screen.findByTestId('my-tasks-task-archived-1');
    expect(within(row).getByText('Old launch plan')).toBeTruthy();
    expect(within(row).getByText('Keep the historical record')).toBeTruthy();
    expect(within(row).getByText('Archived')).toBeTruthy();
    expect(within(row).getByText(/Created /)).toBeTruthy();
    expect(within(row).getByText('1h focused · 120 sessions')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('my-tasks-restore-archived-1'));
    expect(service.reopenTask).toHaveBeenCalledWith('archived-1');
  });

  it('lists completed tasks, reopens one, and opens details', async () => {
    const completed = task({
      id: 'completed-1',
      title: 'Finished migration',
      status: 'completed',
      createdAt: '2025-01-01T09:00:00.000Z',
      updatedAt: '2025-01-02T09:00:00.000Z',
    });
    const service = taskService({
      listTasks: jest.fn(async (status?: TaskStatus) =>
        status === 'completed' ? [completed] : [],
      ),
      reopenTask: jest.fn(async () => task({ id: completed.id, status: 'open' })),
    });

    await render(<MyTasksScreen taskService={service} focusService={focusService()} />);
    await fireEvent.press(screen.getByTestId('my-tasks-filter-completed'));

    const row = await screen.findByTestId('my-tasks-task-completed-1');
    expect(within(row).getByText('Finished migration')).toBeTruthy();
    expect(within(row).getByText('Completed')).toBeTruthy();

    await fireEvent.press(row);
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/task/details',
      params: { id: 'completed-1' },
    });

    await fireEvent.press(screen.getByTestId('my-tasks-reopen-completed-1'));
    expect(service.reopenTask).toHaveBeenCalledWith('completed-1');
  });

  it('keeps a restored archived task available after remounting My Tasks', async () => {
    const archived = task({
      id: 'archived-1',
      title: 'Restore me later',
      status: 'archived',
      createdAt: '2024-12-01T09:00:00.000Z',
      updatedAt: '2025-01-02T09:00:00.000Z',
    });
    const records = new Map<string, TaskRecord>([[archived.id, archived]]);
    const service = taskService({
      listTasks: jest.fn(async (status?: TaskStatus) =>
        [...records.values()].filter((record) => !status || record.status === status),
      ),
      getTask: jest.fn(async (id: string) => records.get(id) ?? null),
      reopenTask: jest.fn(async (id: string) => {
        const current = records.get(id);
        if (!current) {
          throw new Error('Task not found');
        }
        const next = {
          ...current,
          status: 'open' as const,
          updatedAt: '2025-01-03T09:00:00.000Z',
        };
        records.set(id, next);
        return next;
      }),
    });
    const focus = focusService();

    const first = await render(<MyTasksScreen taskService={service} focusService={focus} />);
    await fireEvent.press(screen.getByTestId('my-tasks-filter-archived'));
    await fireEvent.press(await screen.findByTestId('my-tasks-restore-archived-1'));
    expect(service.reopenTask).toHaveBeenCalledWith('archived-1');
    first.unmount();

    await render(<MyTasksScreen taskService={service} focusService={focus} />);
    await fireEvent.press(screen.getByTestId('my-tasks-filter-open'));

    expect(await screen.findByText('Restore me later')).toBeTruthy();
    expect(screen.queryByTestId('my-tasks-restore-archived-1')).toBeNull();
    expect(records.get('archived-1')).toMatchObject({
      id: 'archived-1',
      status: 'open',
      updatedAt: '2025-01-03T09:00:00.000Z',
    });
  });
});
