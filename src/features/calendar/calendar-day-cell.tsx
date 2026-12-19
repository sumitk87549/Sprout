import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { CalendarDay } from '@/lib/calendar';
import { formatLongDate } from '@/lib/date';
import { useTheme } from '@/theme';

interface CalendarDayCellProps {
  day: CalendarDay;
  hasActivity: boolean;
  isSelected: boolean;
  onPress: () => void;
}

export function CalendarDayCell({ day, hasActivity, isSelected, onPress }: CalendarDayCellProps) {
  const theme = useTheme();
  const accessibilityLabel = `${formatLongDate(day.date)}${
    hasActivity ? ', activity' : ''
  }${isSelected ? ', selected' : ''}`;

  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      accessibilityState={{ selected: isSelected }}
      onPress={onPress}
      testID={`calendar-day-${day.key}`}
      style={({ pressed }) => [
        styles.cell,
        {
          backgroundColor: isSelected ? theme.colors.primarySoft : 'transparent',
          borderColor: isSelected || day.isToday ? theme.colors.primary : theme.colors.border,
          borderRadius: theme.radius.md,
          borderWidth: isSelected ? 2 : StyleSheet.hairlineWidth,
          gap: 2,
          opacity: pressed ? 0.75 : 1,
        },
      ]}>
      <Text
        style={[
          theme.typography.label,
          {
            color: day.isCurrentMonth ? theme.colors.text : theme.colors.textSecondary,
          },
        ]}>
        {day.dayOfMonth}
      </Text>
      {hasActivity ? (
        <View
          style={[
            styles.activityDot,
            {
              backgroundColor: theme.colors.accent,
              borderRadius: theme.radius.full,
              height: 6,
              width: 6,
            },
          ]}
        />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cell: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    minHeight: 48,
  },
  activityDot: {
    flexShrink: 0,
  },
});
