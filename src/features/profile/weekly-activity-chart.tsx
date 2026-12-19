import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/theme';
import type { WeeklyActivityPoint } from './mock-data';

interface WeeklyActivityChartProps {
  data: readonly WeeklyActivityPoint[];
}

export function WeeklyActivityChart({ data }: WeeklyActivityChartProps) {
  const theme = useTheme();

  return (
    <View
      accessibilityLabel="Weekly productivity chart"
      accessible
      style={[styles.container, { gap: theme.spacing.sm }]}>
      <View style={styles.chart}>
        {data.map((point, index) => (
          <View key={`${point.label}-${index}`} style={styles.column}>
            <View
              style={[
                styles.bar,
                {
                  backgroundColor: theme.colors.primary,
                  borderRadius: theme.radius.sm,
                  height: Math.max(point.value * 72, 4),
                },
              ]}
            />
          </View>
        ))}
      </View>
      <View style={styles.labels}>
        {data.map((point, index) => (
          <Text
            key={`${point.label}-${index}`}
            style={[
              styles.dayLabel,
              theme.typography.caption,
              { color: theme.colors.textSecondary },
            ]}
          >
            {point.label}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  chart: {
    alignItems: 'flex-end',
    flexDirection: 'row',
    gap: 8,
    height: 96,
  },
  column: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'flex-end',
  },
  bar: {
    width: '70%',
    maxWidth: 28,
  },
  labels: {
    flexDirection: 'row',
    gap: 8,
  },
  dayLabel: {
    flex: 1,
    textAlign: 'center',
  },
});
