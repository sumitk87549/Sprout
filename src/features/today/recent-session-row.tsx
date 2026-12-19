import { StyleSheet, Text, View } from 'react-native';

import { formatFocusedDuration } from '@/lib/date';
import { useTheme } from '@/theme';
import type { FocusSessionRecord } from '@/types';

import { getFocusSessionElapsedMs } from '@/features/timer/domain/focus-session';

interface RecentSessionRowProps {
  session: FocusSessionRecord;
  now?: Date;
}

function sessionStatusLabel(status: FocusSessionRecord['status']): string {
  if (status === 'running') return 'Running';
  if (status === 'paused') return 'Paused';
  return 'Saved';
}

export function RecentSessionRow({ session, now = new Date() }: RecentSessionRowProps) {
  const theme = useTheme();
  const elapsedMs = getFocusSessionElapsedMs(session, now.getTime());

  return (
    <View style={[styles.row, { gap: theme.spacing.md, paddingVertical: theme.spacing.sm }]}>
      <View
        style={[
          styles.indicator,
          {
            backgroundColor:
              session.status === 'stopped' ? theme.colors.border : theme.colors.primary,
            borderRadius: theme.radius.full,
            height: 10,
            width: 10,
          },
        ]}
      />
      <View style={styles.textContainer}>
        <Text style={[theme.typography.bodyStrong, { color: theme.colors.text }]}>
          {session.taskTitle}
        </Text>
        <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
          {formatFocusedDuration(elapsedMs)} · {sessionStatusLabel(session.status)}
        </Text>
      </View>
    </View>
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
