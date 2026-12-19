import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/theme';

interface SectionHeaderProps {
  title: string;
  actionLabel?: string;
  actionAccessibilityLabel?: string;
  onActionPress?: () => void;
}

export function SectionHeader({
  title,
  actionLabel,
  actionAccessibilityLabel,
  onActionPress,
}: SectionHeaderProps) {
  const theme = useTheme();

  return (
    <View style={[styles.container, { gap: theme.spacing.sm }]}>
      <Text accessibilityRole="header" style={[theme.typography.heading, { color: theme.colors.text }]}>
        {title}
      </Text>
      {actionLabel && onActionPress ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={actionAccessibilityLabel ?? actionLabel}
          onPress={onActionPress}
          style={({ pressed }) => [
            styles.action,
            { opacity: pressed ? 0.7 : 1, paddingHorizontal: theme.spacing.xs },
          ]}>
          <Text style={[theme.typography.label, { color: theme.colors.primary }]}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  action: {
    justifyContent: 'center',
    minHeight: 44,
  },
});
