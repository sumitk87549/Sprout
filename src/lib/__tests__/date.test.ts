import {
  formatElapsedMs,
  formatFocusedDuration,
  getLocalDayRange,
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
});
