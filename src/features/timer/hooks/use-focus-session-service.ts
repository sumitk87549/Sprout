import { useMemo } from 'react';

import { useOptionalDatabase } from '@/lib/database';

import { createFocusSessionService, type FocusSessionService } from '../services/focus-session-service';
import { createSqliteFocusSessionRepository } from '../services/focus-session-repository';

export function useFocusSessionService(
  override?: FocusSessionService,
): FocusSessionService | null {
  const database = useOptionalDatabase();

  return useMemo(
    () =>
      override ??
      (database ? createFocusSessionService(createSqliteFocusSessionRepository(database)) : null),
    [database, override],
  );
}
