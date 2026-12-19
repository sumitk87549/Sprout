import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';

import { Button } from '@/components/button';
import { ScreenContainer } from '@/components/screen-container';
import { SectionHeader } from '@/components/section-header';
import { StatCard } from '@/components/stat-card';
import { TaskRow } from '@/components/task-row';
import {
  buildMonthGrid,
  formatMonthYear,
  getMonthGridRange,
  getWeekdayLabels,
  shiftMonth,
} from '@/lib/calendar';
import {
  formatFocusedDuration,
  formatLongDate,
  formatTime,
  formatTimestamp,
  isSameDay,
  toDateKey,
} from '@/lib/date';
import { useTheme } from '@/theme';
import type { FocusSessionRecord, TaskCompletionRecord, TaskRecord } from '@/types';

import { getFocusSessionElapsedMs } from '@/features/timer/domain/focus-session';
import { AttachmentImage } from '@/features/tasks/components/attachment-image';

import { CalendarDayCell } from './calendar-day-cell';
import { useCalendarService } from './hooks/use-calendar-service';
import type {
  CalendarDayActivity,
  CalendarMonthActivity,
  CalendarService,
} from './services/calendar-service';

interface CalendarScreenProps {
  today?: Date;
  refreshKey?: number;
  calendarService?: CalendarService | null;
}

const DAY_PREVIEW_LIMIT = 5;
const DAY_EXPANDED_LIMIT = 100;

function toErrorMessage(cause: unknown, fallback: string): string {
  if (cause instanceof Error && cause.message) {
    return cause.message;
  }
  return fallback;
}

function taskMeta(task: TaskRecord): string | undefined {
  if (!task.description) {
    return undefined;
  }
  return task.description.length > 80 ? `${task.description.slice(0, 77)}…` : task.description;
}

function sessionStatusLabel(status: FocusSessionRecord['status']): string {
  if (status === 'running') return 'Running';
  if (status === 'paused') return 'Paused';
  return 'Saved';
}

function LegendDot({ color, label }: { color: string; label: string }) {
  const theme = useTheme();
  return (
    <View style={[styles.legendItem, { gap: theme.spacing.xs }]}>
      <View
        style={[
          styles.legendDot,
          {
            backgroundColor: color,
            borderRadius: theme.radius.full,
            height: 8,
            width: 8,
          },
        ]}
      />
      <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
        {label}
      </Text>
    </View>
  );
}

