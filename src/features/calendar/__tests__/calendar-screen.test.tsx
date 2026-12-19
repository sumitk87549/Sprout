import { fireEvent, render, screen } from '@testing-library/react-native';
import { useRouter } from 'expo-router';

import { formatLongDate } from '@/lib/date';
import type { TaskCompletionRecord, TaskRecord } from '@/types';

import { CalendarScreen } from '../calendar-screen';
import type { CalendarDayActivity, CalendarService } from '../services/calendar-service';

jest.mock('expo-router', () => ({
  useRouter: jest.fn(),
}));

jest.mock('@/lib/database', () => ({
  useOptionalDatabase: jest.fn(() => null),
}));

const mockPush = jest.fn();
const mockUseRouter = useRouter as jest.MockedFunction<typeof useRouter>;
const today = new Date(2025, 5, 15, 12);

function plannedTask(overrides: Partial<TaskRecord> = {}): TaskRecord {
  return {
    id: 'task-1',
    title: 'Draft launch notes',
    description: 'Write the first draft',
    scheduledDate: '2025-06-15',
    status: 'open',
    createdAt: '2025-06-01T09:00:00.000Z',
    updatedAt: '2025-06-01T09:00:00.000Z',
    ...overrides,
  };
}

function completion(overrides: Partial<TaskCompletionRecord> = {}): TaskCompletionRecord {
  return {
    id: 'completion-1',
    taskId: 'task-1',
    taskTitleSnapshot: 'Draft launch notes',
    note: 'Finished the draft',
    completedAt: '2025-06-15T15:30:00.000Z',
    createdAt: '2025-06-15T15:30:00.000Z',
    attachments: [
      {
        id: 'attachment-1',
        completionId: 'completion-1',
        localUri: 'file:///documents/Sprout/completion-evidence/completion-1/0.jpg',
        originalFilename: 'proof.jpg',
        mimeType: 'image/jpeg',
        fileSizeBytes: 100_000,
        width: 800,
        height: 600,
        sortOrder: 0,
        createdAt: '2025-06-15T15:30:00.000Z',
      },
    ],
    ...overrides,
  };
}

function dayActivity(dateKey: string): CalendarDayActivity {
  if (dateKey === '2025-06-15') {
    return {
      dateKey,
      summary: {
        plannedTaskCount: 1,
        focusedMs: 5_100_000,
        focusSessionCount: 1,
        completionCount: 1,
      },
      plannedTasks: [plannedTask()],
      focusSessions: [
        {
          id: 'session-1',
          taskId: 'task-1',
          taskTitle: 'Draft launch notes',
          startedAt: '2025-06-15T14:00:00.000Z',
          pausedAt: null,
          endedAt: '2025-06-15T15:25:00.000Z',
          accumulatedPauseMs: 0,
          elapsedMs: 5_100_000,
          status: 'stopped',
          createdAt: '2025-06-15T14:00:00.000Z',
          updatedAt: '2025-06-15T15:25:00.000Z',
        },
      ],
      completions: [completion()],
      hasMore: { plannedTasks: false, focusSessions: false, completions: false },
    };
  }

  return {
    dateKey,
    summary: { plannedTaskCount: 0, focusedMs: 0, focusSessionCount: 0, completionCount: 0 },
    plannedTasks: [],
    focusSessions: [],
    completions: [],
    hasMore: { plannedTasks: false, focusSessions: false, completions: false },
  };
}

function calendarService(overrides: Partial<CalendarService> = {}): CalendarService {
  return {
    getMonthActivity: jest.fn(async () => ({
      days: {
        '2025-06-15': { plannedTasks: 1, focusSessions: 1, completions: 1 },
        '2025-06-20': { plannedTasks: 0, focusSessions: 1, completions: 0 },
      },
    })),
    getDayActivity: jest.fn(async (day: Date) => dayActivity(dayKey(day))),
    ...overrides,
  };
}

function dayKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

describe('CalendarScreen', () => {
  beforeEach(() => {
    mockPush.mockClear();
    mockUseRouter.mockReturnValue({
      push: mockPush,
    } as unknown as ReturnType<typeof useRouter>);
  });

  it('renders real month markers, legend, and selected-day activity sections', async () => {
    await render(<CalendarScreen calendarService={calendarService()} today={today} />);

    expect(screen.getByText('June 2025')).toBeTruthy();
    expect(screen.getByText('Planned task')).toBeTruthy();
    expect(screen.getByText('Focus session')).toBeTruthy();
    expect(screen.getByText('Completion')).toBeTruthy();
    expect(screen.getByTestId('calendar-day-2025-06-15').props.accessibilityLabel).toContain(
      '1 planned task, 1 focus session, 1 completion',
    );
    expect(screen.getByTestId('calendar-day-2025-06-20').props.accessibilityLabel).toContain(
      '1 focus session',
    );

    expect((await screen.findAllByText('Draft launch notes')).length).toBeGreaterThan(0);
    expect(screen.getByText('Finished the draft')).toBeTruthy();
    expect(screen.getByTestId('calendar-attachment-attachment-1')).toBeTruthy();
    expect(screen.getAllByText('Planned tasks').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Focus sessions').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Task completions').length).toBeGreaterThan(0);
  });

  it('navigates months and updates the selected day', async () => {
    const service = calendarService();
    await render(<CalendarScreen calendarService={service} today={today} />);

    await fireEvent.press(screen.getByTestId('next-month-button'));
    expect(screen.getByText('July 2025')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('previous-month-button'));
    expect(screen.getByText('June 2025')).toBeTruthy();
    expect(service.getMonthActivity).toHaveBeenCalled();
  });

  it('shows empty selected-day sections and routes Add task with the selected date', async () => {
    await render(<CalendarScreen calendarService={calendarService()} today={today} />);

    await fireEvent.press(screen.getByTestId('calendar-day-2025-06-17'));

    expect(await screen.findByText(formatLongDate(new Date(2025, 5, 17)))).toBeTruthy();
    expect(screen.getByText('No tasks are scheduled for this day.')).toBeTruthy();
    expect(screen.getByText('No focus sessions started on this day.')).toBeTruthy();
    expect(screen.getByText('No task completions were recorded on this day.')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('calendar-day-2025-06-17'));
    await fireEvent.press(screen.getByLabelText('Add task for selected day'));

    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/task/new',
      params: { scheduledDate: '2025-06-17' },
    });
  });

  it('opens task details from planned tasks and completions', async () => {
    await render(<CalendarScreen calendarService={calendarService()} today={today} />);

    await fireEvent.press(await screen.findByTestId('calendar-planned-task-task-1'));
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/task/details',
      params: { id: 'task-1' },
    });

    await fireEvent.press(screen.getByTestId('calendar-completion-completion-1'));
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/task/details',
      params: { id: 'task-1' },
    });
  });

  it('shows a database error state when the calendar service is unavailable', async () => {
    await render(<CalendarScreen calendarService={null} today={today} />);

    expect(await screen.findAllByText('The local database is unavailable.')).not.toHaveLength(0);
  });
});
