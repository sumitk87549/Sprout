import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { useRouter } from 'expo-router';

import { TodayScreen } from '@/features/today/today-screen';
import { formatLongDate, getGreeting } from '@/lib/date';

jest.mock('expo-router', () => ({
  useRouter: jest.fn(),
}));

const mockPush = jest.fn();
const mockUseRouter = useRouter as jest.MockedFunction<typeof useRouter>;

describe('TodayScreen', () => {
  beforeEach(() => {
    mockPush.mockClear();
    mockUseRouter.mockReturnValue({
      push: mockPush,
    } as unknown as ReturnType<typeof useRouter>);
  });

  it('renders branding, greeting, date, summary stats, focus card, and tasks', async () => {
    const now = new Date(2025, 5, 15, 9, 30);

    await render(<TodayScreen now={now} />);

    expect(screen.getByText('Sprout')).toBeTruthy();
    expect(screen.getByText('Focus. Complete. Grow.')).toBeTruthy();
    expect(screen.getByText(getGreeting(now))).toBeTruthy();
    expect(screen.getByText(formatLongDate(now))).toBeTruthy();
    expect(screen.getByText('Focused time')).toBeTruthy();
    expect(screen.getByText('Tasks completed')).toBeTruthy();
    expect(screen.getByText('Focus sessions')).toBeTruthy();
    expect(screen.getByText('1h 25m')).toBeTruthy();
    expect(screen.getByText('2')).toBeTruthy();
    expect(screen.getByText('3')).toBeTruthy();
    expect(
      within(screen.getByTestId('today-task-task-1')).getByText('Finish Sprout Phase 1 UI'),
    ).toBeTruthy();
    expect(screen.getByText('Review roadmap and priorities')).toBeTruthy();
    expect(screen.getByTestId('today-task-task-1')).toBeTruthy();
  });

  it('opens the timer preview from the focus card', async () => {
    await render(<TodayScreen now={new Date(2025, 5, 15, 9)} />);

    await fireEvent.press(screen.getByTestId('preview-timer-button'));

    expect(mockPush).toHaveBeenCalledWith('/timer');
  });

  it('opens the timer preview from the tasks section action', async () => {
    await render(<TodayScreen now={new Date(2025, 5, 15, 9)} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Open timer preview' }));

    expect(mockPush).toHaveBeenCalledWith('/timer');
  });
});
