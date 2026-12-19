import { render, screen } from '@testing-library/react-native';

import { ProfileScreen } from '@/features/profile/profile-screen';

describe('ProfileScreen', () => {
  it('renders profile identity, lifetime stats, weekly chart, and recent activity', async () => {
    await render(<ProfileScreen />);

    expect(screen.getByText('Profile')).toBeTruthy();
    expect(screen.getByText('Your Sprout space')).toBeTruthy();
    expect(screen.getByLabelText('Alex Rivera avatar placeholder')).toBeTruthy();
    expect(screen.getByText('Alex Rivera')).toBeTruthy();
    expect(screen.getByText('@alex.sprout')).toBeTruthy();
    expect(screen.getByText('Member since March 2025')).toBeTruthy();
    expect(screen.getByText('Total focused')).toBeTruthy();
    expect(screen.getByText('Completed')).toBeTruthy();
    expect(screen.getByText('Streak')).toBeTruthy();
    expect(screen.getByText('42h 18m')).toBeTruthy();
    expect(screen.getByText('27')).toBeTruthy();
    expect(screen.getByText('6 days')).toBeTruthy();
    expect(screen.getByText('This week')).toBeTruthy();
    expect(screen.getByLabelText('Weekly productivity chart')).toBeTruthy();
    expect(screen.getByText('Recent activity')).toBeTruthy();
    expect(screen.getByText('Finished onboarding checklist')).toBeTruthy();
    expect(screen.getByText('Yesterday · 35 min focus')).toBeTruthy();
  });
});
