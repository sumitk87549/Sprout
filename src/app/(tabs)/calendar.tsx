import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';

import { CalendarScreen } from '@/features/calendar/calendar-screen';

export default function CalendarRoute() {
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

  return <CalendarScreen refreshKey={refreshKey} />;
}
