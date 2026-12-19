import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/theme';
import { taskStatusLabel } from '@/features/tasks/domain/task';
import type { TaskStatus } from '@/types';

interface TaskRowProps {
  title: string;
  status: TaskStatus;
  meta?: string;
  onPress?: () => void;
  actionLabel?: string;
  actionAccessibilityLabel?: string;
  onActionPress?: () => void;
  actionTestID?: string;
  testID?: string;
}

function indicatorColor(status: TaskStatus, theme: ReturnType<typeof useTheme>): string {
  if (status === 'completed') return theme.colors.accent;
  if (status === 'archived') return theme.colors.border;
  return theme.colors.primary;
}

export function TaskRow({
  title,
  status,
  meta,
  onPress,
  actionLabel,
  actionAccessibilityLabel,
  onActionPress,
  actionTestID,
  testID,
}: TaskRowProps) {
  const theme = useTheme();
  const statusLabel = taskStatusLabel(status);
  const muted = status !== 'open';

  const text = (
    <View style={styles.textContainer}>
      <Text
        style={[
          theme.typography.bodyStrong,
          { color: muted ? theme.colors.textSecondary : theme.colors.text },
        ]}>
        {title}
      </Text>
      {meta ? (
        <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
          {meta}
        </Text>
      ) : null}
    </View>
  );

  const main = onPress ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${statusLabel}`}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [styles.main, { opacity: pressed ? 0.7 : 1 }]}>
      <View
        style={[
          styles.indicator,
          {
            backgroundColor: indicatorColor(status, theme),
            borderRadius: theme.radius.full,
            height: 10,
            width: 10,
          },
        ]}
      />
      {text}
    </Pressable>
  ) : (
    <View style={styles.main} testID={testID}>
      <View
        style={[
          styles.indicator,
          {
            backgroundColor: indicatorColor(status, theme),
            borderRadius: theme.radius.full,
            height: 10,
            width: 10,
          },
        ]}
      />
      {text}
    </View>
  );

  return (
    <View style={[styles.row, { gap: theme.spacing.sm, paddingVertical: theme.spacing.sm }]}>
      {main}
      {actionLabel && onActionPress ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={actionAccessibilityLabel ?? actionLabel}
          onPress={onActionPress}
          testID={actionTestID}
          style={({ pressed }) => [
            styles.action,
            {
              borderColor: theme.colors.border,
              borderRadius: theme.radius.md,
              borderCurve: 'continuous',
              opacity: pressed ? 0.7 : 1,
              paddingHorizontal: theme.spacing.sm,
            },
          ]}>
          <Text style={[theme.typography.label, { color: theme.colors.primary }]}>
            {actionLabel}
          </Text>
        </Pressable>
      ) : (
        <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
          {statusLabel}
        </Text>
      )}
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
  action: {
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    justifyContent: 'center',
    minHeight: 36,
  },
});
