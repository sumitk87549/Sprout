import { useEffect, useState } from 'react';

import type { FocusSessionDaySummary } from '@/types';

import { useFocusSessionService } from '@/features/timer/hooks/use-focus-session-service';

const emptySummary: FocusSessionDaySummary = {
  focusedMs: 0,
  sessionCount: 0,
  recentSessions: [],
};

function toErrorMessage(cause: unknown): string {
  if (cause instanceof Error && cause.message) {
    return cause.message;
  }
  return 'Today’s focus summary could not be loaded.';
}

export function useTodayFocusData({
  day,
  refreshKey = 0,
}: {
  day: Date;
  refreshKey?: number;
}): {
  summary: FocusSessionDaySummary;
  loading: boolean;
  error: string | null;
} {
  const service = useFocusSessionService();
  const [summary, setSummary] = useState<FocusSessionDaySummary>(emptySummary);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const loadSummary = async () => {
      if (!service) {
        return;
      }

      await Promise.resolve();
      if (cancelled) {
        return;
      }

      setLoading(true);
      try {
        const nextSummary = await service.getDaySummary(day);
        if (cancelled) {
          return;
        }
        setSummary(nextSummary);
        setError(null);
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

    void loadSummary();

    return () => {
      cancelled = true;
    };
  }, [day, refreshKey, service]);

  return {
    summary: service ? summary : emptySummary,
    loading: service ? loading : false,
    error: service ? error : 'The local database is unavailable.',
  };
}
