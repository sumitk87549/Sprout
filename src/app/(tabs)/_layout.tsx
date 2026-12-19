import { NativeTabs } from 'expo-router/native-tabs';

import { useTheme } from '@/theme';

export default function TabsLayout() {
  const theme = useTheme();

  return (
    <NativeTabs
      backgroundColor={theme.colors.surface}
      disableTransparentOnScrollEdge
      iconColor={{ default: theme.colors.textSecondary, selected: theme.colors.primary }}
      labelStyle={{
        default: { color: theme.colors.textSecondary },
        selected: { color: theme.colors.primary },
      }}
      labelVisibilityMode="labeled"
      tintColor={theme.colors.primary}>
      <NativeTabs.Trigger accessibilityLabel="Today" name="index" testID="today-tab">
        <NativeTabs.Trigger.Icon
          md="today"
          sf={{ default: 'sun.max', selected: 'sun.max.fill' }}
        />
        <NativeTabs.Trigger.Label>Today</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger accessibilityLabel="Calendar" name="calendar" testID="calendar-tab">
        <NativeTabs.Trigger.Icon md="calendar_month" sf="calendar" />
        <NativeTabs.Trigger.Label>Calendar</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger accessibilityLabel="Profile" name="profile" testID="profile-tab">
        <NativeTabs.Trigger.Icon
          md="person"
          sf={{ default: 'person', selected: 'person.fill' }}
        />
        <NativeTabs.Trigger.Label>Profile</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
