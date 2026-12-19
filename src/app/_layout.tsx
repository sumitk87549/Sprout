import { Stack } from 'expo-router';
import { ThemeProvider, DarkTheme, DefaultTheme } from 'expo-router/react-navigation';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { DatabaseProvider } from '@/lib/database';
import type { DatabaseExecutor } from '@/lib/database/serialized-database';
import { reconcileCompletionEvidenceForDatabase } from '@/features/tasks/services/completion-evidence-reconciliation';
import { useTheme } from '@/theme';

async function prepareDatabase(database: DatabaseExecutor): Promise<void> {
  await reconcileCompletionEvidenceForDatabase(database);
}

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const theme = useTheme();

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <SafeAreaProvider>
        <DatabaseProvider onBeforeReady={prepareDatabase}>
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: theme.colors.background },
            }}>
            <Stack.Screen
              name="tasks"
              options={{
                headerBackTitle: 'Today',
                headerShown: true,
                headerStyle: { backgroundColor: theme.colors.background },
                headerTintColor: theme.colors.text,
                headerTitleStyle: { color: theme.colors.text },
                title: 'My Tasks',
              }}
            />
            <Stack.Screen
              name="task/new"
              options={{
                headerBackTitle: 'Today',
                headerShown: true,
                headerStyle: { backgroundColor: theme.colors.background },
                headerTintColor: theme.colors.text,
                headerTitleStyle: { color: theme.colors.text },
                title: 'New Task',
              }}
            />
            <Stack.Screen
              name="task/details"
              options={{
                headerBackTitle: 'Back',
                headerShown: true,
                headerStyle: { backgroundColor: theme.colors.background },
                headerTintColor: theme.colors.text,
                headerTitleStyle: { color: theme.colors.text },
                title: 'Task',
              }}
            />
            <Stack.Screen
              name="task/edit"
              options={{
                headerBackTitle: 'Back',
                headerShown: true,
                headerStyle: { backgroundColor: theme.colors.background },
                headerTintColor: theme.colors.text,
                headerTitleStyle: { color: theme.colors.text },
                title: 'Edit Task',
              }}
            />
            <Stack.Screen
              name="task/complete"
              options={{
                headerBackTitle: 'Back',
                headerShown: true,
                headerStyle: { backgroundColor: theme.colors.background },
                headerTintColor: theme.colors.text,
                headerTitleStyle: { color: theme.colors.text },
                title: 'Complete Task',
              }}
            />
            <Stack.Screen
              name="timer"
              options={{
                headerBackTitle: 'Today',
                headerShown: true,
                headerStyle: { backgroundColor: theme.colors.background },
                headerTintColor: theme.colors.text,
                headerTitleStyle: { color: theme.colors.text },
                title: 'Focus Timer',
              }}
            />
          </Stack>
        </DatabaseProvider>
        <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
      </SafeAreaProvider>
    </ThemeProvider>
  );
}
