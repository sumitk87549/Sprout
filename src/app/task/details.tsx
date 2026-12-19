import { useLocalSearchParams } from 'expo-router';

import { TaskDetailsScreen } from '@/features/tasks/task-details-screen';

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default function TaskDetailsRoute() {
  const params = useLocalSearchParams<{ id?: string }>();
  return <TaskDetailsScreen taskId={firstParam(params.id)} />;
}
