import { Alert } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { useRouter } from 'expo-router';

import type { FocusSessionService } from '@/features/timer/services/focus-session-service';
import { TaskCompletionScreen } from '@/features/tasks/task-completion-screen';
import { TaskDetailsScreen } from '@/features/tasks/task-details-screen';
import { TaskFormScreen } from '@/features/tasks/task-form-screen';
import type { CompletionEvidenceService, ProcessedEvidencePhoto } from '@/features/tasks/services/completion-evidence';
import type { TaskCompletionService } from '@/features/tasks/services/completion-service';
import type { TaskService } from '@/features/tasks/services/task-service';
import type { TaskRecord } from '@/types';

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

    expect(service.createTask).toHaveBeenCalledWith({ title: '  New task  ', description: 'Details' });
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
    });
    expect(mockBack).toHaveBeenCalled();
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
});
