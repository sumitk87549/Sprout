export interface ProfileActivityItem {
  id: string;
  title: string;
  meta: string;
}

export interface WeeklyActivityPoint {
  label: string;
  value: number;
}

export const profileMock = {
  displayName: 'Alex Rivera',
  handle: '@alex.sprout',
  joinedLabel: 'Member since March 2025',
  avatarInitials: 'AR',
  stats: {
    totalFocusedLabel: '42h 18m',
    totalCompletedTasks: 27,
    currentStreakDays: 6,
  },
  weeklyActivity: [
    { label: 'M', value: 0.45 },
    { label: 'T', value: 0.7 },
    { label: 'W', value: 0.55 },
    { label: 'T', value: 0.9 },
    { label: 'F', value: 0.65 },
    { label: 'S', value: 0.35 },
    { label: 'S', value: 0.5 },
  ] satisfies WeeklyActivityPoint[],
  recentActivity: [
    {
      id: 'activity-1',
      title: 'Finished onboarding checklist',
      meta: 'Yesterday · 35 min focus',
    },
    {
      id: 'activity-2',
      title: 'Reviewed weekly priorities',
      meta: 'Tuesday · 20 min focus',
    },
    {
      id: 'activity-3',
      title: 'Completed Sprout roadmap draft',
      meta: 'Monday · 50 min focus',
    },
    {
      id: 'activity-4',
      title: 'Logged proof for habit review',
      meta: 'Sunday · 15 min focus',
    },
  ] satisfies ProfileActivityItem[],
} as const;
