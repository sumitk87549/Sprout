import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { EmptyState } from '@/components/empty-state';
import { ScreenContainer } from '@/components/screen-container';
import { SectionHeader } from '@/components/section-header';
import { StatCard } from '@/components/stat-card';
import { buildMonthGrid, formatMonthYear, getWeekdayLabels, shiftMonth } from '@/lib/calendar';
import { formatLongDate, isSameDay } from '@/lib/date';
import { useTheme } from '@/theme';

import { CalendarDayCell } from './calendar-day-cell';
import { getMockDayActivity } from './mock-data';

interface CalendarScreenProps {
  today?: Date;
}

export function CalendarScreen({ today }: CalendarScreenProps) {
  const theme = useTheme();
  const referenceDate = useMemo(() => today ?? new Date(), [today]);
  const [visibleMonth, setVisibleMonth] = useState(
    () => new Date(referenceDate.getFullYear(), referenceDate.getMonth(), 1),
  );
  const [selectedDate, setSelectedDate] = useState(referenceDate);

  const weeks = useMemo(
    () => buildMonthGrid(visibleMonth.getFullYear(), visibleMonth.getMonth(), referenceDate),
    [referenceDate, visibleMonth],
  );
  const selectedActivity = getMockDayActivity(selectedDate, referenceDate);

  const navigateMonth = (delta: number) => {
    const nextMonth = shiftMonth(visibleMonth, delta);
    const daysInNextMonth = new Date(
      nextMonth.getFullYear(),
      nextMonth.getMonth() + 1,
      0,
    ).getDate();

    setVisibleMonth(nextMonth);
    setSelectedDate(
      new Date(
        nextMonth.getFullYear(),
        nextMonth.getMonth(),
        Math.min(selectedDate.getDate(), daysInNextMonth),
      ),
    );
  };

  return (
    <ScreenContainer>
      <View style={styles.monthHeader}>
        <Pressable
          accessibilityLabel="Previous month"
          accessibilityRole="button"
          onPress={() => navigateMonth(-1)}
          style={({ pressed }) => [
            styles.monthButton,
            { opacity: pressed ? 0.6 : 1 },
          ]}
          testID="previous-month-button">
          <Text style={[theme.typography.title, { color: theme.colors.primary }]}>‹</Text>
        </Pressable>
        <Text
          accessibilityRole="header"
          style={[theme.typography.heading, { color: theme.colors.text }]}>
          {formatMonthYear(visibleMonth)}
        </Text>
        <Pressable
          accessibilityLabel="Next month"
          accessibilityRole="button"
          onPress={() => navigateMonth(1)}
          style={({ pressed }) => [
            styles.monthButton,
            { opacity: pressed ? 0.6 : 1 },
          ]}
          testID="next-month-button">
          <Text style={[theme.typography.title, { color: theme.colors.primary }]}>›</Text>
        </Pressable>
      </View>

      <View style={styles.weekdayRow}>
        {getWeekdayLabels().map((label) => (
          <Text
            key={label}
            style={[
              styles.weekdayLabel,
              theme.typography.caption,
              { color: theme.colors.textSecondary },
            ]}>
            {label}
          </Text>
        ))}
      </View>

      <View style={styles.grid}>
        {weeks.map((week) => (
          <View key={week[0]?.key ?? 'week'} style={styles.weekRow}>
            {week.map((day) => (
              <CalendarDayCell
                day={day}
                hasActivity={Boolean(getMockDayActivity(day.date, referenceDate))}
                isSelected={isSameDay(day.date, selectedDate)}
                key={day.key}
                onPress={() => setSelectedDate(day.date)}
              />
            ))}
          </View>
        ))}
      </View>

      <SectionHeader title={formatLongDate(selectedDate)} />

      {selectedActivity ? (
        <View style={styles.details}>
          <View style={styles.summaryRow}>
            <StatCard label="Focused time" value={`${selectedActivity.focusedMinutes} min`} />
            <StatCard label="Tasks completed" value={String(selectedActivity.completedTasks)} />
          </View>
          <View
            style={[
              styles.sessionList,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
                borderRadius: theme.radius.lg,
                borderCurve: 'continuous',
                gap: theme.spacing.sm,
                padding: theme.spacing.md,
              },
            ]}>
            {selectedActivity.sessions.map((session) => (
              <View key={session.id} style={styles.sessionRow}>
                <Text style={[theme.typography.bodyStrong, { color: theme.colors.text }]}>
                  {session.title}
                </Text>
                <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
                  {session.durationLabel} · {session.completedLabel}
                </Text>
              </View>
            ))}
          </View>
        </View>
      ) : (
        <EmptyState
          body="No focus sessions or task completions are recorded for this day."
          title="No activity"
        />
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  monthHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  monthButton: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    minWidth: 48,
  },
  weekdayRow: {
    flexDirection: 'row',
    gap: 4,
  },
  weekdayLabel: {
    flex: 1,
    textAlign: 'center',
  },
  grid: {
    gap: 4,
  },
  weekRow: {
    flexDirection: 'row',
    gap: 4,
  },
  details: {
    gap: 12,
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 12,
  },
  sessionList: {
    borderWidth: StyleSheet.hairlineWidth,
  },
  sessionRow: {
    gap: 2,
  },
});
