import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme';

interface StatCardProps {
  label: string;
  value: string;
  helper?: string;
  style?: StyleProp<ViewStyle>;
}

export function StatCard({ label, value, helper, style }: StatCardProps) {
  const theme = useTheme();

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.border,
          borderRadius: theme.radius.md,
          borderCurve: 'continuous',
          boxShadow: theme.shadows.card,
          gap: theme.spacing.xs,
          padding: theme.spacing.md,
        },
        style,
      ]}>
      <Text style={[theme.typography.title, { color: theme.colors.primary }]}>{value}</Text>
      <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>{label}</Text>
      {helper ? (
        <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
          {helper}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexGrow: 1,
    minWidth: 96,
    borderWidth: StyleSheet.hairlineWidth,
  },
});
