import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { useTheme } from '@/theme';

interface FocusTimerCardProps {
  taskTitle: string;
  durationLabel: string;
  sessionLabel: string;
  helperText?: string;
  previewLabel?: string;
  onPressPreview: () => void;
}

export function FocusTimerCard({
  taskTitle,
  durationLabel,
  sessionLabel,
  helperText,
  previewLabel = 'Preview Timer',
  onPressPreview,
}: FocusTimerCardProps) {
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
          boxShadow: theme.shadows.raised,
          gap: theme.spacing.md,
          padding: theme.spacing.lg,
        },
      ]}>
      <View style={styles.header}>
        <Text style={[theme.typography.caption, { color: theme.colors.primary }]}>
          {sessionLabel}
        </Text>
        <Text style={[theme.typography.metric, { color: theme.colors.primary }]}>
          {durationLabel}
        </Text>
        <Text style={[theme.typography.title, { color: theme.colors.text }]}>{taskTitle}</Text>
        {helperText ? (
          <Text style={[theme.typography.body, { color: theme.colors.textSecondary }]}>
            {helperText}
          </Text>
        ) : null}
      </View>
      <Button
        accessibilityLabel={previewLabel}
        onPress={onPressPreview}
        size="lg"
        testID="preview-timer-button"
        title={previewLabel}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: StyleSheet.hairlineWidth,
  },
  header: {
    gap: 4,
  },
});
