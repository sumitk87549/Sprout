import { useLocalSearchParams } from 'expo-router';

import { TimerScreen } from '@/features/timer/timer-screen';

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default function TimerRoute() {
  const params = useLocalSearchParams<{ taskId?: string; taskTitle?: string }>();

  return (
    <TimerScreen taskId={firstParam(params.taskId)} taskTitle={firstParam(params.taskTitle)} />
  );
}
