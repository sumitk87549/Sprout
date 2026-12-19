import { useLocalSearchParams } from 'expo-router';

import { TaskFormScreen } from '@/features/tasks/task-form-screen';

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default function NewTaskRoute() {
  const params = useLocalSearchParams<{ scheduledDate?: string }>();
  return <TaskFormScreen initialScheduledDate={firstParam(params.scheduledDate)} mode="create" />;
}
