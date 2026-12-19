import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/theme';
import type { ProfileActivityItem } from './mock-data';

interface ActivityRowProps {
  item: ProfileActivityItem;
}

export function ActivityRow({ item }: ActivityRowProps) {
  const theme = useTheme();

  return (
    <View style={[styles.row, { gap: theme.spacing.md, paddingVertical: theme.spacing.sm }]}>
      <View
        style={[
          styles.dot,
          {
            backgroundColor: theme.colors.accent,
            borderRadius: theme.radius.full,
            height: 10,
            width: 10,
          },
        ]}
      />
      <View style={styles.textContainer}>
        <Text style={[theme.typography.bodyStrong, { color: theme.colors.text }]}>{item.title}</Text>
        <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
          {item.meta}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    alignItems: 'center',
    flexDirection: 'row',
  },
  dot: {
    flexShrink: 0,
  },
  textContainer: {
    flex: 1,
    gap: 2,
  },
});
