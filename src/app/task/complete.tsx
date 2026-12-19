import { useLocalSearchParams } from 'expo-router';

import { TaskCompletionScreen } from '@/features/tasks/task-completion-screen';

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default function CompleteTaskRoute() {
  const params = useLocalSearchParams<{ id?: string }>();
  return <TaskCompletionScreen taskId={firstParam(params.id)} />;
}
