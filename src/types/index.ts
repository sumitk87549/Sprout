import type { TextStyle } from 'react-native';

export type ThemeName = 'light' | 'dark';
export type TaskStatus = 'open' | 'completed' | 'archived';
export type FocusSessionStatus = 'running' | 'paused' | 'stopped';

export interface TaskRecord {
  id: string;
  title: string;
  description: string | null;
  scheduledDate: string | null;
  status: TaskStatus;
  createdAt: string;
  updatedAt: string;
}

export interface TaskCompletionAttachment {
  id: string;
  completionId: string;
  localUri: string;
  originalFilename: string | null;
  mimeType: string;
  fileSizeBytes: number;
  width: number;
  height: number;
  sortOrder: number;
  createdAt: string;
}

export interface TaskCompletionRecord {
  id: string;
  taskId: string;
  taskTitleSnapshot: string;
  note: string | null;
  completedAt: string;
  createdAt: string;
  attachments: TaskCompletionAttachment[];
}

export interface TaskFocusStats {
  focusedMs: number;
  sessionCount: number;
}

export interface TaskFocusSummary extends TaskFocusStats {
  sessions: FocusSessionRecord[];
}

export interface FocusSessionRecord {
  id: string;
  taskId: string | null;
  taskTitle: string;
  startedAt: string;
  pausedAt: string | null;
  endedAt: string | null;
  accumulatedPauseMs: number;
  elapsedMs: number | null;
  status: FocusSessionStatus;
  createdAt: string;
  updatedAt: string;
}

export interface FocusSessionDaySummary {
  focusedMs: number;
  sessionCount: number;
  recentSessions: FocusSessionRecord[];
}

export interface ThemeColors {
  background: string;
  surface: string;
  primary: string;
  primarySoft: string;
  accent: string;
  onPrimary: string;
  onAccent: string;
  text: string;
  textSecondary: string;
  border: string;
}

export interface ThemeSpacing {
  xs: number;
  sm: number;
  md: number;
  lg: number;
  xl: number;
  xxl: number;
}

export interface ThemeRadius {
  sm: number;
  md: number;
  lg: number;
  xl: number;
  full: number;
}

export interface ThemeTextStyle {
  fontSize: number;
  lineHeight: number;
  fontWeight: TextStyle['fontWeight'];
  letterSpacing?: number;
}

export interface ThemeTypography {
  display: ThemeTextStyle;
  largeTitle: ThemeTextStyle;
  title: ThemeTextStyle;
  heading: ThemeTextStyle;
  body: ThemeTextStyle;
  bodyStrong: ThemeTextStyle;
  label: ThemeTextStyle;
  caption: ThemeTextStyle;
  metric: ThemeTextStyle;
}

export interface ThemeShadows {
  card: string;
  raised: string;
}

export interface Theme {
  colors: ThemeColors;
  spacing: ThemeSpacing;
  radius: ThemeRadius;
  typography: ThemeTypography;
  shadows: ThemeShadows;
}
