import { useMemo } from 'react';

import { useOptionalDatabase } from '@/lib/database';

import { createSqliteTaskRepository } from '../services/task-repository';
import { createTaskService, type TaskService } from '../services/task-service';

export function useTaskService(override?: TaskService | null): TaskService | null {
  const database = useOptionalDatabase();

  return useMemo(
    () =>
      override ??
      (database ? createTaskService(createSqliteTaskRepository(database)) : null),
    [database, override],
  );
}
