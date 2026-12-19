import { fireEvent, render, screen } from '@testing-library/react-native';

import { formatLongDate } from '@/lib/date';

import { CalendarScreen } from '../calendar-screen';

const today = new Date(2025, 5, 15, 12);

describe('CalendarScreen', () => {
  it('renders the current month grid with today selected and mock activity', async () => {
    await render(<CalendarScreen today={today} />);

    expect(screen.getByText('June 2025')).toBeTruthy();
    expect(screen.getByText('Mon')).toBeTruthy();
    expect(screen.getByText('Sun')).toBeTruthy();
    expect(screen.getByText(formatLongDate(today))).toBeTruthy();
    expect(screen.getByText('45 min')).toBeTruthy();
    expect(screen.getByText('Deep work block')).toBeTruthy();
    expect(screen.getByTestId('calendar-day-2025-06-15').props.accessibilityState).toMatchObject({
      selected: true,
    });
  });

  it('navigates between months', async () => {
    await render(<CalendarScreen today={today} />);

    await fireEvent.press(screen.getByTestId('next-month-button'));
    expect(screen.getByText('July 2025')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('previous-month-button'));
    expect(screen.getByText('June 2025')).toBeTruthy();
  });

  it('updates selected-day details and shows an empty state for inactive days', async () => {
    await render(<CalendarScreen today={today} />);

    await fireEvent.press(screen.getByTestId('calendar-day-2025-06-17'));

    expect(screen.getByText(formatLongDate(new Date(2025, 5, 17)))).toBeTruthy();
    expect(screen.getByText('No activity')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('calendar-day-2025-06-20'));

    expect(screen.getByText(formatLongDate(new Date(2025, 5, 20)))).toBeTruthy();
    expect(screen.getByText('75 min')).toBeTruthy();
    expect(screen.getByText('Deep work block')).toBeTruthy();
  });
});
