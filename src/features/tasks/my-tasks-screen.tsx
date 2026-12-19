import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { EmptyState } from '@/components/empty-state';
import { ScreenContainer } from '@/components/screen-container';
import { ScreenHeader } from '@/components/screen-header';
import { useTheme } from '@/theme';
import type { TaskStatus } from '@/types';

import { ManagedTaskRow } from './components/managed-task-row';
import { useMyTasksData, type MyTaskListItem } from './hooks/use-my-tasks-data';
import { useTaskService } from './hooks/use-task-service';
import type { FocusSessionService } from '@/features/timer/services/focus-session-service';
import type { TaskService } from './services/task-service';

interface MyTasksScreenProps {
  taskService?: TaskService | null;
  focusService?: FocusSessionService | null;
}

const FILTERS: TaskStatus[] = ['open', 'completed', 'archived'];

const FILTER_LABELS: Record<TaskStatus, string> = {
  open: 'Active',
  completed: 'Completed',
  archived: 'Archived',
};

const EMPTY_COPY: Record<TaskStatus, { title: string; body: string }> = {
  open: {
    title: 'No active tasks',
    body: 'Create a task from Today to start focusing.',
  },
  completed: {
    title: 'No completed tasks',
    body: 'Completed tasks and their history will appear here.',
  },
  archived: {
    title: 'No archived tasks',
    body: 'Archived tasks keep their history and can be restored here.',
  },
};

function toErrorMessage(cause: unknown): string {
  if (cause instanceof Error && cause.message) {
    return cause.message;
  }
  return 'The task could not be updated.';
}

export function MyTasksScreen({
  taskService: taskServiceOverride,
  focusService,
}: MyTasksScreenProps) {
  const router = useRouter();
  const theme = useTheme();
  const taskService = useTaskService(taskServiceOverride ?? null);
  const [filter, setFilter] = useState<TaskStatus>('open');
  const [refreshKey, setRefreshKey] = useState(0);
  const [actingTaskId, setActingTaskId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const { items, loading, error } = useMyTasksData({
    status: filter,
    refreshKey,
    taskService: taskServiceOverride,
    focusService,
  });

  const openTaskDetails = (taskId: string) => {
    router.push({ pathname: '/task/details', params: { id: taskId } });
  };

  const runTaskAction = async (item: MyTaskListItem) => {
    if (actingTaskId || !taskService) {
      return;
    }
    setActingTaskId(item.task.id);
    setActionError(null);
    try {
      await taskService.reopenTask(item.task.id);
      setRefreshKey((key) => key + 1);
    } catch (cause) {
      setActionError(toErrorMessage(cause));
    } finally {
      setActingTaskId(null);
    }
  };

  const actionFor = (item: MyTaskListItem) => {
    if (item.task.status === 'archived') {
      return {
        label: 'Restore',
        accessibilityLabel: `Restore ${item.task.title}`,
        testID: `my-tasks-restore-${item.task.id}`,
      };
    }
    if (item.task.status === 'completed') {
      return {
        label: 'Reopen',
        accessibilityLabel: `Reopen ${item.task.title}`,
        testID: `my-tasks-reopen-${item.task.id}`,
      };
    }
    return null;
  };

  return (
    <ScreenContainer>
      <ScreenHeader
        subtitle="Review active, completed, and archived tasks."
        title="My Tasks"
      />

      <View
        accessibilityRole="tablist"
        style={[styles.filters, { gap: theme.spacing.sm }]}>
        {FILTERS.map((status) => {
          const selected = filter === status;
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected }}
              key={status}
              onPress={() => setFilter(status)}
              testID={`my-tasks-filter-${status}`}
              style={({ pressed }) => [
                styles.filter,
                {
                  backgroundColor: selected ? theme.colors.primarySoft : theme.colors.surface,
                  borderColor: selected ? theme.colors.primary : theme.colors.border,
                  borderRadius: theme.radius.full,
                  borderCurve: 'continuous',
                  opacity: pressed ? 0.7 : 1,
                  paddingHorizontal: theme.spacing.md,
                },
              ]}>
              <Text
                style={[
                  theme.typography.label,
                  { color: selected ? theme.colors.primary : theme.colors.textSecondary },
                ]}>
                {FILTER_LABELS[status]}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {actionError || error ? (
        <Text style={[theme.typography.body, { color: theme.colors.textSecondary }]}>
          {actionError ?? error}
        </Text>
      ) : null}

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
        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator color={theme.colors.primary} />
          </View>
        ) : items.length === 0 ? (
          <EmptyState
            body={error ?? EMPTY_COPY[filter].body}
            title={error ? 'Tasks unavailable' : EMPTY_COPY[filter].title}
          />
        ) : (
          items.map((item) => {
            const action = actionFor(item);
            return (
              <ManagedTaskRow
                actionAccessibilityLabel={action?.accessibilityLabel}
                actionDisabled={actingTaskId === item.task.id}
                actionLabel={action?.label}
                actionTestID={action?.testID}
                item={item}
                key={item.task.id}
                onActionPress={action ? () => void runTaskAction(item) : undefined}
                onPress={() => openTaskDetails(item.task.id)}
                testID={`my-tasks-task-${item.task.id}`}
              />
            );
          })
        )}
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  filters: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  filter: {
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    justifyContent: 'center',
    minHeight: 40,
  },
  list: {
    borderWidth: StyleSheet.hairlineWidth,
    gap: 4,
    paddingVertical: 4,
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 96,
  },
});
