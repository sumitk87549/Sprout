import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/theme';
import type { WeeklyActivityPoint } from './types';

interface WeeklyActivityChartProps {
  data: readonly WeeklyActivityPoint[];
}

export function WeeklyActivityChart({ data }: WeeklyActivityChartProps) {
  const theme = useTheme();
  const maxFocusedMs = Math.max(0, ...data.map((point) => point.focusedMs));

  return (
    <View accessibilityLabel="Weekly productivity chart" accessible style={[styles.container, { gap: theme.spacing.sm }]}>
      <View style={styles.chart}>
        {data.map((point) => (
          <View key={point.key} style={styles.column}>
            <View
              style={[
                styles.bar,
                {
                  backgroundColor: point.isToday ? theme.colors.accent : theme.colors.primary,
                  borderRadius: theme.radius.sm,
                  height: maxFocusedMs > 0 ? Math.max((point.focusedMs / maxFocusedMs) * 64, point.focusedMs > 0 ? 6 : 4) : 4,
                },
              ]}
            />
          </View>
        ))}
      </View>
      <View style={styles.labels}>
        {data.map((point) => (
          <View key={`${point.key}-label`} style={styles.labelColumn}>
            <Text style={[theme.typography.caption, { color: point.isToday ? theme.colors.primary : theme.colors.textSecondary, fontWeight: point.isToday ? '700' : '400' }]}>
              {point.label}
            </Text>
            {point.completionCount > 0 ? (
              <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
                +{point.completionCount}
              </Text>
            ) : null}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { width: '100%' },
  chart: { alignItems: 'flex-end', flexDirection: 'row', gap: 8, height: 96 },
  column: { alignItems: 'center', flex: 1, justifyContent: 'flex-end' },
  bar: { width: '70%', maxWidth: 28 },
  labels: { flexDirection: 'row', gap: 8 },
  labelColumn: { flex: 1, alignItems: 'center', gap: 1 },
});
