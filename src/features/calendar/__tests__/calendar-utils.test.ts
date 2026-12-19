import { buildMonthGrid, formatMonthYear, getWeekdayLabels, shiftMonth } from '@/lib/calendar';

describe('calendar utilities', () => {
  it('builds a Monday-first month grid with adjacent-month days', () => {
    const weeks = buildMonthGrid(2025, 5, new Date(2025, 5, 15, 12));
    const days = weeks.flat();

    expect(getWeekdayLabels()).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
    expect(weeks).toHaveLength(6);
    expect(days).toHaveLength(42);

    const today = days.find((day) => day.key === '2025-06-15');
    expect(today).toMatchObject({
      dayOfMonth: 15,
      isCurrentMonth: true,
      isToday: true,
    });

    const adjacentMonthDay = days.find((day) => day.key === '2025-05-26');
    expect(adjacentMonthDay?.isCurrentMonth).toBe(false);
    expect(adjacentMonthDay?.isToday).toBe(false);
  });

  it('shifts months across year boundaries', () => {
    expect(formatMonthYear(shiftMonth(new Date(2025, 0, 15), -1))).toBe('December 2024');
    expect(formatMonthYear(shiftMonth(new Date(2025, 11, 15), 1))).toBe('January 2026');
  });
});
