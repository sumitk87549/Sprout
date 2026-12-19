import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';

import { Button } from '@/components/button';
import { ScreenContainer } from '@/components/screen-container';
import { ScreenHeader } from '@/components/screen-header';
import { useFocusSessionService } from '@/features/timer/hooks/use-focus-session-service';
import type { FocusSessionService } from '@/features/timer/services/focus-session-service';
import { useTheme } from '@/theme';

import { MAX_COMPLETION_NOTE_LENGTH } from './services/completion-service';
import {
  createCompletionEvidenceService,
  MAX_EVIDENCE_ATTACHMENTS,
  type CompletionEvidenceService,
  type EvidencePhotoSource,
  type ProcessedEvidencePhoto,
} from './services/completion-evidence';
import { useTaskCompletionService } from './hooks/use-task-completion-service';
import { useTaskRecord } from './hooks/use-task-record';
import type { TaskCompletionService } from './services/completion-service';
import type { TaskService } from './services/task-service';

interface TaskCompletionScreenProps {
  taskId?: string;
  taskService?: TaskService | null;
  completionService?: TaskCompletionService | null;
  evidenceService?: CompletionEvidenceService | null;
  focusService?: FocusSessionService | null;
}

function toErrorMessage(cause: unknown, fallback: string): string {
  if (cause instanceof Error && cause.message) {
    return cause.message;
  }
  return fallback;
}