export function CalendarScreen({
  today,
  refreshKey = 0,
  calendarService,
}: CalendarScreenProps) {
  const router = useRouter();
  const theme = useTheme();
  const service = useCalendarService(calendarService ?? null);
  const referenceDate = useMemo(() => today ?? new Date(), [today]);
  const [visibleMonth, setVisibleMonth] = useState(
    () => new Date(referenceDate.getFullYear(), referenceDate.getMonth(), 1),
  );
  const [selectedDate, setSelectedDate] = useState(referenceDate);
  const [showAllDayActivity, setShowAllDayActivity] = useState(false);
  const [monthActivity, setMonthActivity] = useState<CalendarMonthActivity>({ days: {} });
  const [monthLoading, setMonthLoading] = useState(true);
  const [monthError, setMonthError] = useState<string | null>(null);
  const [dayActivity, setDayActivity] = useState<CalendarDayActivity | null>(null);
  const [dayLoading, setDayLoading] = useState(true);
  const [dayError, setDayError] = useState<string | null>(null);

  const monthRange = useMemo(
    () => getMonthGridRange(visibleMonth.getFullYear(), visibleMonth.getMonth()),
    [visibleMonth],
  );
  const weeks = useMemo(
    () => buildMonthGrid(visibleMonth.getFullYear(), visibleMonth.getMonth(), referenceDate),
    [referenceDate, visibleMonth],
  );
  const selectedDateKey = toDateKey(selectedDate);
  const dayLimit = showAllDayActivity ? DAY_EXPANDED_LIMIT : DAY_PREVIEW_LIMIT;
  const nowMs = referenceDate.getTime();

  useEffect(() => {
    let cancelled = false;

    const loadMonth = async () => {
      if (!service) {
        setMonthActivity({ days: {} });
        setMonthLoading(false);
        setMonthError('The local database is unavailable.');
        return;
      }

      setMonthLoading(true);
      setMonthError(null);
      try {
        const activity = await service.getMonthActivity(
          monthRange.start.getFullYear(),
          monthRange.start.getMonth(),
        );
        if (!cancelled) {
          setMonthActivity(activity);
        }
      } catch (cause) {
        if (!cancelled) {
          setMonthError(toErrorMessage(cause, 'Calendar activity could not be loaded.'));
        }
      } finally {
        if (!cancelled) {
          setMonthLoading(false);
        }
      }
    };

    void loadMonth();
    return () => {
      cancelled = true;
    };
  }, [monthRange, refreshKey, service]);

  useEffect(() => {
    let cancelled = false;

    const loadDay = async () => {
      if (!service) {
        setDayActivity(null);
        setDayLoading(false);
        setDayError('The local database is unavailable.');
        return;
      }

      setDayLoading(true);
      setDayError(null);
      try {
        const activity = await service.getDayActivity(selectedDate, { limit: dayLimit });
        if (!cancelled) {
          setDayActivity(activity);
        }
      } catch (cause) {
        if (!cancelled) {
          setDayError(toErrorMessage(cause, 'The selected day could not be loaded.'));
        }
      } finally {
        if (!cancelled) {
          setDayLoading(false);
        }
      }
    };

    void loadDay();
    return () => {
      cancelled = true;
    };
  }, [dayLimit, refreshKey, selectedDate, service]);

  const selectDate = (date: Date) => {
    setShowAllDayActivity(false);
    setSelectedDate(date);
  };

  const navigateMonth = (delta: number) => {
    const nextMonth = shiftMonth(visibleMonth, delta);
    const daysInNextMonth = new Date(
      nextMonth.getFullYear(),
      nextMonth.getMonth() + 1,
      0,
    ).getDate();

    setVisibleMonth(nextMonth);
    selectDate(
      new Date(
        nextMonth.getFullYear(),
        nextMonth.getMonth(),
        Math.min(selectedDate.getDate(), daysInNextMonth),
      ),
    );
  };

  const openTaskDetails = (taskId: string) => {
    router.push({ pathname: '/task/details', params: { id: taskId } });
  };

  const openNewTaskForSelectedDay = () => {
    router.push({
      pathname: '/task/new',
      params: { scheduledDate: selectedDateKey },
    });
  };

  const summary = dayActivity?.summary;
  const hasTruncatedActivity = dayActivity
    ? dayActivity.hasMore.plannedTasks ||
      dayActivity.hasMore.focusSessions ||
      dayActivity.hasMore.completions
    : false;

  return (
    <ScreenContainer>
      <View style={styles.monthHeader}>
        <Pressable
          accessibilityLabel="Previous month"
          accessibilityRole="button"
          onPress={() => navigateMonth(-1)}
          style={({ pressed }) => [
            styles.monthButton,
            { opacity: pressed ? 0.6 : 1 },
          ]}
          testID="previous-month-button">
          <Text style={[theme.typography.title, { color: theme.colors.primary }]}>‹</Text>
        </Pressable>
        <Text
          accessibilityRole="header"
          style={[theme.typography.heading, { color: theme.colors.text }]}>
          {formatMonthYear(visibleMonth)}
        </Text>
        <Pressable
          accessibilityLabel="Next month"
          accessibilityRole="button"
          onPress={() => navigateMonth(1)}
          style={({ pressed }) => [
            styles.monthButton,
            { opacity: pressed ? 0.6 : 1 },
          ]}
          testID="next-month-button">
          <Text style={[theme.typography.title, { color: theme.colors.primary }]}>›</Text>
        </Pressable>
      </View>

      <View style={styles.weekdayRow}>
        {getWeekdayLabels().map((label) => (
          <Text
            key={label}
            style={[
              styles.weekdayLabel,
              theme.typography.caption,
              { color: theme.colors.textSecondary },
            ]}>
            {label}
          </Text>
        ))}
      </View>

      <View style={styles.grid}>
        {weeks.map((week) => (
          <View key={week[0]?.key ?? 'week'} style={styles.weekRow}>
            {week.map((day) => (
              <CalendarDayCell
                activity={monthActivity.days[day.key]}
                day={day}
                isSelected={isSameDay(day.date, selectedDate)}
                key={day.key}
                onPress={() => selectDate(day.date)}
              />
            ))}
          </View>
        ))}
      </View>

      <View style={styles.legend}>
        <LegendDot color={theme.colors.primary} label="Planned task" />
        <LegendDot color={theme.colors.accent} label="Focus session" />
        <LegendDot color={theme.colors.textSecondary} label="Completion" />
      </View>

      {monthLoading ? (
        <ActivityIndicator color={theme.colors.primary} />
      ) : monthError ? (
        <Text style={[theme.typography.body, { color: theme.colors.textSecondary }]}>
          {monthError}
        </Text>
      ) : null}

      <SectionHeader title={formatLongDate(selectedDate)} />

      {dayLoading ? (
        <ActivityIndicator color={theme.colors.primary} />
      ) : dayError ? (
        <Text style={[theme.typography.body, { color: theme.colors.textSecondary }]}>
          {dayError}
        </Text>
      ) : dayActivity && summary ? (
        <View style={styles.details}>
          <View style={styles.summaryRow}>
            <StatCard label="Planned tasks" value={String(summary.plannedTaskCount)} />
            <StatCard label="Focused time" value={formatFocusedDuration(summary.focusedMs)} />
            <StatCard label="Focus sessions" value={String(summary.focusSessionCount)} />
            <StatCard label="Completions" value={String(summary.completionCount)} />
          </View>

          <View style={styles.section}>
            <SectionHeader
              actionAccessibilityLabel="Add task for selected day"
              actionLabel="Add task"
              onActionPress={openNewTaskForSelectedDay}
              title="Planned tasks"
            />
            <View style={styles.card}>
              {dayActivity.plannedTasks.length === 0 ? (
                <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
                  No tasks are scheduled for this day.
                </Text>
              ) : (
                dayActivity.plannedTasks.map((task) => (
                  <TaskRow
                    key={task.id}
                    meta={taskMeta(task)}
                    onPress={() => openTaskDetails(task.id)}
                    status={task.status}
                    testID={`calendar-planned-task-${task.id}`}
                    title={task.title}
                  />
                ))
              )}
              {dayActivity.hasMore.plannedTasks ? (
                <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
                  Showing {dayActivity.plannedTasks.length} of {summary.plannedTaskCount}.
                </Text>
              ) : null}
            </View>
          </View>

          <View style={styles.section}>
            <SectionHeader title="Focus sessions" />
            <View style={styles.card}>
              {dayActivity.focusSessions.length === 0 ? (
                <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
                  No focus sessions started on this day.
                </Text>
              ) : (
                dayActivity.focusSessions.map((session) => (
                  <View key={session.id} style={styles.activityRow} testID={`calendar-session-${session.id}`}>
                    <Text style={[theme.typography.bodyStrong, { color: theme.colors.text }]}>
                      {session.taskTitle}
                    </Text>
                    <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
                      {formatFocusedDuration(getFocusSessionElapsedMs(session, nowMs))} ·{' '}
                      {formatTime(new Date(session.startedAt))} ·{' '}
                      {sessionStatusLabel(session.status)}
                    </Text>
                  </View>
                ))
              )}
              {dayActivity.hasMore.focusSessions ? (
                <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
                  Showing {dayActivity.focusSessions.length} of {summary.focusSessionCount}.
                </Text>
              ) : null}
            </View>
          </View>

          <View style={styles.section}>
            <SectionHeader title="Task completions" />
            <View style={styles.sectionList}>
              {dayActivity.completions.length === 0 ? (
                <View style={styles.card}>
                  <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
                    No task completions were recorded on this day.
                  </Text>
                </View>
              ) : (
                dayActivity.completions.map((completion) => (
                  <CompletionActivityCard
                    completion={completion}
                    key={completion.id}
                    onPress={() => openTaskDetails(completion.taskId)}
                  />
                ))
              )}
              {dayActivity.hasMore.completions ? (
                <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
                  Showing {dayActivity.completions.length} of {summary.completionCount}.
                </Text>
              ) : null}
            </View>
          </View>

          {hasTruncatedActivity && !showAllDayActivity ? (
            <Button
              accessibilityLabel="Show all activity for selected day"
              onPress={() => setShowAllDayActivity(true)}
              testID="calendar-show-all-activity"
              title="Show all activity"
              variant="secondary"
            />
          ) : null}
        </View>
      ) : null}
    </ScreenContainer>
  );
}

