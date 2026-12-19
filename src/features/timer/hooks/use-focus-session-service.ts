import { useMemo } from 'react';

import { useOptionalDatabase } from '@/lib/database';

import { createFocusSessionService, type FocusSessionService } from '../services/focus-session-service';
import { createSqliteFocusSessionRepository } from '../services/focus-session-repository';
import { createSqliteTaskRepository } from '@/features/tasks/services/task-repository';
import { createTaskService } from '@/features/tasks/services/task-service';

export function useFocusSessionService(
  override?: FocusSessionService,
): FocusSessionService | null {
  const database = useOptionalDatabase();

  return useMemo(() => {
    if (override) {
      return override;
    }
    if (!database) {
      return null;
    }

    const taskService = createTaskService(createSqliteTaskRepository(database));
    return createFocusSessionService(createSqliteFocusSessionRepository(database), {
      assertTaskCanStartFocus: (taskId) => taskService.assertTaskCanStartFocus(taskId),
    });
  }, [database, override]);
}
