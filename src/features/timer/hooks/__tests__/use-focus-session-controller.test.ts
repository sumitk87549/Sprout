import { act, renderHook, waitFor } from '@testing-library/react-native';

import type { FocusSessionRecord } from '@/types';

import type { TimerClock } from '../../domain/focus-session';
import type { FocusSessionService } from '../../services/focus-session-service';
import { useFocusSessionController } from '../use-focus-session-controller';

const CLOCK_MS = Date.UTC(2025, 0, 1, 9, 0, 5);
const clock: TimerClock = () => CLOCK_MS;

function session(overrides: Partial<FocusSessionRecord> = {}): FocusSessionRecord {
  return {
    id: 'session-1',
    taskId: 'task-1',
    taskTitle: 'Recovered session',
    startedAt: new Date(CLOCK_MS - 5_000).toISOString(),
    pausedAt: null,
    endedAt: null,
    accumulatedPauseMs: 0,
    elapsedMs: null,
    status: 'running',
    createdAt: new Date(CLOCK_MS - 5_000).toISOString(),
    updatedAt: new Date(CLOCK_MS - 5_000).toISOString(),
    ...overrides,
  };
}

function serviceWith(activeSession: FocusSessionRecord | null): FocusSessionService {
  return {
    getActiveSession: jest.fn(async () => activeSession),
    startSession: jest.fn(),
    pauseSession: jest.fn(),
    resumeSession: jest.fn(),
    stopSession: jest.fn(),
    getDaySummary: jest.fn(),
    listSessionsForTask: jest.fn(async () => []),
    getTaskFocusStats: jest.fn(async () => ({ focusedMs: 0, sessionCount: 0 })),
    getTaskFocusSummary: jest.fn(async () => ({ focusedMs: 0, sessionCount: 0, sessions: [] })),
  };
}

describe('useFocusSessionController', () => {
  it('recovers an active session from the service on mount', async () => {
    const running = session({ status: 'running' });
    const service = serviceWith(running);

    const { result } = await renderHook(() =>
      useFocusSessionController({
        service,
        clock,
        taskId: 'task-1',
        taskTitle: 'Recovered session',
      }),
    );

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(service.getActiveSession).toHaveBeenCalledTimes(1);
    expect(result.current.state).toBe('running');
    expect(result.current.isActive).toBe(true);
    expect(result.current.elapsedMs).toBe(5_000);
    expect(result.current.canStart).toBe(false);
  });

  it('runs pause, resume, and stop transitions through the service', async () => {
    const running = session({ status: 'running' });
    const paused = session({
      status: 'paused',
      pausedAt: new Date(CLOCK_MS).toISOString(),
      updatedAt: new Date(CLOCK_MS).toISOString(),
    });
    const resumed = session({
      status: 'running',
      updatedAt: new Date(CLOCK_MS).toISOString(),
    });
    const stopped = session({
      status: 'stopped',
      endedAt: new Date(CLOCK_MS).toISOString(),
      elapsedMs: 5_000,
      updatedAt: new Date(CLOCK_MS).toISOString(),
    });
    const service: FocusSessionService = {
      ...serviceWith(running),
      pauseSession: jest.fn(async () => paused),
      resumeSession: jest.fn(async () => resumed),
      stopSession: jest.fn(async () => stopped),
    };

    const { result } = await renderHook(() =>
      useFocusSessionController({ service, clock, taskId: 'task-1', taskTitle: 'Recovered session' }),
    );
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(async () => {
      await result.current.pause();
    });
    expect(service.pauseSession).toHaveBeenCalledWith('session-1');
    expect(result.current.state).toBe('paused');

    await act(async () => {
      await result.current.resume();
    });
    expect(service.resumeSession).toHaveBeenCalledWith('session-1');
    expect(result.current.state).toBe('running');

    await act(async () => {
      await result.current.stop();
    });
    expect(service.stopSession).toHaveBeenCalledWith('session-1');
    expect(result.current.state).toBe('stopped');
    expect(result.current.elapsedMs).toBe(5_000);
  });

  it('starts a session for the route task when idle', async () => {
    const started = session({ id: 'session-new', taskTitle: 'New task', status: 'running' });
    const service: FocusSessionService = {
      ...serviceWith(null),
      startSession: jest.fn(async () => started),
    };

    const { result } = await renderHook(() =>
      useFocusSessionController({
        service,
        clock,
        taskId: 'task-9',
        taskTitle: 'New task',
      }),
    );
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(async () => {
      await result.current.start();
    });

    expect(service.startSession).toHaveBeenCalledWith({
      taskId: 'task-9',
      taskTitle: 'New task',
    });
    expect(result.current.state).toBe('running');
    expect(result.current.session?.taskTitle).toBe('New task');
  });
});