function CompletionActivityCard({
  completion,
  onPress,
}: {
  completion: TaskCompletionRecord;
  onPress: () => void;
}) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityLabel={`Completion for ${completion.taskTitleSnapshot}`}
      accessibilityRole="button"
      onPress={onPress}
      testID={`calendar-completion-${completion.id}`}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.border,
          borderRadius: theme.radius.lg,
          borderCurve: 'continuous',
          gap: theme.spacing.sm,
          opacity: pressed ? 0.75 : 1,
          padding: theme.spacing.md,
        },
      ]}>
      <View style={styles.completionHeader}>
        <Text style={[theme.typography.label, { color: theme.colors.primary }]}>
          {formatTimestamp(completion.completedAt)}
        </Text>
        <Text style={[theme.typography.bodyStrong, { color: theme.colors.text }]}>
          {completion.taskTitleSnapshot}
        </Text>
      </View>
      <Text style={[theme.typography.body, { color: theme.colors.text }]}>
        {completion.note ?? 'No note added.'}
      </Text>
      {completion.attachments.length > 0 ? (
        <View style={styles.attachments}>
          {completion.attachments.map((attachment) => (
            <AttachmentImage
              accessibilityLabel={attachment.originalFilename ?? 'Completion photo'}
              key={attachment.id}
              testID={`calendar-attachment-${attachment.id}`}
              uri={attachment.localUri}
            />
          ))}
        </View>
      ) : (
        <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
          No photos attached.
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  monthHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  monthButton: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    minWidth: 48,
  },
  weekdayRow: {
    flexDirection: 'row',
    gap: 4,
  },
  weekdayLabel: {
    flex: 1,
    textAlign: 'center',
  },
  grid: {
    gap: 4,
  },
  weekRow: {
    flexDirection: 'row',
    gap: 4,
  },
  legend: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    justifyContent: 'center',
  },
  legendItem: {
    alignItems: 'center',
    flexDirection: 'row',
  },
  legendDot: {
    flexShrink: 0,
  },
  details: {
    gap: 16,
  },
  summaryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  section: {
    gap: 8,
  },
  sectionList: {
    gap: 12,
  },
  card: {
    borderWidth: StyleSheet.hairlineWidth,
    gap: 4,
    padding: 12,
  },
  activityRow: {
    gap: 2,
  },
  completionHeader: {
    gap: 2,
  },
  attachments: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
});
