import {
  formatElapsedMs,
  formatFocusedDuration,
  formatTime,
  getLocalDayRange,
  getLocalMonthRange,
  isDateKey,
  parseDateKey,
  toDateKey,
} from '../date';

describe('date helpers', () => {
  it('formats elapsed milliseconds as HH:MM:SS', () => {
    expect(formatElapsedMs(0)).toBe('00:00:00');
    expect(formatElapsedMs(65_000)).toBe('00:01:05');
    expect(formatElapsedMs(3_725_000)).toBe('01:02:05');
    expect(formatElapsedMs(-1)).toBe('00:00:00');
  });

  it('formats focused duration for summaries', () => {
    expect(formatFocusedDuration(0)).toBe('0m');
    expect(formatFocusedDuration(30_000)).toBe('0m');
    expect(formatFocusedDuration(65_000)).toBe('1m');
    expect(formatFocusedDuration(5_100_000)).toBe('1h 25m');
    expect(formatFocusedDuration(3_600_000)).toBe('1h');
  });

  it('returns local day boundaries', () => {
    const day = new Date(2025, 5, 15, 13, 45);
    const range = getLocalDayRange(day);

    expect(toDateKey(range.start)).toBe('2025-06-15');
    expect(range.start.getHours()).toBe(0);
    expect(range.start.getMinutes()).toBe(0);
    expect(toDateKey(range.end)).toBe('2025-06-16');
    expect(range.end.getHours()).toBe(0);
  });

  it('parses date keys as local calendar dates without UTC slicing', () => {
    const parsed = parseDateKey('2024-02-29');

    expect(parsed).not.toBeNull();
    expect(toDateKey(parsed as Date)).toBe('2024-02-29');
    expect((parsed as Date).getHours()).toBe(0);
    expect(isDateKey('2025-02-29')).toBe(false);
    expect(isDateKey('2025-6-15')).toBe(false);
    expect(isDateKey('not-a-date')).toBe(false);
  });

  it('returns exclusive local month boundaries across year transitions', () => {
    const december = getLocalMonthRange(2025, 11);
    expect(toDateKey(december.start)).toBe('2025-12-01');
    expect(toDateKey(december.endExclusive)).toBe('2026-01-01');

    const leapFebruary = getLocalMonthRange(2024, 1);
    expect(toDateKey(leapFebruary.start)).toBe('2024-02-01');
    expect(toDateKey(leapFebruary.endExclusive)).toBe('2024-03-01');
  });

  it('formats local times for session rows', () => {
    expect(formatTime(new Date(2025, 5, 15, 9, 5))).toBe('09:05');
    expect(formatTime(new Date(2025, 5, 15, 23, 59))).toBe('23:59');
  });
});
