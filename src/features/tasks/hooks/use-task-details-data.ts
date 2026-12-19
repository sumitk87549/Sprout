import { useEffect, useState } from 'react';

import type { TaskCompletionRecord, TaskFocusSummary, TaskRecord } from '@/types';

import { useFocusSessionService } from '@/features/timer/hooks/use-focus-session-service';
import type { FocusSessionService } from '@/features/timer/services/focus-session-service';

import { useTaskCompletionService } from './use-task-completion-service';
import { useTaskService } from './use-task-service';
import type { TaskCompletionService } from '../services/completion-service';
import type { TaskService } from '../services/task-service';

function toErrorMessage(cause: unknown): string {
  if (cause instanceof Error && cause.message) {
    return cause.message;
  }
  return 'Task details could not be loaded.';
}

export function useTaskDetailsData({
  taskId,
  refreshKey = 0,
  taskService: taskServiceOverride,
  focusService: focusServiceOverride,
  completionService: completionServiceOverride,
}: {
  taskId?: string | null;
  refreshKey?: number;
  taskService?: TaskService | null;
  focusService?: FocusSessionService | null;
  completionService?: TaskCompletionService | null;
}): {
  task: TaskRecord | null;
  focusSummary: TaskFocusSummary;
  completions: TaskCompletionRecord[];
  loading: boolean;
  error: string | null;
} {
  const taskService = useTaskService(taskServiceOverride ?? null);
  const focusService = useFocusSessionService(focusServiceOverride ?? undefined);
  const completionService = useTaskCompletionService(completionServiceOverride ?? null);

  const [task, setTask] = useState<TaskRecord | null>(null);
  const [focusSummary, setFocusSummary] = useState<TaskFocusSummary>({
    focusedMs: 0,
    sessionCount: 0,
    sessions: [],
  });
  const [completions, setCompletions] = useState<TaskCompletionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      if (!taskId) {
        setTask(null);
        setFocusSummary({ focusedMs: 0, sessionCount: 0, sessions: [] });
        setCompletions([]);
        setLoading(false);
        setError('Task id is missing.');
        return;
      }
      if (!taskService || !focusService || !completionService) {
        setLoading(false);
        setError('The local database is unavailable.');
        return;
      }

      setLoading(true);
      setError(null);
      try {
        const [nextTask, nextFocus, nextCompletions] = await Promise.all([
          taskService.getTask(taskId),
          focusService.getTaskFocusSummary(taskId),
          completionService.listCompletionsForTask(taskId),
        ]);
        if (cancelled) {
          return;
        }
        if (!nextTask) {
          setError('The task could not be found.');
        }
        setTask(nextTask);
        setFocusSummary(nextFocus);
        setCompletions(nextCompletions);
      } catch (cause) {
        if (cancelled) {
          return;
        }
        setError(toErrorMessage(cause));
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [taskId, refreshKey, taskService, focusService, completionService]);

  return { task, focusSummary, completions, loading, error };
}
