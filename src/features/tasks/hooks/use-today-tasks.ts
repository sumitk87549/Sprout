import { useEffect, useState } from 'react';

import type { TaskRecord } from '@/types';

import { useTaskCompletionService } from './use-task-completion-service';
import { useTaskService } from './use-task-service';
import type { TaskCompletionService } from '../services/completion-service';
import type { TaskService } from '../services/task-service';

export interface TodayTasksData {
  openTasks: TaskRecord[];
  completedTasks: TaskRecord[];
  completedTodayCount: number;
  loading: boolean;
  error: string | null;
}

const emptyData: TodayTasksData = {
  openTasks: [],
  completedTasks: [],
  completedTodayCount: 0,
  loading: false,
  error: null,
};

function toErrorMessage(cause: unknown): string {
  if (cause instanceof Error && cause.message) {
    return cause.message;
  }
  return 'Tasks could not be loaded.';
}

export function useTodayTasks({
  day,
  refreshKey = 0,
  taskService: taskServiceOverride,
  completionService: completionServiceOverride,
}: {
  day: Date;
  refreshKey?: number;
  taskService?: TaskService | null;
  completionService?: TaskCompletionService | null;
}): TodayTasksData {
  const taskService = useTaskService(taskServiceOverride ?? null);
  const completionService = useTaskCompletionService(completionServiceOverride ?? null);
  const [data, setData] = useState<TodayTasksData>({ ...emptyData, loading: true });

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      if (!taskService) {
        setData({ ...emptyData, error: 'The local database is unavailable.' });
        return;
      }

      setData((current) => ({ ...current, loading: true, error: null }));
      try {
        const [openTasks, completedTasks, completedTodayCount] = await Promise.all([
          taskService.listTasks('open'),
          taskService.listTasks('completed', 5),
          completionService ? completionService.countCompletionsForDay(day) : Promise.resolve(0),
        ]);
        if (cancelled) {
          return;
        }
        setData({
          openTasks,
          completedTasks,
          completedTodayCount,
          loading: false,
          error: null,
        });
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
  }, [day, refreshKey, taskService, completionService]);

  if (!taskService) {
    return { ...emptyData, error: 'The local database is unavailable.' };
  }
  return data;
}
