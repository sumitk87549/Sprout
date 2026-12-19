import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';

import { Button } from '@/components/button';
import { ScreenContainer } from '@/components/screen-container';
import { ScreenHeader } from '@/components/screen-header';
import { isDateKey } from '@/lib/date';
import { useTheme } from '@/theme';
import type { TaskRecord } from '@/types';

import { ScheduleDateField } from './components/schedule-date-field';
import {
  MAX_TASK_DESCRIPTION_LENGTH,
  MAX_TASK_TITLE_LENGTH,
} from './domain/task';
import { useTaskService } from './hooks/use-task-service';
import type { TaskService } from './services/task-service';

interface TaskFormScreenProps {
  mode: 'create' | 'edit';
  taskId?: string;
  initialScheduledDate?: string | null;
  taskService?: TaskService | null;
}

function toErrorMessage(cause: unknown, fallback: string): string {
  if (cause instanceof Error && cause.message) {
    return cause.message;
  }
  return fallback;
}

export function TaskFormScreen({
  mode,
  taskId,
  initialScheduledDate,
  taskService: taskServiceOverride,
}: TaskFormScreenProps) {
  const router = useRouter();
  const theme = useTheme();
  const service = useTaskService(taskServiceOverride ?? null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [scheduledDate, setScheduledDate] = useState<string | null>(() =>
    initialScheduledDate && isDateKey(initialScheduledDate) ? initialScheduledDate : null,
  );
  const [loadingTask, setLoadingTask] = useState(mode === 'edit' && Boolean(taskId));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (mode !== 'edit' || !taskId || !service) {
      return;
    }

    const load = async () => {
      try {
        const task: TaskRecord | null = await service.getTask(taskId);
        if (cancelled) {
          return;
        }
        if (!task) {
          setError('The task could not be found.');
          return;
        }
        setTitle(task.title);
        setDescription(task.description ?? '');
        setScheduledDate(task.scheduledDate);
      } catch (cause) {
        if (!cancelled) {
          setError(toErrorMessage(cause, 'The task could not be loaded.'));
        }
      } finally {
        if (!cancelled) {
          setLoadingTask(false);
        }
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [mode, taskId, service]);

  const isLoadingTask = loadingTask && service !== null;
  const canSave =
    !saving &&
    !isLoadingTask &&
    service !== null &&
    title.trim().length > 0 &&
    title.trim().length <= MAX_TASK_TITLE_LENGTH &&
    description.trim().length <= MAX_TASK_DESCRIPTION_LENGTH;

  const handleSave = async () => {
    if (!service || saving) {
      return;
    }
    setSaving(true);
    setError(null);
    try {
      if (mode === 'edit' && taskId) {
        await service.updateTaskDetails(taskId, { title, description, scheduledDate });
      } else {
        await service.createTask({ title, description, scheduledDate });
      }
      router.back();
    } catch (cause) {
      setError(toErrorMessage(cause, 'The task could not be saved.'));
      setSaving(false);
    }
  };

  return (
    <ScreenContainer contentContainerStyle={styles.content}>
      <ScreenHeader
        subtitle={mode === 'edit' ? 'Update the task details.' : 'Add a task to focus on.'}
        title={mode === 'edit' ? 'Edit task' : 'New task'}
      />

      {loadingTask ? (
        <ActivityIndicator color={theme.colors.primary} />
      ) : (
        <View style={styles.form}>
          <View style={styles.field}>
            <Text style={[theme.typography.label, { color: theme.colors.text }]}>Title</Text>
            <TextInput
              accessibilityLabel="Task title"
              maxLength={MAX_TASK_TITLE_LENGTH}
              onChangeText={setTitle}
              placeholder="What needs your focus?"
              placeholderTextColor={theme.colors.textSecondary}
              style={[
                styles.input,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.border,
                  borderRadius: theme.radius.md,
                  borderCurve: 'continuous',
                  color: theme.colors.text,
                  paddingHorizontal: theme.spacing.md,
                },
              ]}
              testID="task-title-input"
              value={title}
            />
            <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
              {title.trim().length}/{MAX_TASK_TITLE_LENGTH}
            </Text>
          </View>

          <View style={styles.field}>
            <Text style={[theme.typography.label, { color: theme.colors.text }]}>Description</Text>
            <TextInput
              accessibilityLabel="Task description"
              maxLength={MAX_TASK_DESCRIPTION_LENGTH}
              multiline
              onChangeText={setDescription}
              placeholder="Optional details (optional)"
              placeholderTextColor={theme.colors.textSecondary}
              style={[
                styles.input,
                styles.multiline,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.border,
                  borderRadius: theme.radius.md,
                  borderCurve: 'continuous',
                  color: theme.colors.text,
                  paddingHorizontal: theme.spacing.md,
                  paddingTop: theme.spacing.md,
                  textAlignVertical: 'top',
                },
              ]}
              testID="task-description-input"
              value={description}
            />
            <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
              {description.trim().length}/{MAX_TASK_DESCRIPTION_LENGTH}
            </Text>
          </View>

          <ScheduleDateField onChange={setScheduledDate} value={scheduledDate} />

          {error ? (
            <Text style={[theme.typography.body, { color: theme.colors.textSecondary }]}>
              {error}
            </Text>
          ) : null}

          <View style={styles.actions}>
            <Button
              accessibilityLabel="Save task"
              disabled={!canSave}
              loading={saving}
              onPress={() => void handleSave()}
              size="lg"
              testID="save-task-button"
              title={mode === 'edit' ? 'Save changes' : 'Create task'}
            />
            <Button
              accessibilityLabel="Cancel"
              onPress={() => router.back()}
              testID="cancel-task-button"
              title="Cancel"
              variant="secondary"
            />
          </View>
        </View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 20,
  },
  form: {
    gap: 16,
  },
  field: {
    gap: 6,
  },
  input: {
    borderWidth: StyleSheet.hairlineWidth,
    fontSize: 16,
    minHeight: 48,
  },
  multiline: {
    minHeight: 120,
  },
  actions: {
    gap: 12,
    marginTop: 8,
  },
});
