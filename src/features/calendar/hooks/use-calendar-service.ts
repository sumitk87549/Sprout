import { useMemo } from 'react';

import { useOptionalDatabase } from '@/lib/database';
import { createSqliteCompletionRepository } from '@/features/tasks/services/completion-repository';
import { createSqliteTaskRepository } from '@/features/tasks/services/task-repository';
import { createSqliteFocusSessionRepository } from '@/features/timer/services/focus-session-repository';

import { createCalendarService, type CalendarService } from '../services/calendar-service';

export function useCalendarService(override?: CalendarService | null): CalendarService | null {
  const database = useOptionalDatabase();

  return useMemo(
    () =>
      override ??
      (database
        ? createCalendarService({
            taskRepository: createSqliteTaskRepository(database),
            focusSessionRepository: createSqliteFocusSessionRepository(database),
            completionRepository: createSqliteCompletionRepository(database),
          })
        : null),
    [database, override],
  );
}
