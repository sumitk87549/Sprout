import { render, screen } from '@testing-library/react-native';

import { TimerScreen } from '@/features/timer/timer-screen';

const disabledControlIds = [
  'timer-start-button',
  'timer-pause-button',
  'timer-resume-button',
  'timer-stop-button',
] as const;

describe('TimerScreen', () => {
  it('renders the static focus timer preview', async () => {
    await render(<TimerScreen />);

    expect(screen.getByTestId('timer-selected-task')).toBeTruthy();
    expect(screen.getByText('Finish Sprout Phase 1 UI')).toBeTruthy();
    expect(screen.getByText('25:00')).toBeTruthy();
    expect(screen.getByText('Focus session · 25 minutes')).toBeTruthy();
    expect(screen.getByText('Remaining time preview')).toBeTruthy();
    expect(
      screen.getByText(
        'Timer controls are visual only in this preview. The timer engine is not implemented yet.',
      ),
    ).toBeTruthy();
  });

  it('keeps all timer controls disabled for the preview', async () => {
    await render(<TimerScreen />);

    for (const testID of disabledControlIds) {
      expect(screen.getByTestId(testID).props.accessibilityState).toMatchObject({
        disabled: true,
      });
    }
  });
});
