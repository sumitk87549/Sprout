import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import type { FocusSessionRecord } from '@/types';

import {
  getFocusSessionElapsedMs,
  isActiveFocusSession,
  systemTimerClock,
  type TimerClock,
} from '../domain/focus-session';
import type { FocusSessionService } from '../services/focus-session-service';

export type TimerUiState = 'idle' | 'running' | 'paused' | 'stopped';
export type TimerPendingAction = 'start' | 'pause' | 'resume' | 'stop' | null;

export interface FocusSessionController {
  state: TimerUiState;
  session: FocusSessionRecord | null;
  elapsedMs: number;
  loading: boolean;
  pendingAction: TimerPendingAction;
  error: string | null;
  isActive: boolean;
  canStart: boolean;
  start: () => Promise<void>;
  pause: () => Promise<void>;
  resume: () => Promise<void>;
  stop: () => Promise<void>;
}

function toErrorMessage(cause: unknown): string {
  if (cause instanceof Error && cause.message) {
    return cause.message;
  }
  return 'The focus session could not be updated. Please try again.';
}

export function useFocusSessionController({
  service,
  clock = systemTimerClock,
  taskId = null,
  taskTitle = '',
  canStartTask = true,
}: {
  service: FocusSessionService | null;
  clock?: TimerClock;
  taskId?: string | null;
  taskTitle?: string;
  canStartTask?: boolean;
}): FocusSessionController {
  const [session, setSession] = useState<FocusSessionRecord | null>(null);
  const [nowMs, setNowMs] = useState(() => clock());
  const [loading, setLoading] = useState(true);
  const [pendingAction, setPendingAction] = useState<TimerPendingAction>(null);
  const [error, setError] = useState<string | null>(null);
  const pendingActionRef = useRef<TimerPendingAction>(null);
  const visibleSession = service ? session : null;

  useEffect(() => {
    let cancelled = false;

    const loadActiveSession = async () => {
      if (!service) {
        return;
      }

      await Promise.resolve();
      if (cancelled) {
        return;
      }

      setLoading(true);
      setError(null);
      try {
        const activeSession = await service.getActiveSession();
        if (cancelled) {
          return;
        }
        setSession(activeSession);
        setNowMs(clock());
      } catch (cause) {
        if (cancelled) {
          return;
        }
        setError(toErrorMessage(cause));
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void loadActiveSession();

    return () => {
      cancelled = true;
    };
  }, [service, clock]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        setNowMs(clock());
      }
    });

    return () => subscription.remove();
  }, [clock]);

  useEffect(() => {
    if (visibleSession?.status !== 'running') {
      return;
    }

    const interval = setInterval(() => setNowMs(clock()), 1000);
    return () => clearInterval(interval);
  }, [clock, visibleSession?.status]);

  const runAction = useCallback(
    async (
      action: Exclude<TimerPendingAction, null>,
      operation: () => Promise<FocusSessionRecord>,
    ) => {
      if (!service || pendingActionRef.current) {
        return;
      }

      pendingActionRef.current = action;
      setPendingAction(action);
      setError(null);

      try {
        const nextSession = await operation();
        setSession(nextSession);
        setNowMs(clock());
      } catch (cause) {
        setError(toErrorMessage(cause));
      } finally {
        pendingActionRef.current = null;
        setPendingAction(null);
      }
    },
    [clock, service],
  );

  const start = useCallback(async () => {
    if (
      !service ||
      !canStartTask ||
      !taskTitle.trim() ||
      (visibleSession && isActiveFocusSession(visibleSession))
    ) {
      return;
    }

    await runAction('start', () => service.startSession({ taskId, taskTitle }));
  }, [canStartTask, runAction, service, taskId, taskTitle, visibleSession]);

  const pause = useCallback(async () => {
    if (!service || visibleSession?.status !== 'running') {
      return;
    }

    await runAction('pause', () => service.pauseSession(visibleSession.id));
  }, [runAction, service, visibleSession]);

  const resume = useCallback(async () => {
    if (!service || visibleSession?.status !== 'paused') {
      return;
    }

    await runAction('resume', () => service.resumeSession(visibleSession.id));
  }, [runAction, service, visibleSession]);

  const stop = useCallback(async () => {
    if (!service || !visibleSession || visibleSession.status === 'stopped') {
      return;
    }

    await runAction('stop', () => service.stopSession(visibleSession.id));
  }, [runAction, service, visibleSession]);

  const state: TimerUiState = visibleSession?.status ?? 'idle';
  const elapsedMs = visibleSession ? getFocusSessionElapsedMs(visibleSession, nowMs) : 0;
  const isLoading = service ? loading : false;
  const visibleError = service ? error : 'The local database is unavailable.';
  const canStart =
    canStartTask &&
    !isLoading &&
    pendingAction !== 'start' &&
    (!visibleSession || visibleSession.status === 'stopped') &&
    taskTitle.trim().length > 0;

  return {
    state,
    session: visibleSession,
    elapsedMs,
    loading: isLoading,
    pendingAction,
    error: visibleError,
    isActive: visibleSession ? isActiveFocusSession(visibleSession) : false,
    canStart,
    start,
    pause,
    resume,
    stop,
  };
}
