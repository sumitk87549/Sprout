import type { FocusSessionStatus } from '@/types';

export interface ProfileLifetimeStats {
  focusedMs: number;
  completionCount: number;
  currentStreakDays: number;
}

export interface ProfileWeekDay {
  key: string;
  dateKey: string;
  label: string;
  focusedMs: number;
  completionCount: number;
  isToday: boolean;
}

export type ProfileActivityKind = 'focus_session' | 'completion';

export interface ProfileRecentActivityItem {
  id: string;
  kind: ProfileActivityKind;
  title: string;
  occurredAt: string;
  taskId: string | null;
  focusedMs?: number;
  sessionStatus?: FocusSessionStatus;
  noteSnippet?: string | null;
  attachmentCount?: number;
}

export interface ProfileData {
  lifetime: ProfileLifetimeStats;
  week: ProfileWeekDay[];
  recentActivity: ProfileRecentActivityItem[];
}

export interface WeeklyActivityPoint {
  key: string;
  label: string;
  focusedMs: number;
  completionCount: number;
  isToday: boolean;
}
