import { Alert } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';

import {
  useFocusSessionController,
  type FocusSessionController,
} from '@/features/timer/hooks/use-focus-session-controller';
import type { FocusSessionService } from '@/features/timer/services/focus-session-service';
import { TimerScreen } from '@/features/timer/timer-screen';
import type { TaskService } from '@/features/tasks/services/task-service';
import type { FocusSessionRecord, TaskRecord } from '@/types';

jest.mock('@/features/timer/hooks/use-focus-session-controller', () => ({
  useFocusSessionController: jest.fn(),
}));

jest.mock('@/lib/database', () => ({
  useOptionalDatabase: jest.fn(() => null),
  useDatabase: jest.fn(),
}));

const mockUseFocusSessionController = useFocusSessionController as jest.MockedFunction<
  typeof useFocusSessionController
>;
const fakeService = {} as FocusSessionService;

function session(overrides: Partial<FocusSessionRecord> = {}): FocusSessionRecord {
  return {
    id: 'session-1',
    taskId: 'task-1',
    taskTitle: 'Write tests',
    startedAt: '2025-01-01T09:00:00.000Z',
    pausedAt: null,
    endedAt: null,
    accumulatedPauseMs: 0,
    elapsedMs: null,
    status: 'running',
    createdAt: '2025-01-01T09:00:00.000Z',
    updatedAt: '2025-01-01T09:00:00.000Z',
    ...overrides,
  };
}

function controller(overrides: Partial<FocusSessionController> = {}): FocusSessionController {
  return {
    state: 'idle',
    session: null,
    elapsedMs: 0,
    loading: false,
    pendingAction: null,
    error: null,
    isActive: false,
    canStart: true,
    start: jest.fn(async () => undefined),
    pause: jest.fn(async () => undefined),
    resume: jest.fn(async () => undefined),
    stop: jest.fn(async () => undefined),
    ...overrides,
  };
}

describe('TimerScreen', () => {
  beforeEach(() => {
    mockUseFocusSessionController.mockReset();
    jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('renders the idle state and starts a session', async () => {
    const controls = controller();
    mockUseFocusSessionController.mockReturnValue(controls);

    await render(
      <TimerScreen service={fakeService} taskId="task-1" taskTitle="Write tests" />,
    );

    expect(screen.getByText('Write tests')).toBeTruthy();
    expect(screen.getByText('00:00:00')).toBeTruthy();
    expect(screen.getByText(/Ready · saved locally/)).toBeTruthy();

    await fireEvent.press(screen.getByTestId('timer-start-button'));
    expect(controls.start).toHaveBeenCalledTimes(1);

    for (const testID of ['timer-pause-button', 'timer-resume-button', 'timer-stop-button']) {
      expect(screen.getByTestId(testID).props.accessibilityState).toMatchObject({
        disabled: true,
      });
    }
  });

  it('renders a running session and wires pause/stop controls', async () => {
    const running = session({ status: 'running' });
    const controls = controller({
      state: 'running',
      session: running,
      elapsedMs: 65_000,
      isActive: true,
      canStart: false,
    });
    mockUseFocusSessionController.mockReturnValue(controls);

    await render(
      <TimerScreen service={fakeService} taskId="task-1" taskTitle="Write tests" />,
    );

    expect(screen.getByText('00:01:05')).toBeTruthy();
    expect(screen.getByText(/Running · saved locally/)).toBeTruthy();

    await fireEvent.press(screen.getByTestId('timer-pause-button'));
    expect(controls.pause).toHaveBeenCalledTimes(1);

    expect(screen.getByTestId('timer-resume-button').props.accessibilityState).toMatchObject({
      disabled: true,
    });

    await fireEvent.press(screen.getByTestId('timer-stop-button'));
    expect(Alert.alert).toHaveBeenCalledWith(
      'Stop focus session?',
      'This saves the session to your local history.',
      expect.any(Array),
    );
  });

  it('renders a paused session and enables resume', async () => {
    const paused = session({
      status: 'paused',
      pausedAt: '2025-01-01T09:05:00.000Z',
    });
    const controls = controller({
      state: 'paused',
      session: paused,
      elapsedMs: 300_000,
      isActive: true,
      canStart: false,
    });
    mockUseFocusSessionController.mockReturnValue(controls);

    await render(
      <TimerScreen service={fakeService} taskId="task-1" taskTitle="Write tests" />,
    );

    expect(screen.getByText('00:05:00')).toBeTruthy();
    expect(screen.getByText(/Paused · saved locally/)).toBeTruthy();

    await fireEvent.press(screen.getByTestId('timer-resume-button'));
    expect(controls.resume).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('timer-pause-button').props.accessibilityState).toMatchObject({
      disabled: true,
    });
  });

  it('renders a saved session confirmation after stop', async () => {
    const stopped = session({
      status: 'stopped',
      endedAt: '2025-01-01T09:10:00.000Z',
      elapsedMs: 600_000,
    });
    const controls = controller({
      state: 'stopped',
      session: stopped,
      elapsedMs: 600_000,
      canStart: true,
    });
    mockUseFocusSessionController.mockReturnValue(controls);

    await render(
      <TimerScreen service={fakeService} taskId="task-1" taskTitle="Write tests" />,
    );

    expect(screen.getByText('00:10:00')).toBeTruthy();
    expect(screen.getByText('Session saved · 00:10:00')).toBeTruthy();
    expect(screen.getByText(/Session saved · saved locally/)).toBeTruthy();
  });

  it('disables start when no task title is selected', async () => {
    const controls = controller({ canStart: false });
    mockUseFocusSessionController.mockReturnValue(controls);

    await render(<TimerScreen service={fakeService} />);

    expect(screen.getByText('No task selected')).toBeTruthy();
    expect(screen.getByTestId('timer-start-button').props.accessibilityState).toMatchObject({
      disabled: true,
    });
  });

  it('blocks starting focus for a completed task and explains why', async () => {
    const completedTask: TaskRecord = {
      id: 'task-1',
      title: 'Write tests',
      description: null,
      scheduledDate: null,
      status: 'completed',
      createdAt: '2025-01-01T09:00:00.000Z',
      updatedAt: '2025-01-01T09:00:00.000Z',
    };
    const taskService = {
      getTask: jest.fn(async () => completedTask),
    } as unknown as TaskService;
    mockUseFocusSessionController.mockReturnValue(controller());

    await render(
      <TimerScreen
        service={fakeService}
        taskId="task-1"
        taskTitle="Write tests"
        taskService={taskService}
      />,
    );

    expect(
      await screen.findByText(/This task is completed\. Reopen it before starting/),
    ).toBeTruthy();
    expect(mockUseFocusSessionController).toHaveBeenCalledWith(
      expect.objectContaining({ canStartTask: false }),
    );
  });
});
