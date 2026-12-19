import type { TaskStatus } from '@/types';

export interface TodayTask {
  id: string;
  title: string;
  status: TaskStatus;
  meta?: string;
}

export const taskCompletionPreview = {
  completedTasks: 2,
  plannedTasks: 5,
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
