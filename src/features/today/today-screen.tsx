import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { EmptyState } from '@/components/empty-state';
import { FocusTimerCard } from '@/components/focus-timer-card';
import { ScreenContainer } from '@/components/screen-container';
import { ScreenHeader } from '@/components/screen-header';
import { SectionHeader } from '@/components/section-header';
import { SproutLogo } from '@/components/sprout-logo';
import { StatCard } from '@/components/stat-card';
import { TaskRow } from '@/components/task-row';
import { formatLongDate, getGreeting } from '@/lib/date';
import { focusSessionPreview, todaySummary, todayTasks } from '@/features/today/mock-data';
import { useTheme } from '@/theme';

interface TodayScreenProps {
  now?: Date;
}

export function TodayScreen({ now = new Date() }: TodayScreenProps) {
  const router = useRouter();
  const theme = useTheme();
  const openTimerPreview = () => router.push('/timer');

  return (
    <ScreenContainer>
      <View style={styles.brandRow}>
        <SproutLogo
          backgroundColor={theme.colors.primarySoft}
          color={theme.colors.primary}
          size={44}
        />
        <View style={styles.brandText}>
          <Text style={[theme.typography.bodyStrong, { color: theme.colors.text }]}>Sprout</Text>
          <Text style={[theme.typography.caption, { color: theme.colors.primary }]}>
            Focus. Complete. Grow.
          </Text>
        </View>
      </View>

      <ScreenHeader subtitle={formatLongDate(now)} title={getGreeting(now)} />

      <View style={styles.statsGrid}>
        <StatCard label="Focused time" value={todaySummary.focusedTimeLabel} />
        <StatCard label="Tasks completed" value={String(todaySummary.completedTasks)} />
        <StatCard
          helper={`of ${todaySummary.plannedTasks} planned`}
          label="Focus sessions"
          value={String(todaySummary.focusSessions)}
        />
      </View>

      <FocusTimerCard
        durationLabel={focusSessionPreview.durationLabel}
        helperText={focusSessionPreview.helperText}
        onPressPreview={openTimerPreview}
        sessionLabel={focusSessionPreview.sessionLabel}
        taskTitle={focusSessionPreview.taskTitle}
      />

      <SectionHeader
        actionAccessibilityLabel="Open timer preview"
        actionLabel="Timer preview"
        onActionPress={openTimerPreview}
        title="Today's tasks"
      />

      <View
        style={[
          styles.taskList,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.border,
            borderRadius: theme.radius.lg,
            borderCurve: 'continuous',
            paddingHorizontal: theme.spacing.md,
          },
        ]}>
        {todayTasks.length === 0 ? (
          <EmptyState
            body="Add a task to start your first focus session."
            title="No tasks yet"
          />
        ) : (
          todayTasks.map((task) => (
            <TaskRow
              key={task.id}
              meta={task.meta}
              status={task.status}
              testID={`today-task-${task.id}`}
              title={task.title}
            />
          ))
        )}
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  brandRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
  },
  brandText: {
    gap: 2,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  taskList: {
    borderWidth: StyleSheet.hairlineWidth,
    gap: 4,
    paddingVertical: 4,
  },
});
