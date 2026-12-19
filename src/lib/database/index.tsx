import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type PropsWithChildren,
} from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/theme';

import { migrateDatabase } from './migrations';
import { DATABASE_NAME } from './schema';
import {
  createSerializedDatabase,
  type DatabaseExecutor,
  type TransactionalDatabase,
} from './serialized-database';

const DatabaseContext = createContext<TransactionalDatabase | null>(null);

export function useOptionalDatabase(): TransactionalDatabase | null {
  return useContext(DatabaseContext);
}

export function useDatabase(): TransactionalDatabase {
  const database = useOptionalDatabase();
  if (!database) {
    throw new Error('Sprout database is not ready.');
  }
  return database;
}

export function DatabaseProvider({
  children,
  onBeforeReady,
}: PropsWithChildren<{ onBeforeReady?: (database: DatabaseExecutor) => Promise<void> }>) {
  const [database, setDatabase] = useState<TransactionalDatabase | null>(null);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let cancelled = false;
    let openedDatabase: SQLiteDatabase | null = null;
    let serializedDatabase: TransactionalDatabase | null = null;

    const closeCurrentDatabase = () => {
      void (serializedDatabase ?? openedDatabase)?.closeAsync().catch(() => undefined);
    };

    openDatabaseAsync(DATABASE_NAME)
      .then(async (opened) => {
        openedDatabase = opened;
        await migrateDatabase(opened);
        if (cancelled) {
          await opened.closeAsync();
          return;
        }
        serializedDatabase = createSerializedDatabase(opened);
        await onBeforeReady?.(serializedDatabase);
        if (cancelled) {
          await serializedDatabase.closeAsync();
          return;
        }
        setDatabase(serializedDatabase);
      })
      .catch((cause: unknown) => {
        closeCurrentDatabase();
        if (!cancelled) {
          setError(cause instanceof Error ? cause : new Error(String(cause)));
        }
      });

    return () => {
      cancelled = true;
      closeCurrentDatabase();
    };
  }, [onBeforeReady]);

  if (error) {
    return <DatabaseErrorFallback error={error} />;
  }
  if (!database) {
    return <DatabaseLoadingFallback />;
  }

  return <DatabaseContext.Provider value={database}>{children}</DatabaseContext.Provider>;
}

function DatabaseLoadingFallback() {
  const theme = useTheme();

  return (
    <View
      style={[
        styles.fallback,
        { backgroundColor: theme.colors.background, padding: theme.spacing.lg },
      ]}>
      <ActivityIndicator color={theme.colors.primary} size="large" />
    </View>
  );
}

function DatabaseErrorFallback({ error }: { error: Error }) {
  const theme = useTheme();

  return (
    <View
      style={[
        styles.fallback,
        { backgroundColor: theme.colors.background, padding: theme.spacing.lg },
      ]}>
      <Text style={[theme.typography.heading, { color: theme.colors.text }]}>
        Sprout could not open its local database.
      </Text>
      <Text style={[theme.typography.body, { color: theme.colors.textSecondary }]}>
        {error.message}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fallback: {
    alignItems: 'center',
    flex: 1,
    gap: 12,
    justifyContent: 'center',
  },
});
