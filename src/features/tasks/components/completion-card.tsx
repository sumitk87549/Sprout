import { StyleSheet, Text, View } from 'react-native';

import { formatTimestamp } from '@/lib/date';
import { useTheme } from '@/theme';
import type { TaskCompletionRecord } from '@/types';

import { AttachmentImage } from './attachment-image';

interface CompletionCardProps {
  completion: TaskCompletionRecord;
}

export function CompletionCard({ completion }: CompletionCardProps) {
  const theme = useTheme();

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.border,
          borderRadius: theme.radius.lg,
          borderCurve: 'continuous',
          gap: theme.spacing.sm,
          padding: theme.spacing.md,
        },
      ]}>
      <View style={styles.header}>
        <Text style={[theme.typography.label, { color: theme.colors.primary }]}>
          Completed {formatTimestamp(completion.completedAt)}
        </Text>
        <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
          {completion.taskTitleSnapshot}
        </Text>
      </View>

      {completion.note ? (
        <Text style={[theme.typography.body, { color: theme.colors.text }]}>
          {completion.note}
        </Text>
      ) : (
        <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
          No note added.
        </Text>
      )}

      {completion.attachments.length > 0 ? (
        <View style={styles.attachments}>
          {completion.attachments.map((attachment) => (
            <AttachmentImage
              accessibilityLabel={attachment.originalFilename ?? 'Completion photo'}
              key={attachment.id}
              testID={`completion-attachment-${attachment.id}`}
              uri={attachment.localUri}
            />
          ))}
        </View>
      ) : (
        <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
          No photos attached.
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: StyleSheet.hairlineWidth,
  },
  header: {
    gap: 2,
  },
  attachments: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
});
