import { useEffect, useState } from 'react';

import type { ProfileData } from '../types';
import { useProfileService } from './use-profile-service';
import type { ProfileService } from '../services/profile-service';

const emptyData: ProfileData = { lifetime: { focusedMs: 0, completionCount: 0, currentStreakDays: 0 }, week: [], recentActivity: [] };

function toErrorMessage(cause: unknown): string {
  return cause instanceof Error && cause.message ? cause.message : 'Profile activity could not be loaded.';
}

export function useProfileData({
  day,
  refreshKey = 0,
  profileService,
}: {
  day: Date;
  refreshKey?: number;
  profileService?: ProfileService | null;
}): { data: ProfileData; loading: boolean; error: string | null } {
  const service = useProfileService(profileService ?? null);
  const [data, setData] = useState<ProfileData>(emptyData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (!service) {
        setData(emptyData);
        setLoading(false);
        setError('The local database is unavailable.');
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const next = await service.getProfileData(day);
        if (!cancelled) setData(next);
      } catch (cause) {
        if (!cancelled) setError(toErrorMessage(cause));
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [day, refreshKey, service]);

  return { data: service ? data : emptyData, loading: service ? loading : false, error: service ? error : 'The local database is unavailable.' };
}
