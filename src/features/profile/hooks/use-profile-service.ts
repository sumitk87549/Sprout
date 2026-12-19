import { useMemo } from 'react';

import { useOptionalDatabase } from '@/lib/database';
import { createSqliteCompletionRepository } from '@/features/tasks/services/completion-repository';
import { createSqliteFocusSessionRepository } from '@/features/timer/services/focus-session-repository';

import { createProfileService, type ProfileService } from '../services/profile-service';

export function useProfileService(override?: ProfileService | null): ProfileService | null {
  const database = useOptionalDatabase();

  return useMemo(
    () =>
      override ??
      (database
        ? createProfileService({
            focusSessionRepository: createSqliteFocusSessionRepository(database),
            completionRepository: createSqliteCompletionRepository(database),
          })
        : null),
    [database, override],
  );
}
