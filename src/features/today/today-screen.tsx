import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { Button } from '@/components/button';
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
import { RecentSessionRow } from './recent-session-row';
import { useTodayTasks } from '@/features/tasks/hooks/use-today-tasks';
import type { TaskRecord } from '@/types';
import type { TaskCompletionService } from '@/features/tasks/services/completion-service';
import type { TaskService } from '@/features/tasks/services/task-service';

interface TodayScreenProps {
  now?: Date;
  refreshKey?: number;
  taskService?: TaskService | null;
  completionService?: TaskCompletionService | null;
}

function taskMeta(task: TaskRecord): string | undefined {
  if (!task.description) {
    return undefined;
  }
  return task.description.length > 80 ? `${task.description.slice(0, 77)}…` : task.description;
}

export function TodayScreen({
  now,
  refreshKey = 0,
  taskService,
  completionService,
}: TodayScreenProps) {
  const router = useRouter();
  const theme = useTheme();
  const [fallbackNow] = useState(() => new Date());
  const currentNow = now ?? fallbackNow;
  const { summary, loading, error } = useTodayFocusData({
    day: currentNow,
    refreshKey,
  });
  const tasks = useTodayTasks({
    day: currentNow,
    refreshKey,
    taskService,
    completionService,
  });

  const selectedTask = tasks.openTasks[0] ?? null;

  const openTimer = (task?: TaskRecord | null) => {
    if (task) {
      router.push({
        pathname: '/timer',
        params: { taskId: task.id, taskTitle: task.title },
      });
      return;
    }
    router.push('/timer');
  };

  const openTaskDetails = (task: TaskRecord) => {
    router.push({ pathname: '/task/details', params: { id: task.id } });
  };

  const openNewTask = () => router.push('/task/new');
  const openMyTasks = () => router.push('/tasks');

  const focusedTimeLabel = loading ? '…' : formatFocusedDuration(summary.focusedMs);
  const focusSessionCountLabel = loading ? '…' : String(summary.sessionCount);
  const tasksCompletedLabel = tasks.loading ? '…' : String(tasks.completedTodayCount);

  return (
    <ScreenContainer contentContainerStyle={{ paddingBottom: theme.spacing.xxl }}>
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
        <StatCard helper="today" label="Tasks completed" value={tasksCompletedLabel} />
        <StatCard
          helper="saved locally"
          label="Focus sessions"
          value={focusSessionCountLabel}
        />
      </View>

      <Button
        accessibilityLabel="Open My Tasks"
        onPress={openMyTasks}
        style={styles.myTasksButton}
        testID="open-my-tasks"
        title="My tasks"
        variant="ghost"
      />

      {error ? (
        <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
          {error}
        </Text>
      ) : null}
      {tasks.error ? (
        <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
          {tasks.error}
        </Text>
      ) : null}

      <FocusTimerCard
        actionLabel={selectedTask ? 'Start Focus' : 'Add task'}
        durationLabel={formatElapsedMs(0)}
        helperText={
          selectedTask
            ? 'Count-up timer · sessions save to this device.'
            : 'Create a task to start your first focus session.'
        }
        onPressAction={selectedTask ? () => openTimer(selectedTask) : openNewTask}
        sessionLabel="Focus session"
        taskTitle={selectedTask?.title ?? 'No open tasks'}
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
        actionAccessibilityLabel="Create task"
        actionLabel="New task"
        onActionPress={openNewTask}
        title="Active tasks"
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
        {tasks.loading ? (
          <EmptyState body="Fetching your local tasks." title="Loading tasks" />
        ) : tasks.openTasks.length === 0 ? (
          <EmptyState
            body="You've cleared your current tasks. Create a new task whenever you're ready."
            title="No active tasks"
          />
        ) : (
          tasks.openTasks.map((task) => (
            <TaskRow
              key={task.id}
              meta={taskMeta(task)}
              onActionPress={() => openTimer(task)}
              actionAccessibilityLabel={`Start focus for ${task.title}`}
              actionLabel="Focus"
              actionTestID={`today-task-focus-${task.id}`}
              onPress={() => openTaskDetails(task)}
              status={task.status}
              testID={`today-task-${task.id}`}
              title={task.title}
            />
          ))
        )}
      </View>

      {tasks.completedTasks.length > 0 ? (
        <>
          <SectionHeader title="Completed" />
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
            {tasks.completedTasks.map((task) => (
              <TaskRow
                key={task.id}
                meta={taskMeta(task)}
                onPress={() => openTaskDetails(task)}
                status={task.status}
                testID={`today-completed-${task.id}`}
                title={task.title}
              />
            ))}
          </View>
        </>
      ) : null}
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
  myTasksButton: {
    alignSelf: 'flex-start',
    paddingHorizontal: 0,
  },
});
