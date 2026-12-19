import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme';

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
}

export function ScreenHeader({ title, subtitle, eyebrow, children, style }: ScreenHeaderProps) {
  const theme = useTheme();

  return (
    <View style={[styles.container, { gap: theme.spacing.xs }, style]}>
      {eyebrow ? (
        <Text style={[theme.typography.caption, { color: theme.colors.primary }]}>{eyebrow}</Text>
      ) : null}
      <Text accessibilityRole="header" style={[theme.typography.largeTitle, { color: theme.colors.text }]}>
        {title}
      </Text>
      {subtitle ? (
        <Text style={[theme.typography.body, { color: theme.colors.textSecondary }]}>
          {subtitle}
        </Text>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'flex-start',
  },
});
