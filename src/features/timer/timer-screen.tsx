import { useWindowDimensions, Alert, ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { ScreenContainer } from '@/components/screen-container';
import { formatElapsedMs } from '@/lib/date';
import { useTheme } from '@/theme';

import { useFocusSessionController } from './hooks/use-focus-session-controller';
import { useFocusSessionService } from './hooks/use-focus-session-service';
import type { FocusSessionService } from './services/focus-session-service';
import type { TimerClock } from './domain/focus-session';
import { useTaskRecord } from '@/features/tasks/hooks/use-task-record';
import { canStartFocusForTask, taskStatusLabel } from '@/features/tasks/domain/task';
import type { TaskService } from '@/features/tasks/services/task-service';

interface TimerScreenProps {
  taskId?: string | null;
  taskTitle?: string;
  service?: FocusSessionService;
  taskService?: TaskService | null;
  clock?: TimerClock;
}

function stateLabel(state: ReturnType<typeof useFocusSessionController>['state']): string {
  switch (state) {
    case 'running':
      return 'Running';
    case 'paused':
      return 'Paused';
    case 'stopped':
      return 'Session saved';
    default:
      return 'Ready';
  }
}

export function TimerScreen({
  taskId = null,
  taskTitle = '',
  service,
  taskService,
  clock,
}: TimerScreenProps) {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const databaseService = useFocusSessionService(service);
  const { task: selectedTaskRecord, loading: selectedTaskLoading, serviceAvailable: taskServiceAvailable } =
    useTaskRecord({ taskId, service: taskService ?? null });
  const canStartTask = !taskId
    ? true
    : !taskServiceAvailable || selectedTaskRecord === null
      ? false
      : canStartFocusForTask(selectedTaskRecord.status);
  const controller = useFocusSessionController({
    service: databaseService,
    clock,
    taskId,
    taskTitle,
    canStartTask,
  });

  const timerSize = Math.min(width - theme.spacing.xl * 2, 280);
  const busy = controller.pendingAction !== null;
  const loading = controller.loading || busy;
  const displayTaskTitle = controller.session?.taskTitle ?? selectedTaskRecord?.title ?? taskTitle.trim();
  const currentStateLabel = stateLabel(controller.state);
  const taskGateMessage =
    taskId && taskServiceAvailable && !selectedTaskLoading && selectedTaskRecord
      ? canStartFocusForTask(selectedTaskRecord.status)
        ? null
        : `This task is ${taskStatusLabel(selectedTaskRecord.status).toLowerCase()}. Reopen it before starting a new focus session.`
      : null;

  const confirmStop = () => {
    Alert.alert('Stop focus session?', 'This saves the session to your local history.', [
      { text: 'Keep going', style: 'cancel' },
      {
        text: 'Stop session',
        style: 'destructive',
        onPress: () => {
          void controller.stop();
        },
      },
    ]);
  };

  return (
    <ScreenContainer contentContainerStyle={styles.content}>
      <View
        style={[
          styles.taskCard,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.border,
            borderRadius: theme.radius.lg,
            borderCurve: 'continuous',
            gap: theme.spacing.xs,
            padding: theme.spacing.lg,
            width: '100%',
          },
        ]}>
        <Text style={[theme.typography.caption, { color: theme.colors.primary }]}>
          Focus session · count-up
        </Text>
        <Text style={[theme.typography.title, { color: theme.colors.text }]}>
          {displayTaskTitle || 'No task selected'}
        </Text>
        <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
          {currentStateLabel} · saved locally
        </Text>
        {taskGateMessage ? (
          <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
            {taskGateMessage}
          </Text>
        ) : null}
      </View>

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
        {controller.loading ? (
          <ActivityIndicator color={theme.colors.primary} size="large" />
        ) : (
          <>
            <Text style={[theme.typography.display, { color: theme.colors.primary }]}>
              {formatElapsedMs(controller.elapsedMs)}
            </Text>
            <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
              {controller.state === 'stopped' ? 'Final elapsed' : 'Elapsed'}
            </Text>
          </>
        )}
      </View>

      <View style={styles.controls}>
        <Button
          accessibilityLabel="Start focus session"
          disabled={loading || !controller.canStart}
          onPress={() => void controller.start()}
          testID="timer-start-button"
          title="Start"
        />
        <Button
          accessibilityLabel="Pause focus session"
          disabled={loading || controller.state !== 'running'}
          onPress={() => void controller.pause()}
          style={styles.control}
          testID="timer-pause-button"
          title="Pause"
          variant="secondary"
        />
        <Button
          accessibilityLabel="Resume focus session"
          disabled={loading || controller.state !== 'paused'}
          onPress={() => void controller.resume()}
          style={styles.control}
          testID="timer-resume-button"
          title="Resume"
          variant="secondary"
        />
        <Button
          accessibilityLabel="Stop focus session"
          disabled={
            loading || (controller.state !== 'running' && controller.state !== 'paused')
          }
          onPress={confirmStop}
          style={styles.control}
          testID="timer-stop-button"
          title="Stop"
          variant="secondary"
        />
      </View>

      {controller.state === 'stopped' ? (
        <Text
          style={[
            theme.typography.label,
            { color: theme.colors.primary, textAlign: 'center' },
          ]}>
          Session saved · {formatElapsedMs(controller.elapsedMs)}
        </Text>
      ) : null}

      {controller.error ? (
        <Text style={[theme.typography.body, { color: theme.colors.textSecondary, textAlign: 'center' }]}>
          {controller.error}
        </Text>
      ) : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    alignItems: 'center',
  },
  taskCard: {
    alignItems: 'flex-start',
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
