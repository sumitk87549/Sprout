import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';

import { TodayScreen } from '@/features/today/today-screen';

export default function TodayRoute() {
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

  return <TodayScreen refreshKey={refreshKey} />;
}
