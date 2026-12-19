import { isSameDay, toDateKey } from '@/lib/date';

export interface MockSessionSummary {
  id: string;
  title: string;
  durationLabel: string;
  completedLabel: string;
}

export interface MockDayActivity {
  focusedMinutes: number;
  completedTasks: number;
  sessions: MockSessionSummary[];
}

export function getMockDayActivity(date: Date, today: Date = new Date()): MockDayActivity | null {
  const hasActivity = isSameDay(date, today) || date.getDate() % 4 === 0;
  if (!hasActivity) return null;

  const day = date.getDate();
  const key = toDateKey(date);

  return {
    focusedMinutes: 45 + (day % 3) * 15,
    completedTasks: 1 + (day % 2),
    sessions: [
      {
        id: `${key}-session-1`,
        title: 'Deep work block',
        durationLabel: '45 min',
        completedLabel: 'Completed',
      },
      {
        id: `${key}-session-2`,
        title: 'Task review',
        durationLabel: '20 min',
        completedLabel: 'Completed',
      },
    ],
  };
}
