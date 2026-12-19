import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { Button } from '@/components/button';
import { ScreenContainer } from '@/components/screen-container';
import { TaskRow } from '@/components/task-row';
import { useTheme } from '@/theme';

import { timerPreview } from './mock-data';

export function TimerScreen() {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const timerSize = Math.min(width - theme.spacing.xl * 2, 280);

  return (
    <ScreenContainer contentContainerStyle={styles.content}>
      <TaskRow
        meta={timerPreview.selectedTaskMeta}
        status="in-progress"
        testID="timer-selected-task"
        title={timerPreview.selectedTaskTitle}
      />

      <View
        style={[
          styles.timerRing,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.primarySoft,
            borderRadius: theme.radius.full,
            borderWidth: 10,
            height: timerSize,
            width: timerSize,
          },
        ]}>
        <Text style={[theme.typography.display, { color: theme.colors.primary }]}>
          {timerPreview.timeLabel}
        </Text>
        <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
          {timerPreview.remainingLabel}
        </Text>
      </View>

      <Text style={[theme.typography.label, { color: theme.colors.primary, textAlign: 'center' }]}>
        {timerPreview.sessionLabel}
      </Text>

      <View style={styles.controls}>
        <Button
          accessibilityLabel="Start timer preview"
          disabled
          onPress={() => undefined}
          testID="timer-start-button"
          title="Start"
        />
        <Button
          accessibilityLabel="Pause timer preview"
          disabled
          onPress={() => undefined}
          style={styles.control}
          testID="timer-pause-button"
          title="Pause"
          variant="secondary"
        />
        <Button
          accessibilityLabel="Resume timer preview"
          disabled
          onPress={() => undefined}
          style={styles.control}
          testID="timer-resume-button"
          title="Resume"
          variant="secondary"
        />
        <Button
          accessibilityLabel="Stop timer preview"
          disabled
          onPress={() => undefined}
          style={styles.control}
          testID="timer-stop-button"
          title="Stop"
          variant="secondary"
        />
      </View>

      <Text style={[theme.typography.body, { color: theme.colors.textSecondary, textAlign: 'center' }]}>
        {timerPreview.notice}
      </Text>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    alignItems: 'center',
  },
  timerRing: {
    alignItems: 'center',
    borderCurve: 'continuous',
    justifyContent: 'center',
    gap: 4,
  },
  controls: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    width: '100%',
  },
  control: {
    flexBasis: '45%',
    flexGrow: 1,
  },
});
