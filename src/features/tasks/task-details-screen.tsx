import { useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { Button } from '@/components/button';
import { ScreenContainer } from '@/components/screen-container';
import { ScreenHeader } from '@/components/screen-header';
import { SectionHeader } from '@/components/section-header';
import { StatCard } from '@/components/stat-card';
import { EmptyState } from '@/components/empty-state';
import { formatFocusedDuration, formatLongDate, formatTimestamp } from '@/lib/date';
import { useTheme } from '@/theme';
import type { TaskStatus } from '@/types';

import { RecentSessionRow } from '@/features/today/recent-session-row';
import { canArchiveTask, canCompleteTask, canEditTask, canReopenTask, canStartFocusForTask, taskStatusLabel } from './domain/task';
import { CompletionCard } from './components/completion-card';
import { useTaskDetailsData } from './hooks/use-task-details-data';
import { useTaskService } from './hooks/use-task-service';
import type { TaskCompletionService } from './services/completion-service';
import type { FocusSessionService } from '@/features/timer/services/focus-session-service';
import type { TaskService } from './services/task-service';

interface TaskDetailsScreenProps {
  taskId?: string;
  taskService?: TaskService | null;
  focusService?: FocusSessionService | null;
  completionService?: TaskCompletionService | null;
}

function statusColor(status: TaskStatus, theme: ReturnType<typeof useTheme>): string {
  if (status === 'completed') return theme.colors.accent;
  if (status === 'archived') return theme.colors.textSecondary;
  return theme.colors.primary;
}

export function TaskDetailsScreen({
  taskId,
  taskService: taskServiceOverride,
  focusService,
  completionService,
}: TaskDetailsScreenProps) {
  const router = useRouter();
  const theme = useTheme();
  const taskService = useTaskService(taskServiceOverride ?? null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [actionError, setActionError] = useState<string | null>(null);
  const [acting, setActing] = useState(false);

  const { task, focusSummary, completions, loading, error } = useTaskDetailsData({
    taskId,
    refreshKey,
    taskService: taskServiceOverride,
    focusService,
    completionService,
  });

  const refresh = () => setRefreshKey((key) => key + 1);

  const runTaskAction = async (action: (service: TaskService) => Promise<unknown>) => {
    if (acting || !taskService) {
      return;
    }
    const service = taskService;
    setActing(true);
    setActionError(null);
    try {
      await action(service);
      refresh();
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'The task could not be updated.');
    } finally {
      setActing(false);
    }
  };

  const confirmArchive = () => {
    Alert.alert('Archive task?', 'Archived tasks keep their history but leave your active list.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Archive',
        style: 'destructive',
        onPress: () => {
          if (task) {
            void runTaskAction((service) => service.archiveTask(task.id));
          }
        },
      },
    ]);
  };

  if (loading) {
    return (
      <ScreenContainer contentContainerStyle={styles.center}>
        <ActivityIndicator color={theme.colors.primary} size="large" />
      </ScreenContainer>
    );
  }

  if (!task) {
    return (
      <ScreenContainer contentContainerStyle={styles.center}>
        <EmptyState
          body={error ?? 'This task may have been removed.'}
          title="Task unavailable"
        />
      </ScreenContainer>
    );
  }

  const canStart = canStartFocusForTask(task.status);
  const recentSessions = focusSummary.sessions.slice(0, 5);

  return (
    <ScreenContainer>
      <ScreenHeader subtitle={`Created ${formatLongDate(new Date(task.createdAt))}`} title={task.title} />

      <View style={styles.statusRow}>
        <View
          style={[
            styles.statusBadge,
            {
              backgroundColor: theme.colors.primarySoft,
              borderRadius: theme.radius.full,
              paddingHorizontal: theme.spacing.md,
              paddingVertical: theme.spacing.xs,
            },
          ]}>
          <Text style={[theme.typography.label, { color: statusColor(task.status, theme) }]}>
            {taskStatusLabel(task.status)}
          </Text>
        </View>
        {task.updatedAt !== task.createdAt ? (
          <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
            Updated {formatTimestamp(task.updatedAt)}
          </Text>
        ) : null}
      </View>

      {task.description ? (
        <Text style={[theme.typography.body, { color: theme.colors.text }]}>{task.description}</Text>
      ) : (
        <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
          No description.
        </Text>
      )}

      <View style={styles.statsGrid}>
        <StatCard label="Focused time" value={formatFocusedDuration(focusSummary.focusedMs)} />
        <StatCard label="Focus sessions" value={String(focusSummary.sessionCount)} />
        <StatCard label="Completions" value={String(completions.length)} />
      </View>

      {error || actionError ? (
        <Text style={[theme.typography.body, { color: theme.colors.textSecondary }]}>
          {actionError ?? error}
        </Text>
      ) : null}

      {!canStart ? (
        <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
          {task.status === 'archived'
            ? 'This task is archived. Reopen it before starting a focus session.'
            : 'This task is completed. Reopen it before starting a new focus session.'}
        </Text>
      ) : null}

      <View style={styles.actions}>
        <Button
          accessibilityLabel="Start focus session"
          disabled={!canStart || acting}
          onPress={() =>
            router.push({
              pathname: '/timer',
              params: { taskId: task.id, taskTitle: task.title },
            })
          }
          size="lg"
          testID="task-start-focus"
          title="Start Focus Session"
        />
        <View style={styles.secondaryActions}>
          {canEditTask(task.status) ? (
            <Button
              accessibilityLabel="Edit task"
              disabled={acting}
              onPress={() => router.push({ pathname: '/task/edit', params: { id: task.id } })}
              testID="task-edit"
              title="Edit"
              variant="secondary"
            />
          ) : null}
          {canCompleteTask(task.status) ? (
            <Button
              accessibilityLabel="Complete task"
              disabled={acting}
              onPress={() => router.push({ pathname: '/task/complete', params: { id: task.id } })}
              testID="task-complete"
              title="Complete"
              variant="secondary"
            />
          ) : null}
          {canReopenTask(task.status) ? (
            <Button
              accessibilityLabel="Reopen task"
              disabled={acting}
              loading={acting}
              onPress={() => void runTaskAction((service) => service.reopenTask(task.id))}
              testID="task-reopen"
              title="Reopen"
              variant="secondary"
            />
          ) : null}
          {canArchiveTask(task.status) ? (
            <Button
              accessibilityLabel="Archive task"
              disabled={acting}
              onPress={confirmArchive}
              testID="task-archive"
              title="Archive"
              variant="secondary"
            />
          ) : null}
        </View>
      </View>

      <SectionHeader title="Focus history" />
      <View
        style={[
          styles.card,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.border,
            borderRadius: theme.radius.lg,
            borderCurve: 'continuous',
            paddingHorizontal: theme.spacing.md,
          },
        ]}>
        {recentSessions.length === 0 ? (
          <EmptyState body="No focus sessions yet for this task." title="No sessions" />
        ) : (
          recentSessions.map((session) => (
            <RecentSessionRow key={session.id} session={session} />
          ))
        )}
      </View>

      <SectionHeader title="Completion history" />
      <View style={styles.completions}>
        {completions.length === 0 ? (
          <EmptyState
            body="Complete this task to save a note and optional photo proof."
            title="Not completed yet"
          />
        ) : (
          completions.map((completion) => (
            <CompletionCard completion={completion} key={completion.id} />
          ))
        )}
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'space-between',
  },
  statusBadge: {},
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  actions: {
    gap: 12,
  },
  secondaryActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  card: {
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 4,
  },
  completions: {
    gap: 12,
  },
});
