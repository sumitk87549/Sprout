import type { TransactionalDatabase } from '@/lib/database/serialized-database';

import type { CompletionTransactionDatabase } from './completion-service';
import { createSqliteCompletionRepository } from './completion-repository';
import { createSqliteTaskRepository } from './task-repository';

export function createTaskCompletionDatabase(
  database: TransactionalDatabase,
): CompletionTransactionDatabase {
  return {
    withTransactionAsync: (task) =>
      database.withTransactionAsync((executor) =>
        task({
          taskRepository: createSqliteTaskRepository(executor),
          completionRepository: createSqliteCompletionRepository(executor),
        }),
      ),
  };
}
