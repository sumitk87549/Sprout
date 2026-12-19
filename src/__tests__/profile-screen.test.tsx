import { fireEvent, render, screen } from '@testing-library/react-native';
import { useRouter } from 'expo-router';

import { ProfileScreen } from '@/features/profile/profile-screen';
import type { ProfileService } from '@/features/profile/services/profile-service';
import type { ProfileData } from '@/features/profile/types';

jest.mock('expo-router', () => ({ useRouter: jest.fn() }));
jest.mock('@/lib/database', () => ({ useOptionalDatabase: jest.fn(() => null) }));

const mockPush = jest.fn();
const today = new Date(2025, 5, 18, 12);

function profileData(): ProfileData {
  return {
    lifetime: { focusedMs: 3_600_000, completionCount: 2, currentStreakDays: 3 },
    week: [
      { key: '2025-06-16', dateKey: '2025-06-16', label: 'Mon', focusedMs: 0, completionCount: 0, isToday: false },
      { key: '2025-06-17', dateKey: '2025-06-17', label: 'Tue', focusedMs: 1_800_000, completionCount: 1, isToday: false },
      { key: '2025-06-18', dateKey: '2025-06-18', label: 'Wed', focusedMs: 3_600_000, completionCount: 0, isToday: true },
      { key: '2025-06-19', dateKey: '2025-06-19', label: 'Thu', focusedMs: 0, completionCount: 0, isToday: false },
      { key: '2025-06-20', dateKey: '2025-06-20', label: 'Fri', focusedMs: 0, completionCount: 0, isToday: false },
      { key: '2025-06-21', dateKey: '2025-06-21', label: 'Sat', focusedMs: 0, completionCount: 0, isToday: false },
      { key: '2025-06-22', dateKey: '2025-06-22', label: 'Sun', focusedMs: 0, completionCount: 0, isToday: false },
    ],
    recentActivity: [
      { id: 'completion:c1', kind: 'completion', title: 'Ship Phase 4B', occurredAt: '2025-06-18T15:00:00.000Z', taskId: 'task-1', noteSnippet: 'Done', attachmentCount: 2 },
      { id: 'focus:s1', kind: 'focus_session', title: 'Ship Phase 4B', occurredAt: '2025-06-18T14:00:00.000Z', taskId: 'task-1', focusedMs: 3_600_000, sessionStatus: 'stopped' },
    ],
  };
}

function service(data = profileData()): ProfileService {
  return {
    getProfileData: jest.fn(async () => data),
    getLifetimeStats: jest.fn(async () => data.lifetime),
    getWeekActivity: jest.fn(async () => data.week),
    getRecentActivity: jest.fn(async () => data.recentActivity),
  };
}

describe('ProfileScreen', () => {
  beforeEach(() => {
    mockPush.mockClear();
    (useRouter as jest.Mock).mockReturnValue({ push: mockPush });
  });

  it('renders local identity and real profile data without fabricated account details', async () => {
    await render(<ProfileScreen profileService={service()} today={today} />);
    expect(screen.getByText('Your Sprout space')).toBeTruthy();
    expect(screen.getByText('Local profile')).toBeTruthy();
    expect(screen.queryByText('Alex Rivera')).toBeNull();
    expect(screen.queryByText('@alex.sprout')).toBeNull();
    expect(screen.getByText('1h')).toBeTruthy();
    expect(screen.getByText('2')).toBeTruthy();
    expect(screen.getByText('3 days')).toBeTruthy();
    expect(screen.getByLabelText('Weekly productivity chart')).toBeTruthy();
    expect(screen.getAllByText('Ship Phase 4B').length).toBeGreaterThan(0);
  });

  it('navigates to task details from recent activity', async () => {
    await render(<ProfileScreen profileService={service()} today={today} />);
    await fireEvent.press(screen.getByTestId('profile-activity-completion:c1'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/task/details', params: { id: 'task-1' } });
  });

  it('shows the empty state when there is no activity', async () => {
    const empty = profileData();
    empty.lifetime = { focusedMs: 0, completionCount: 0, currentStreakDays: 0 };
    empty.week = empty.week.map((day) => ({ ...day, focusedMs: 0, completionCount: 0 }));
    empty.recentActivity = [];
    await render(<ProfileScreen profileService={service(empty)} today={today} />);
    expect(screen.getByText('Your progress starts here. Complete a task or start a focus session to see your activity grow.')).toBeTruthy();
  });
});
