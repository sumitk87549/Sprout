import { getLocalWeekRange, isSameDay, parseDateKey, toDateKey } from '@/lib/date';

import { getFocusSessionElapsedMs } from '@/features/timer/domain/focus-session';
import type { CompletionRepository, StoredTaskCompletion } from '@/features/tasks/services/completion-repository';
import type { FocusSessionRepository } from '@/features/timer/services/focus-session-repository';

import type {
  ProfileData,
  ProfileLifetimeStats,
  ProfileRecentActivityItem,
  ProfileWeekDay,
} from '../types';

export interface ProfileService {
  getProfileData(day?: Date): Promise<ProfileData>;
  getLifetimeStats(day?: Date): Promise<ProfileLifetimeStats>;
  getWeekActivity(day?: Date): Promise<ProfileWeekDay[]>;
  getRecentActivity(limit?: number): Promise<ProfileRecentActivityItem[]>;
}

const RECENT_ACTIVITY_LIMIT = 10;
const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

function toIsoTimestamp(epochMs: number): string {
  return new Date(epochMs).toISOString();
}

function previousDateKey(dateKey: string): string {
  const date = parseDateKey(dateKey);
  if (!date) {
    return dateKey;
  }
  return toDateKey(new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1));
}

function computeCurrentStreak(activeDayKeys: Iterable<string>, today: Date): number {
  const active = new Set(activeDayKeys);
  const todayKey = toDateKey(today);
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  const yesterdayKey = toDateKey(yesterday);

  let cursor: string | null = null;
  if (active.has(todayKey)) {
    cursor = todayKey;
  } else if (active.has(yesterdayKey)) {
    cursor = yesterdayKey;
  }
  if (!cursor) {
    return 0;
  }

  let streak = 0;
  while (active.has(cursor)) {
    streak += 1;
    cursor = previousDateKey(cursor);
  }
  return streak;
}

function noteSnippet(note: string | null): string | null {
  const trimmed = note?.trim();
  if (!trimmed) {
    return null;
  }
  return trimmed.length > 80 ? `${trimmed.slice(0, 77)}…` : trimmed;
}

function compareIsoDescending(a: string, b: string): number {
  if (a === b) {
    return 0;
  }
  return a < b ? 1 : -1;
}

export function createProfileService({
  focusSessionRepository,
  completionRepository,
  clock = () => Date.now(),
}: {
  focusSessionRepository: FocusSessionRepository;
  completionRepository: CompletionRepository;
  clock?: () => number;
}): ProfileService {
  const nowMs = () => clock();
  const nowIso = () => toIsoTimestamp(nowMs());

  async function getLifetimeStats(day: Date = new Date(nowMs())): Promise<ProfileLifetimeStats> {
    const [focusStats, completionCount, focusedDayKeys, completionDayKeys] = await Promise.all([
      focusSessionRepository.getLifetimeFocusStats(nowIso()),
      completionRepository.countAllCompletions(),
      focusSessionRepository.listFocusedDayKeys(nowIso()),
      completionRepository.listCompletionDayKeys(),
    ]);

    return {
      focusedMs: focusStats.focusedMs,
      completionCount,
      currentStreakDays: computeCurrentStreak(
        [...focusedDayKeys, ...completionDayKeys],
        day,
      ),
    };
  }

  async function getWeekActivity(day: Date = new Date(nowMs())): Promise<ProfileWeekDay[]> {
    const { start, endExclusive } = getLocalWeekRange(day);
    const startIso = start.toISOString();
    const endIso = endExclusive.toISOString();

    const [dailyFocus, dailyCompletions] = await Promise.all([
      focusSessionRepository.listDailyFocusStats(startIso, endIso, nowIso()),
      completionRepository.listDailyCompletionCounts(startIso, endIso),
    ]);

    const focusByDay = new Map(dailyFocus.map((item) => [item.dateKey, item.focusedMs]));
    const completionsByDay = new Map(dailyCompletions.map((item) => [item.dateKey, item.count]));

    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + index);
      const dateKey = toDateKey(date);
      return {
        key: dateKey,
        dateKey,
        label: WEEKDAY_LABELS[index],
        focusedMs: focusByDay.get(dateKey) ?? 0,
        completionCount: completionsByDay.get(dateKey) ?? 0,
        isToday: isSameDay(date, day),
      };
    });
  }

  async function getRecentActivity(limit = RECENT_ACTIVITY_LIMIT): Promise<ProfileRecentActivityItem[]> {
    const boundedLimit = Math.max(0, Math.floor(limit));
    if (boundedLimit === 0) {
      return [];
    }

    const [sessions, completions] = await Promise.all([
      focusSessionRepository.listSessions(boundedLimit),
      completionRepository.listRecentCompletions(boundedLimit),
    ]);

    const completionIds = completions.map((completion) => completion.id);
    const attachments = await completionRepository.listAttachmentsForCompletions(completionIds);
    const attachmentCounts = new Map<string, number>();
    for (const attachment of attachments) {
      attachmentCounts.set(
        attachment.completionId,
        (attachmentCounts.get(attachment.completionId) ?? 0) + 1,
      );
    }

    const now = nowMs();
    const sessionItems: ProfileRecentActivityItem[] = sessions.map((session) => ({
      id: `focus:${session.id}`,
      kind: 'focus_session',
      title: session.taskTitle,
      occurredAt: session.startedAt,
      taskId: session.taskId,
      focusedMs: getFocusSessionElapsedMs(session, now),
      sessionStatus: session.status,
    }));

    const completionItems: ProfileRecentActivityItem[] = completions.map(
      (completion: StoredTaskCompletion) => ({
        id: `completion:${completion.id}`,
        kind: 'completion',
        title: completion.taskTitleSnapshot,
        occurredAt: completion.completedAt,
        taskId: completion.taskId,
        noteSnippet: noteSnippet(completion.note),
        attachmentCount: attachmentCounts.get(completion.id) ?? 0,
      }),
    );

    return [...sessionItems, ...completionItems]
      .sort((a, b) => compareIsoDescending(a.occurredAt, b.occurredAt))
      .slice(0, boundedLimit);
  }

  async function getProfileData(day: Date = new Date(nowMs())): Promise<ProfileData> {
    const [lifetime, week, recentActivity] = await Promise.all([
      getLifetimeStats(day),
      getWeekActivity(day),
      getRecentActivity(RECENT_ACTIVITY_LIMIT),
    ]);
    return { lifetime, week, recentActivity };
  }

  return { getProfileData, getLifetimeStats, getWeekActivity, getRecentActivity };
}
