import { useLocalSearchParams } from 'expo-router';

import { TaskFormScreen } from '@/features/tasks/task-form-screen';

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default function EditTaskRoute() {
  const params = useLocalSearchParams<{ id?: string }>();
  return <TaskFormScreen mode="edit" taskId={firstParam(params.id)} />;
}