export function TaskCompletionScreen({
  taskId,
  taskService: taskServiceOverride,
  completionService: completionServiceOverride,
  evidenceService: evidenceServiceOverride,
  focusService: focusServiceOverride,
}: TaskCompletionScreenProps) {
  const router = useRouter();
  const theme = useTheme();
  const completionService = useTaskCompletionService(completionServiceOverride ?? null);
  const focusService = useFocusSessionService(focusServiceOverride ?? undefined);
  const fallbackEvidence = useMemo(
    () => (evidenceServiceOverride === undefined ? createCompletionEvidenceService() : null),
    [evidenceServiceOverride],
  );
  const evidenceService = evidenceServiceOverride ?? fallbackEvidence;

  const { task, loading: taskLoading, error: taskError } = useTaskRecord({
    taskId,
    service: taskServiceOverride,
  });

  const [note, setNote] = useState('');
  const [photos, setPhotos] = useState<ProcessedEvidencePhoto[]>([]);
  const [addingPhoto, setAddingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const photosRef = useRef<ProcessedEvidencePhoto[]>([]);
  const recoveredRef = useRef(false);

  const updatePhotos = (next: ProcessedEvidencePhoto[]) => {
    photosRef.current = next;
    setPhotos(next);
  };

  useEffect(() => {
    if (!evidenceService || recoveredRef.current) {
      return;
    }
    recoveredRef.current = true;
    let cancelled = false;
    void evidenceService
      .recoverPendingPhoto()
      .then((photo) => {
        if (cancelled || !photo) {
          return;
        }
        const current = photosRef.current;
        if (current.length < MAX_EVIDENCE_ATTACHMENTS && !current.some((item) => item.uri === photo.uri)) {
          updatePhotos([...current, photo]);
        }
      })
      .catch((cause) => {
        if (!cancelled) {
          setError(toErrorMessage(cause, 'A pending photo could not be recovered.'));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [evidenceService]);

  const addPhoto = async (source: EvidencePhotoSource) => {
    if (!evidenceService || addingPhoto || photos.length >= MAX_EVIDENCE_ATTACHMENTS) {
      return;
    }
    setAddingPhoto(true);
    setError(null);
    try {
      const photo =
        source === 'camera' ? await evidenceService.capturePhoto() : await evidenceService.choosePhoto();
      if (photo) {
        const current = photosRef.current;
        if (current.length < MAX_EVIDENCE_ATTACHMENTS && !current.some((item) => item.uri === photo.uri)) {
          updatePhotos([...current, photo]);
        }
      }
    } catch (cause) {
      setError(toErrorMessage(cause, 'The photo could not be added.'));
    } finally {
      setAddingPhoto(false);
    }
  };

  const removePhoto = (index: number) => {
    updatePhotos(photosRef.current.filter((_, itemIndex) => itemIndex !== index));
  };

  const persistCompletion = async () => {
    if (!completionService || !taskId || saving) {
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await completionService.saveCompletion({
        taskId,
        note,
        photos: photosRef.current,
      });
      Alert.alert('Completion saved', 'Your note and photo proof were saved locally.', [
        { text: 'OK', onPress: () => router.back() },
      ]);
    } catch (cause) {
      setError(toErrorMessage(cause, 'The completion could not be saved.'));
      setSaving(false);
    }
  };

  const handleSave = async () => {
    if (!completionService || !task || saving) {
      return;
    }
    if (task.status !== 'open') {
      setError('Only an open task can be completed. Reopen it first.');
      return;
    }

    let activeSession = null;
    if (focusService) {
      try {
        activeSession = await focusService.getActiveSession();
      } catch {
        activeSession = null;
      }
    }

    if (activeSession) {
      Alert.alert(
        'Focus session in progress',
        'A focus timer is still running. Saving completion will not stop it. Save anyway?',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Save anyway', onPress: () => void persistCompletion() },
        ],
      );
      return;
    }

    await persistCompletion();
  };

  if (taskLoading) {
    return (
      <ScreenContainer contentContainerStyle={styles.center}>
        <ActivityIndicator color={theme.colors.primary} size="large" />
      </ScreenContainer>
    );
  }

  if (!task) {
    return (
      <ScreenContainer contentContainerStyle={styles.center}>
        <Text style={[theme.typography.body, { color: theme.colors.textSecondary }]}>
          {taskError ?? 'The task could not be loaded.'}
        </Text>
      </ScreenContainer>
    );
  }

  const canAddPhoto = photos.length < MAX_EVIDENCE_ATTACHMENTS && !addingPhoto && !saving;
  const canSave = !saving && task.status === 'open' && completionService !== null;

  return (
    <ScreenContainer>
      <ScreenHeader subtitle="Add an optional note and up to three photos." title="Complete task" />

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
          },
        ]}>
        <Text style={[theme.typography.caption, { color: theme.colors.primary }]}>Task</Text>
        <Text style={[theme.typography.title, { color: theme.colors.text }]}>{task.title}</Text>
        {task.status !== 'open' ? (
          <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
            This task is {task.status}. Reopen it before completing it again.
          </Text>
        ) : null}
      </View>

      <View style={styles.field}>
        <Text style={[theme.typography.label, { color: theme.colors.text }]}>Completion note</Text>
        <TextInput
          accessibilityLabel="Completion note"
          maxLength={MAX_COMPLETION_NOTE_LENGTH}
          multiline
          onChangeText={setNote}
          placeholder="What did you finish? (optional)"
          placeholderTextColor={theme.colors.textSecondary}
          style={[
            styles.input,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
              borderRadius: theme.radius.md,
              borderCurve: 'continuous',
              color: theme.colors.text,
              minHeight: 120,
              paddingHorizontal: theme.spacing.md,
              paddingTop: theme.spacing.md,
              textAlignVertical: 'top',
            },
          ]}
          testID="completion-note-input"
          value={note}
        />
        <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
          {note.trim().length}/{MAX_COMPLETION_NOTE_LENGTH}
        </Text>
      </View>

      <View style={styles.field}>
        <Text style={[theme.typography.label, { color: theme.colors.text }]}>
          Photo proof ({photos.length}/{MAX_EVIDENCE_ATTACHMENTS})
        </Text>
        {photos.length > 0 ? (
          <View style={styles.photoGrid}>
            {photos.map((photo, index) => (
              <View key={`${photo.uri}-${index}`} style={styles.photoItem}>
                <Image source={{ uri: photo.uri }} style={styles.photoThumb} />
                <Pressable
                  accessibilityLabel={`Remove photo ${index + 1}`}
                  accessibilityRole="button"
                  disabled={saving}
                  onPress={() => removePhoto(index)}
                  style={({ pressed }) => [
                    styles.removeButton,
                    {
                      backgroundColor: theme.colors.surface,
                      borderColor: theme.colors.border,
                      borderRadius: theme.radius.full,
                      opacity: pressed ? 0.7 : 1,
                    },
                  ]}
                  testID={`remove-photo-${index}`}>
                  <Text style={[theme.typography.caption, { color: theme.colors.text }]}>×</Text>
                </Pressable>
              </View>
            ))}
          </View>
        ) : (
          <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
            No photos added. Photos stay on this device.
          </Text>
        )}

        <View style={styles.photoActions}>
          <Button
            accessibilityLabel="Take photo"
            disabled={!canAddPhoto}
            loading={addingPhoto}
            onPress={() => void addPhoto('camera')}
            testID="take-photo-button"
            title="Take Photo"
            variant="secondary"
          />
          <Button
            accessibilityLabel="Choose from gallery"
            disabled={!canAddPhoto}
            onPress={() => void addPhoto('gallery')}
            testID="choose-photo-button"
            title="Choose from Gallery"
            variant="secondary"
          />
        </View>
      </View>

      {error ? (
        <Text style={[theme.typography.body, { color: theme.colors.textSecondary }]}>{error}</Text>
      ) : null}

      <View style={styles.actions}>
        <Button
          accessibilityLabel="Save completion"
          disabled={!canSave}
          loading={saving}
          onPress={() => void handleSave()}
          size="lg"
          testID="save-completion-button"
          title="Save Completion"
        />
        <Button
          accessibilityLabel="Cancel"
          disabled={saving}
          onPress={() => router.back()}
          testID="cancel-completion-button"
          title="Cancel"
          variant="secondary"
        />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  taskCard: {},
  field: {
    gap: 8,
  },
  input: {
    borderWidth: StyleSheet.hairlineWidth,
    fontSize: 16,
  },
  photoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  photoItem: {
    height: 84,
    width: 84,
  },
  photoThumb: {
    borderRadius: 12,
    height: 84,
    width: 84,
  },
  removeButton: {
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    height: 24,
    justifyContent: 'center',
    position: 'absolute',
    right: -6,
    top: -6,
    width: 24,
  },
  photoActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  actions: {
    gap: 12,
    marginTop: 8,
  },
});
