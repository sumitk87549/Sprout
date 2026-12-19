import { useEffect, useState } from 'react';

import type { TaskRecord, TaskStatus } from '@/types';

import { useFocusSessionService } from '@/features/timer/hooks/use-focus-session-service';
import type { FocusSessionService } from '@/features/timer/services/focus-session-service';

import { useTaskService } from './use-task-service';
import type { TaskService } from '../services/task-service';

export interface MyTaskListItem {
  task: TaskRecord;
  focusedMs: number;
  sessionCount: number;
}

export interface MyTasksData {
  items: MyTaskListItem[];
  loading: boolean;
  error: string | null;
}

const emptyData: MyTasksData = {
  items: [],
  loading: false,
  error: null,
};

function toErrorMessage(cause: unknown): string {
  if (cause instanceof Error && cause.message) {
    return cause.message;
  }
  return 'Tasks could not be loaded.';
}

export function useMyTasksData({
  status,
  refreshKey = 0,
  taskService: taskServiceOverride,
  focusService: focusServiceOverride,
}: {
  status: TaskStatus;
  refreshKey?: number;
  taskService?: TaskService | null;
  focusService?: FocusSessionService | null;
}): MyTasksData {
  const taskService = useTaskService(taskServiceOverride ?? null);
  const focusService = useFocusSessionService(focusServiceOverride ?? undefined);
  const [data, setData] = useState<MyTasksData>({ ...emptyData, loading: true });

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      if (!taskService || !focusService) {
        setData({ ...emptyData, error: 'The local database is unavailable.' });
        return;
      }

      setData((current) => ({ ...current, loading: true, error: null }));
      try {
        const tasks = await taskService.listTasks(status);
        const items = await Promise.all(
          tasks.map(async (task) => {
            const stats = await focusService.getTaskFocusStats(task.id);
            return {
              task,
              focusedMs: stats.focusedMs,
              sessionCount: stats.sessionCount,
            };
          }),
        );
        if (cancelled) {
          return;
        }
        setData({ items, loading: false, error: null });
      } catch (cause) {
        if (cancelled) {
          return;
        }
        setData({ ...emptyData, error: toErrorMessage(cause) });
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [status, refreshKey, taskService, focusService]);

  if (!taskService || !focusService) {
    return { ...emptyData, error: 'The local database is unavailable.' };
  }
  return data;
}
