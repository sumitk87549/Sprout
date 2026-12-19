import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatFocusedDuration, formatTimestamp } from '@/lib/date';
import { useTheme } from '@/theme';

import type { ProfileRecentActivityItem } from './types';

function sessionStatusLabel(status: ProfileRecentActivityItem['sessionStatus']): string {
  if (status === 'running') return 'Running';
  if (status === 'paused') return 'Paused';
  return 'Saved';
}

function metaFor(item: ProfileRecentActivityItem): string {
  if (item.kind === 'focus_session') {
    return `${formatFocusedDuration(item.focusedMs ?? 0)} · ${formatTimestamp(item.occurredAt)} · ${sessionStatusLabel(item.sessionStatus)}`;
  }
  const parts = [formatTimestamp(item.occurredAt)];
  if (item.noteSnippet) parts.push(item.noteSnippet);
  if (item.attachmentCount && item.attachmentCount > 0) {
    parts.push(`${item.attachmentCount} photo${item.attachmentCount === 1 ? '' : 's'}`);
  }
  return parts.join(' · ');
}

export function ActivityRow({ item, onPress }: { item: ProfileRecentActivityItem; onPress?: () => void }) {
  const theme = useTheme();
  const content = (
    <View style={[styles.row, { gap: theme.spacing.md, paddingVertical: theme.spacing.sm }]}>
      <View style={[styles.dot, { backgroundColor: item.kind === 'completion' ? theme.colors.primary : theme.colors.accent, borderRadius: theme.radius.full, height: 10, width: 10 }]} />
      <View style={styles.textContainer}>
        <Text style={[theme.typography.bodyStrong, { color: theme.colors.text }]}>{item.title}</Text>
        <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>{metaFor(item)}</Text>
      </View>
    </View>
  );

  if (!onPress) return content;
  return (
    <Pressable accessibilityLabel={`${item.kind === 'completion' ? 'Completion' : 'Focus session'} for ${item.title}`} accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.75 : 1 })} testID={`profile-activity-${item.id}`}>
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { alignItems: 'center', flexDirection: 'row' },
  dot: { flexShrink: 0 },
  textContainer: { flex: 1, gap: 2 },
});
