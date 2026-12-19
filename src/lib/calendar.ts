import { isSameDay, monthNames, toDateKey } from '@/lib/date';

export interface CalendarDay {
  key: string;
  date: Date;
  dayOfMonth: number;
  isCurrentMonth: boolean;
  isToday: boolean;
}

const weekdayLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

export function getWeekdayLabels(): readonly string[] {
  return weekdayLabels;
}

export function shiftMonth(date: Date, delta: number): Date {
  return new Date(date.getFullYear(), date.getMonth() + delta, 1);
}

export function formatMonthYear(date: Date): string {
  return `${monthNames[date.getMonth()]} ${date.getFullYear()}`;
}

export function buildMonthGrid(
  year: number,
  monthIndex: number,
  today: Date = new Date(),
): CalendarDay[][] {
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const firstWeekday = new Date(year, monthIndex, 1).getDay();
  const leadingDays = (firstWeekday + 6) % 7;
  const totalCells = Math.ceil((leadingDays + daysInMonth) / 7) * 7;
  const start = new Date(year, monthIndex, 1 - leadingDays);
  const days: CalendarDay[] = [];

  for (let index = 0; index < totalCells; index += 1) {
    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + index);
    days.push({
      key: toDateKey(date),
      date,
      dayOfMonth: date.getDate(),
      isCurrentMonth: date.getFullYear() === year && date.getMonth() === monthIndex,
      isToday: isSameDay(date, today),
    });
  }

  return Array.from({ length: days.length / 7 }, (_, weekIndex) =>
    days.slice(weekIndex * 7, weekIndex * 7 + 7),
  );
}

export function getMonthGridRange(
  year: number,
  monthIndex: number,
): { start: Date; endExclusive: Date } {
  const weeks = buildMonthGrid(year, monthIndex, new Date(0));
  const firstDay = weeks[0]?.[0];
  const lastDay = weeks.at(-1)?.at(-1);
  if (!firstDay || !lastDay) {
    throw new Error('Could not build the calendar month grid.');
  }

  return {
    start: firstDay.date,
    endExclusive: new Date(
      lastDay.date.getFullYear(),
      lastDay.date.getMonth(),
      lastDay.date.getDate() + 1,
    ),
  };
}
