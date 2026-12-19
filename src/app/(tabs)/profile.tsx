import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';

import { ProfileScreen } from '@/features/profile/profile-screen';

export default function ProfileRoute() {
  const [refreshKey, setRefreshKey] = useState(0);
  const hasFocused = useRef(false);

  useFocusEffect(
    useCallback(() => {
      if (hasFocused.current) {
        setRefreshKey((key) => key + 1);
      }
      hasFocused.current = true;
    }, []),
  );

  return <ProfileScreen refreshKey={refreshKey} />;
}
