import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { EmptyState } from '@/components/empty-state';
import { FocusTimerCard } from '@/components/focus-timer-card';
import { ScreenContainer } from '@/components/screen-container';
import { ScreenHeader } from '@/components/screen-header';
import { SectionHeader } from '@/components/section-header';
import { SproutLogo } from '@/components/sprout-logo';
import { StatCard } from '@/components/stat-card';
import { TaskRow } from '@/components/task-row';
import {
  formatElapsedMs,
  formatFocusedDuration,
  formatLongDate,
  getGreeting,
} from '@/lib/date';
import { useTheme } from '@/theme';

import { useTodayFocusData } from './hooks/use-today-focus-data';
import { taskCompletionPreview, todayTasks, type TodayTask } from './mock-data';
import { RecentSessionRow } from './recent-session-row';

interface TodayScreenProps {
  now?: Date;
  refreshKey?: number;
}

export function TodayScreen({ now, refreshKey = 0 }: TodayScreenProps) {
  const router = useRouter();
  const theme = useTheme();
  const [fallbackNow] = useState(() => new Date());
  const currentNow = now ?? fallbackNow;
  const { summary, loading, error } = useTodayFocusData({
    day: currentNow,
    refreshKey,
  });

  const selectedTask = todayTasks.find((task) => task.status === 'in-progress') ?? todayTasks[0];

  const openTimer = (task?: TodayTask) => {
    if (task) {
      router.push({
        pathname: '/timer',
        params: { taskId: task.id, taskTitle: task.title },
      });
      return;
    }
    router.push('/timer');
  };

  const focusedTimeLabel = loading ? '…' : formatFocusedDuration(summary.focusedMs);
  const focusSessionCountLabel = loading ? '…' : String(summary.sessionCount);

  return (
    <ScreenContainer>
      <View style={styles.brandRow}>
        <SproutLogo
          backgroundColor={theme.colors.primarySoft}
          color={theme.colors.primary}
          size={44}
        />
        <View style={styles.brandText}>
          <Text style={[theme.typography.bodyStrong, { color: theme.colors.text }]}>Sprout</Text>
          <Text style={[theme.typography.caption, { color: theme.colors.primary }]}>
            Focus. Complete. Grow.
          </Text>
        </View>
      </View>

      <ScreenHeader subtitle={formatLongDate(currentNow)} title={getGreeting(currentNow)} />

      <View style={styles.statsGrid}>
        <StatCard label="Focused time" value={focusedTimeLabel} />
        <StatCard
          helper={`of ${taskCompletionPreview.plannedTasks} planned · preview`}
          label="Tasks completed"
          value={String(taskCompletionPreview.completedTasks)}
        />
        <StatCard
          helper="saved locally"
          label="Focus sessions"
          value={focusSessionCountLabel}
        />
      </View>

      {error ? (
        <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
          {error}
        </Text>
      ) : null}

      <FocusTimerCard
        actionLabel="Start Focus"
        durationLabel={formatElapsedMs(0)}
        helperText="Count-up timer · sessions save to this device."
        onPressAction={() => openTimer(selectedTask)}
        sessionLabel="Focus session"
        taskTitle={selectedTask?.title ?? 'No task selected'}
      />

      <SectionHeader title="Recent focus sessions" />
      <View
        style={[
          styles.list,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.border,
            borderRadius: theme.radius.lg,
            borderCurve: 'continuous',
            paddingHorizontal: theme.spacing.md,
          },
        ]}>
        {summary.recentSessions.length === 0 ? (
          <EmptyState
            body="Start a focus session to build local history."
            title="No focus sessions yet"
          />
        ) : (
          summary.recentSessions.map((session) => (
            <RecentSessionRow key={session.id} now={currentNow} session={session} />
          ))
        )}
      </View>

      <SectionHeader
        actionAccessibilityLabel="Start focus session"
        actionLabel="Start focus"
        onActionPress={() => openTimer(selectedTask)}
        title="Today's tasks"
      />

      <View
        style={[
          styles.list,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.border,
            borderRadius: theme.radius.lg,
            borderCurve: 'continuous',
            paddingHorizontal: theme.spacing.md,
          },
        ]}>
        {todayTasks.length === 0 ? (
          <EmptyState
            body="Add a task to start your first focus session."
            title="No tasks yet"
          />
        ) : (
          todayTasks.map((task) => (
            <TaskRow
              key={task.id}
              meta={task.meta}
              onPress={() => openTimer(task)}
              status={task.status}
              testID={`today-task-${task.id}`}
              title={task.title}
            />
          ))
        )}
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  brandRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
  },
  brandText: {
    gap: 2,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  list: {
    borderWidth: StyleSheet.hairlineWidth,
    gap: 4,
    paddingVertical: 4,
  },
});
