import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { CalendarActivityCounts } from './services/calendar-service';
import type { CalendarDay } from '@/lib/calendar';
import { formatLongDate } from '@/lib/date';
import { useTheme } from '@/theme';

interface CalendarDayCellProps {
  day: CalendarDay;
  activity?: CalendarActivityCounts;
  isSelected: boolean;
  onPress: () => void;
}

function activityDescription(activity: CalendarActivityCounts | undefined): string {
  if (!activity) {
    return '';
  }
  const parts: string[] = [];
  if (activity.plannedTasks > 0) {
    parts.push(`${activity.plannedTasks} planned task${activity.plannedTasks === 1 ? '' : 's'}`);
  }
  if (activity.focusSessions > 0) {
    parts.push(`${activity.focusSessions} focus session${activity.focusSessions === 1 ? '' : 's'}`);
  }
  if (activity.completions > 0) {
    parts.push(`${activity.completions} completion${activity.completions === 1 ? '' : 's'}`);
  }
  return parts.length > 0 ? `, ${parts.join(', ')}` : '';
}

export function CalendarDayCell({ day, activity, isSelected, onPress }: CalendarDayCellProps) {
  const theme = useTheme();
  const accessibilityLabel = `${formatLongDate(day.date)}${activityDescription(
    activity,
  )}${isSelected ? ', selected' : ''}`;
  const markers = activity
    ? [
        activity.plannedTasks > 0 ? theme.colors.primary : null,
        activity.focusSessions > 0 ? theme.colors.accent : null,
        activity.completions > 0 ? theme.colors.textSecondary : null,
      ].filter((color): color is string => color !== null)
    : [];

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
          borderCurve: 'continuous',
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
      {markers.length > 0 ? (
        <View style={styles.markers}>
          {markers.map((color, index) => (
            <View
              key={`${day.key}-marker-${index}`}
              style={[
                styles.activityDot,
                {
                  backgroundColor: color,
                  borderRadius: theme.radius.full,
                  height: 6,
                  width: 6,
                },
              ]}
            />
          ))}
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cell: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    minHeight: 52,
  },
  markers: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 2,
    justifyContent: 'center',
    minHeight: 6,
  },
  activityDot: {
    flexShrink: 0,
  },
});
