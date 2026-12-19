import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { useRouter } from 'expo-router';

import { useTodayFocusData } from '@/features/today/hooks/use-today-focus-data';
import { useTodayTasks } from '@/features/tasks/hooks/use-today-tasks';
import { TodayScreen } from '@/features/today/today-screen';
import { formatLongDate, getGreeting } from '@/lib/date';
import type { FocusSessionDaySummary, FocusSessionRecord, TaskRecord } from '@/types';

jest.mock('expo-router', () => ({
  useRouter: jest.fn(),
}));

jest.mock('@/features/today/hooks/use-today-focus-data', () => ({
  useTodayFocusData: jest.fn(),
}));

jest.mock('@/features/tasks/hooks/use-today-tasks', () => ({
  useTodayTasks: jest.fn(),
}));

const mockPush = jest.fn();
const mockUseRouter = useRouter as jest.MockedFunction<typeof useRouter>;
const mockUseTodayFocusData = useTodayFocusData as jest.MockedFunction<
  typeof useTodayFocusData
>;
const mockUseTodayTasks = useTodayTasks as jest.MockedFunction<typeof useTodayTasks>;

function focusSession(overrides: Partial<FocusSessionRecord> = {}): FocusSessionRecord {
  return {
    id: 'session-1',
    taskId: 'task-1',
    taskTitle: 'Morning focus block',
    startedAt: '2025-06-15T08:00:00.000Z',
    pausedAt: null,
    endedAt: '2025-06-15T09:25:00.000Z',
    accumulatedPauseMs: 0,
    elapsedMs: 5_100_000,
    status: 'stopped',
    createdAt: '2025-06-15T08:00:00.000Z',
    updatedAt: '2025-06-15T09:25:00.000Z',
    ...overrides,
  };
}

function focusSummary(overrides: Partial<FocusSessionDaySummary> = {}): FocusSessionDaySummary {
  return {
    focusedMs: 5_100_000,
    sessionCount: 3,
    recentSessions: [focusSession()],
    ...overrides,
  };
}

function task(overrides: Partial<TaskRecord> = {}): TaskRecord {
  return {
    id: 'task-1',
    title: 'Finish Sprout Phase 3',
    description: 'Persistent tasks and photo proof',
    scheduledDate: null,
    status: 'open',
    createdAt: '2025-06-15T08:00:00.000Z',
    updatedAt: '2025-06-15T08:00:00.000Z',
    ...overrides,
  };
}

function todayTasks(overrides: Partial<ReturnType<typeof useTodayTasks>> = {}) {
  return {
    openTasks: [
      task(),
      task({
        id: 'task-2',
        title: 'Review roadmap and priorities',
        description: 'Keep the next phase scoped',
      }),
    ],
    completedTasks: [
      task({
        id: 'task-3',
        title: 'Archive old planning notes',
        description: null,
        status: 'completed',
      }),
    ],
    completedTodayCount: 2,
    loading: false,
    error: null,
    ...overrides,
  };
}

describe('TodayScreen', () => {
  beforeEach(() => {
    mockPush.mockClear();
    mockUseRouter.mockReturnValue({
      push: mockPush,
    } as unknown as ReturnType<typeof useRouter>);
    mockUseTodayFocusData.mockReturnValue({
      summary: focusSummary(),
      loading: false,
      error: null,
    });
    mockUseTodayTasks.mockReturnValue(todayTasks());
  });

  it('renders branding, greeting, real focus summary, recent sessions, and tasks', async () => {
    const now = new Date(2025, 5, 15, 9, 30);

    await render(<TodayScreen now={now} />);

    expect(screen.getByText('Sprout')).toBeTruthy();
    expect(screen.getByText('Focus. Complete. Grow.')).toBeTruthy();
    expect(screen.getByText(getGreeting(now))).toBeTruthy();
    expect(screen.getByText(formatLongDate(now))).toBeTruthy();
    expect(screen.getByText('Focused time')).toBeTruthy();
    expect(screen.getByText('1h 25m')).toBeTruthy();
    expect(screen.getByText('Completions today')).toBeTruthy();
    expect(screen.getByText('2')).toBeTruthy();
    expect(screen.getByText('Focus sessions')).toBeTruthy();
    expect(screen.getByText('3')).toBeTruthy();
    expect(screen.getByText('Recent focus sessions')).toBeTruthy();
    expect(screen.getByText('Morning focus block')).toBeTruthy();
    expect(screen.getByText('1h 25m · Saved')).toBeTruthy();
    expect(screen.getByText('Active tasks')).toBeTruthy();
    expect(screen.getAllByText('Completed').length).toBeGreaterThan(0);
    expect(
      within(screen.getByTestId('today-task-task-1')).getByText('Finish Sprout Phase 3'),
    ).toBeTruthy();
    expect(screen.getByText('Review roadmap and priorities')).toBeTruthy();
    expect(screen.getByText('Archive old planning notes')).toBeTruthy();
  });

  it('shows an empty state when there are no saved focus sessions', async () => {
    mockUseTodayFocusData.mockReturnValue({
      summary: focusSummary({ focusedMs: 0, sessionCount: 0, recentSessions: [] }),
      loading: false,
      error: null,
    });

    await render(<TodayScreen now={new Date(2025, 5, 15, 9)} />);

    expect(screen.getByText('No focus sessions yet')).toBeTruthy();
    expect(screen.getByText('0m')).toBeTruthy();
    expect(screen.getAllByText('0').length).toBeGreaterThan(0);
  });

  it('opens the new-task form from the empty focus action', async () => {
    mockUseTodayTasks.mockReturnValue(todayTasks({ openTasks: [], completedTasks: [] }));

    await render(<TodayScreen now={new Date(2025, 5, 15, 9)} />);

    expect(screen.getByText('No active tasks')).toBeTruthy();
    expect(
      screen.getByText("You've cleared your current tasks. Create a new task whenever you're ready."),
    ).toBeTruthy();
    expect(screen.getByText('Add task')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('start-focus-button'));

    expect(mockPush).toHaveBeenCalledWith('/task/new');
  });

  it('opens the timer with the selected task from the focus card', async () => {
    await render(<TodayScreen now={new Date(2025, 5, 15, 9)} />);

    await fireEvent.press(screen.getByTestId('start-focus-button'));

    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/timer',
      params: { taskId: 'task-1', taskTitle: 'Finish Sprout Phase 3' },
    });
  });

  it('opens the timer from an open task row action', async () => {
    await render(<TodayScreen now={new Date(2025, 5, 15, 9)} />);

    await fireEvent.press(screen.getByTestId('today-task-focus-task-2'));

    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/timer',
      params: { taskId: 'task-2', taskTitle: 'Review roadmap and priorities' },
    });
  });

  it('opens task details when an open task row is pressed', async () => {
    await render(<TodayScreen now={new Date(2025, 5, 15, 9)} />);

    await fireEvent.press(screen.getByTestId('today-task-task-2'));

    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/task/details',
      params: { id: 'task-2' },
    });
  });

  it('opens My Tasks from the Today dashboard', async () => {
    await render(<TodayScreen now={new Date(2025, 5, 15, 9)} />);

    await fireEvent.press(screen.getByTestId('open-my-tasks'));

    expect(mockPush).toHaveBeenCalledWith('/tasks');
  });
});
