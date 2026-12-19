import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatFocusedDuration, formatTimestamp } from '@/lib/date';
import { useTheme } from '@/theme';
import type { TaskStatus } from '@/types';

import { taskStatusLabel } from '../domain/task';
import type { MyTaskListItem } from '../hooks/use-my-tasks-data';

interface ManagedTaskRowProps {
  item: MyTaskListItem;
  onPress: () => void;
  actionLabel?: string;
  actionAccessibilityLabel?: string;
  onActionPress?: () => void;
  actionDisabled?: boolean;
  actionTestID?: string;
  testID?: string;
}

function indicatorColor(status: TaskStatus, theme: ReturnType<typeof useTheme>): string {
  if (status === 'completed') return theme.colors.accent;
  if (status === 'archived') return theme.colors.border;
  return theme.colors.primary;
}

function sessionLabel(count: number): string {
  return `${count} ${count === 1 ? 'session' : 'sessions'}`;
}

export function ManagedTaskRow({
  item,
  onPress,
  actionLabel,
  actionAccessibilityLabel,
  onActionPress,
  actionDisabled = false,
  actionTestID,
  testID,
}: ManagedTaskRowProps) {
  const theme = useTheme();
  const { task, focusedMs, sessionCount } = item;
  const statusLabel = taskStatusLabel(task.status);

  return (
    <View style={[styles.row, { gap: theme.spacing.sm, paddingVertical: theme.spacing.sm }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${task.title}, ${statusLabel}`}
        onPress={onPress}
        testID={testID}
        style={({ pressed }) => [styles.main, { opacity: pressed ? 0.7 : 1 }]}>
        <View
          style={[
            styles.indicator,
            {
              backgroundColor: indicatorColor(task.status, theme),
              borderRadius: theme.radius.full,
              height: 10,
              width: 10,
            },
          ]}
        />
        <View style={styles.textContainer}>
          <View style={styles.titleRow}>
            <Text
              numberOfLines={1}
              style={[
                theme.typography.bodyStrong,
                styles.title,
                { color: theme.colors.text },
              ]}>
              {task.title}
            </Text>
            <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
              {statusLabel}
            </Text>
          </View>
          {task.description ? (
            <Text
              numberOfLines={2}
              style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
              {task.description}
            </Text>
          ) : null}
          <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
            Created {formatTimestamp(task.createdAt)}
          </Text>
          <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
            {formatFocusedDuration(focusedMs)} focused · {sessionLabel(sessionCount)}
          </Text>
        </View>
      </Pressable>
      {actionLabel && onActionPress ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={actionAccessibilityLabel ?? actionLabel}
          accessibilityState={{ disabled: actionDisabled }}
          disabled={actionDisabled}
          onPress={onActionPress}
          testID={actionTestID}
          style={({ pressed }) => [
            styles.action,
            {
              borderColor: theme.colors.border,
              borderRadius: theme.radius.md,
              borderCurve: 'continuous',
              opacity: actionDisabled ? 0.45 : pressed ? 0.7 : 1,
              paddingHorizontal: theme.spacing.sm,
            },
          ]}>
          <Text style={[theme.typography.label, { color: theme.colors.primary }]}>
            {actionLabel}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    alignItems: 'center',
    flexDirection: 'row',
  },
  main: {
    alignItems: 'center',
    flex: 1,
    flexDirection: 'row',
    gap: 12,
    minHeight: 44,
  },
  indicator: {
    flexShrink: 0,
  },
  textContainer: {
    flex: 1,
    gap: 2,
  },
  titleRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'space-between',
  },
  title: {
    flexShrink: 1,
  },
  action: {
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    justifyContent: 'center',
    minHeight: 36,
  },
});
