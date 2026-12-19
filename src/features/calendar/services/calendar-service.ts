import { getMonthGridRange } from '@/lib/calendar';
import { getLocalDayRange, toDateKey } from '@/lib/date';
import type {
  FocusSessionRecord,
  TaskCompletionAttachment,
  TaskCompletionRecord,
  TaskRecord,
} from '@/types';

import type { CompletionRepository, StoredTaskCompletion } from '@/features/tasks/services/completion-repository';
import type { TaskRepository } from '@/features/tasks/services/task-repository';
import type { FocusSessionRepository } from '@/features/timer/services/focus-session-repository';

export interface CalendarActivityCounts {
  plannedTasks: number;
  focusSessions: number;
  completions: number;
}

export interface CalendarMonthActivity {
  days: Record<string, CalendarActivityCounts>;
}

export interface CalendarDaySummary {
  plannedTaskCount: number;
  focusedMs: number;
  focusSessionCount: number;
  completionCount: number;
}

export interface CalendarDayActivity {
  dateKey: string;
  summary: CalendarDaySummary;
  plannedTasks: TaskRecord[];
  focusSessions: FocusSessionRecord[];
  completions: TaskCompletionRecord[];
  hasMore: {
    plannedTasks: boolean;
    focusSessions: boolean;
    completions: boolean;
  };
}

export interface CalendarService {
  getMonthActivity(year: number, monthIndex: number): Promise<CalendarMonthActivity>;
  getDayActivity(
    day: Date,
    options?: { limit?: number },
  ): Promise<CalendarDayActivity>;
}

export const CALENDAR_DAY_ACTIVITY_LIMIT = 5;

function emptyCounts(): CalendarActivityCounts {
  return { plannedTasks: 0, focusSessions: 0, completions: 0 };
}

function countsFor(
  days: Record<string, CalendarActivityCounts>,
  dateKey: string,
): CalendarActivityCounts {
  const existing = days[dateKey];
  if (existing) {
    return existing;
  }
  const counts = emptyCounts();
  days[dateKey] = counts;
  return counts;
}

function dateKeyFromTimestamp(timestamp: string): string | null {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return toDateKey(date);
}

function toIsoTimestamp(epochMs: number): string {
  return new Date(epochMs).toISOString();
}

function groupAttachmentsByCompletion(
  attachments: TaskCompletionAttachment[],
): Map<string, TaskCompletionAttachment[]> {
  const grouped = new Map<string, TaskCompletionAttachment[]>();
  for (const attachment of attachments) {
    const list = grouped.get(attachment.completionId) ?? [];
    list.push(attachment);
    grouped.set(attachment.completionId, list);
  }
  for (const list of grouped.values()) {
    list.sort((a, b) => a.sortOrder - b.sortOrder);
  }
  return grouped;
}

function withAttachments(
  completion: StoredTaskCompletion,
  attachmentsByCompletion: Map<string, TaskCompletionAttachment[]>,
): TaskCompletionRecord {
  return {
    ...completion,
    attachments: attachmentsByCompletion.get(completion.id) ?? [],
  };
}

export function createCalendarService({
  taskRepository,
  focusSessionRepository,
  completionRepository,
  clock = () => Date.now(),
}: {
  taskRepository: TaskRepository;
  focusSessionRepository: FocusSessionRepository;
  completionRepository: CompletionRepository;
  clock?: () => number;
}): CalendarService {
  return {
    async getMonthActivity(year, monthIndex) {
      const range = getMonthGridRange(year, monthIndex);
      const startDateKey = toDateKey(range.start);
      const endDateKey = toDateKey(range.endExclusive);
      const startIso = range.start.toISOString();
      const endIso = range.endExclusive.toISOString();

      const [scheduledCounts, sessionStarts, completionTimes] = await Promise.all([
        taskRepository.listScheduledDateCountsBetween(startDateKey, endDateKey),
        focusSessionRepository.listSessionStartTimestampsBetween(startIso, endIso),
        completionRepository.listCompletionTimestampsBetween(startIso, endIso),
      ]);

      const days: Record<string, CalendarActivityCounts> = {};
      for (const row of scheduledCounts) {
        countsFor(days, row.dateKey).plannedTasks += row.count;
      }
      for (const startedAt of sessionStarts) {
        const dateKey = dateKeyFromTimestamp(startedAt);
        if (dateKey) {
          countsFor(days, dateKey).focusSessions += 1;
        }
      }
      for (const completedAt of completionTimes) {
        const dateKey = dateKeyFromTimestamp(completedAt);
        if (dateKey) {
          countsFor(days, dateKey).completions += 1;
        }
      }

      return { days };
    },

    async getDayActivity(day, options = {}) {
      const limit = Math.max(0, Math.floor(options.limit ?? CALENDAR_DAY_ACTIVITY_LIMIT));
      const dateKey = toDateKey(day);
      const { start, end } = getLocalDayRange(day);
      const startIso = start.toISOString();
      const endIso = end.toISOString();
      const nowIso = toIsoTimestamp(clock());

      const [
        plannedTaskCount,
        plannedTasks,
        focusStats,
        focusSessions,
        completionCount,
        completions,
      ] = await Promise.all([
        taskRepository.countTasksScheduledOn(dateKey),
        taskRepository.listTasksScheduledOn(dateKey, limit),
        focusSessionRepository.getDayFocusStats(startIso, endIso, nowIso),
        focusSessionRepository.listSessionsStartedBetween(startIso, endIso, limit),
        completionRepository.countCompletionsCompletedBetween(startIso, endIso),
        completionRepository.listCompletionsCompletedBetween(startIso, endIso, limit),
      ]);

      const attachments = await completionRepository.listAttachmentsForCompletions(
        completions.map((completion) => completion.id),
      );
      const attachmentsByCompletion = groupAttachmentsByCompletion(attachments);

      return {
        dateKey,
        summary: {
          plannedTaskCount,
          focusedMs: focusStats.focusedMs,
          focusSessionCount: focusStats.sessionCount,
          completionCount,
        },
        plannedTasks,
        focusSessions,
        completions: completions.map((completion) =>
          withAttachments(completion, attachmentsByCompletion),
        ),
        hasMore: {
          plannedTasks: plannedTasks.length < plannedTaskCount,
          focusSessions: focusSessions.length < focusStats.sessionCount,
          completions: completions.length < completionCount,
        },
      };
    },
  };
}
