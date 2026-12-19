import type { TaskStatus } from '@/types';

export interface TodayTask {
  id: string;
  title: string;
  status: TaskStatus;
  meta?: string;
}

export const todaySummary = {
  focusedTimeLabel: '1h 25m',
  completedTasks: 2,
  focusSessions: 3,
  plannedTasks: 5,
} as const;

export const focusSessionPreview = {
  taskTitle: 'Finish Sprout Phase 1 UI',
  durationLabel: '25:00',
  sessionLabel: 'Focus session',
  helperText: 'Static timer preview — the timer engine is not connected yet.',
} as const;

export const todayTasks: TodayTask[] = [
  {
    id: 'task-1',
    title: 'Finish Sprout Phase 1 UI',
    status: 'in-progress',
    meta: 'Design system, screens, and mock data',
  },
  {
    id: 'task-2',
    title: 'Review roadmap and priorities',
    status: 'todo',
    meta: 'Up next after the UI pass',
  },
  {
    id: 'task-3',
    title: 'Sketch completion-proof flow',
    status: 'todo',
    meta: 'Note + optional photo proof',
  },
  {
    id: 'task-4',
    title: 'Prepare weekly review notes',
    status: 'completed',
    meta: 'Completed earlier today',
  },
];
