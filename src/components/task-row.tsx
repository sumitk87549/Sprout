import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/theme';
import type { TaskStatus } from '@/types';

interface TaskRowProps {
  title: string;
  status: TaskStatus;
  meta?: string;
  onPress?: () => void;
  testID?: string;
}

const statusLabels: Record<TaskStatus, string> = {
  todo: 'To do',
  'in-progress': 'In progress',
  completed: 'Completed',
};

export function TaskRow({ title, status, meta, onPress, testID }: TaskRowProps) {
  const theme = useTheme();
  const statusLabel = statusLabels[status];
  const indicatorColor =
    status === 'completed'
      ? theme.colors.accent
      : status === 'in-progress'
        ? theme.colors.primary
        : theme.colors.border;

  const content = (
    <View style={[styles.row, { gap: theme.spacing.md, paddingVertical: theme.spacing.sm }]}>
      <View
        style={[
          styles.indicator,
          {
            backgroundColor: indicatorColor,
            borderRadius: theme.radius.full,
            height: 10,
            width: 10,
          },
        ]}
      />
      <View style={styles.textContainer}>
        <Text
          style={[
            theme.typography.bodyStrong,
            {
              color: status === 'completed' ? theme.colors.textSecondary : theme.colors.text,
            },
          ]}>
          {title}
        </Text>
        {meta ? (
          <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
            {meta}
          </Text>
        ) : null}
      </View>
      <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
        {statusLabel}
      </Text>
    </View>
  );

  if (!onPress) {
    return <View testID={testID}>{content}</View>;
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${statusLabel}`}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    alignItems: 'center',
    flexDirection: 'row',
  },
  indicator: {
    flexShrink: 0,
  },
  textContainer: {
    flex: 1,
    gap: 2,
  },
});
