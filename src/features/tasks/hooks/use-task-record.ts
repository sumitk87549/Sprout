import { useEffect, useState } from 'react';

import type { TaskRecord } from '@/types';

import { useTaskService } from './use-task-service';
import type { TaskService } from '../services/task-service';

function toErrorMessage(cause: unknown): string {
  if (cause instanceof Error && cause.message) {
    return cause.message;
  }
  return 'The task could not be loaded.';
}

export function useTaskRecord({
  taskId,
  service: override,
  refreshKey = 0,
}: {
  taskId?: string | null;
  service?: TaskService | null;
  refreshKey?: number;
}): {
  task: TaskRecord | null;
  loading: boolean;
  error: string | null;
  serviceAvailable: boolean;
} {
  const service = useTaskService(override ?? null);
  const [task, setTask] = useState<TaskRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      if (!service || !taskId) {
        setTask(null);
        setLoading(false);
        setError(null);
        return;
      }

      setLoading(true);
      setError(null);
      try {
        const next = await service.getTask(taskId);
        if (cancelled) {
          return;
        }
        setTask(next);
      } catch (cause) {
        if (cancelled) {
          return;
        }
        setTask(null);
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
  }, [service, taskId, refreshKey]);

  return {
    task,
    loading,
    error,
    serviceAvailable: service !== null,
  };
}
