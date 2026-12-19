import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { useRouter } from 'expo-router';

import { useTodayFocusData } from '@/features/today/hooks/use-today-focus-data';
import { TodayScreen } from '@/features/today/today-screen';
import { formatLongDate, getGreeting } from '@/lib/date';
import type { FocusSessionDaySummary, FocusSessionRecord } from '@/types';

jest.mock('expo-router', () => ({
  useRouter: jest.fn(),
}));

jest.mock('@/features/today/hooks/use-today-focus-data', () => ({
  useTodayFocusData: jest.fn(),
}));

const mockPush = jest.fn();
const mockUseRouter = useRouter as jest.MockedFunction<typeof useRouter>;
const mockUseTodayFocusData = useTodayFocusData as jest.MockedFunction<
  typeof useTodayFocusData
>;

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
    expect(screen.getByText('Tasks completed')).toBeTruthy();
    expect(screen.getByText('2')).toBeTruthy();
    expect(screen.getByText('Focus sessions')).toBeTruthy();
    expect(screen.getByText('3')).toBeTruthy();
    expect(screen.getByText('Recent focus sessions')).toBeTruthy();
    expect(screen.getByText('Morning focus block')).toBeTruthy();
    expect(screen.getByText('1h 25m · Saved')).toBeTruthy();
    expect(
      within(screen.getByTestId('today-task-task-1')).getByText('Finish Sprout Phase 1 UI'),
    ).toBeTruthy();
    expect(screen.getByText('Review roadmap and priorities')).toBeTruthy();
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
    expect(screen.getByText('0')).toBeTruthy();
  });

  it('opens the timer with the selected task from the focus card', async () => {
    await render(<TodayScreen now={new Date(2025, 5, 15, 9)} />);

    await fireEvent.press(screen.getByTestId('start-focus-button'));

    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/timer',
      params: { taskId: 'task-1', taskTitle: 'Finish Sprout Phase 1 UI' },
    });
  });

  it('opens the timer with the selected task from the tasks section action', async () => {
    await render(<TodayScreen now={new Date(2025, 5, 15, 9)} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Start focus session' }));

    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/timer',
      params: { taskId: 'task-1', taskTitle: 'Finish Sprout Phase 1 UI' },
    });
  });

  it('opens the timer with task params when a task row is pressed', async () => {
    await render(<TodayScreen now={new Date(2025, 5, 15, 9)} />);

    await fireEvent.press(screen.getByTestId('today-task-task-2'));

    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/timer',
      params: { taskId: 'task-2', taskTitle: 'Review roadmap and priorities' },
    });
  });
});
