import { useMemo } from 'react';

import { useOptionalDatabase } from '@/lib/database';

import { createSqliteCompletionRepository } from '../services/completion-repository';
import { createTaskCompletionService, type TaskCompletionService } from '../services/completion-service';
import { createCompletionEvidenceService } from '../services/completion-evidence';
import { createSqliteTaskRepository } from '../services/task-repository';

export function useTaskCompletionService(
  override?: TaskCompletionService | null,
): TaskCompletionService | null {
  const database = useOptionalDatabase();

  return useMemo(() => {
    if (override) {
      return override;
    }
    if (!database) {
      return null;
    }
    return createTaskCompletionService({
      taskRepository: createSqliteTaskRepository(database),
      completionRepository: createSqliteCompletionRepository(database),
      database,
      evidenceService: createCompletionEvidenceService(),
    });
  }, [database, override]);
}
