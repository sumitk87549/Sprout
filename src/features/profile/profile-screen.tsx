import { StyleSheet, Text, View } from 'react-native';

import { EmptyState } from '@/components/empty-state';
import { ScreenContainer } from '@/components/screen-container';
import { ScreenHeader } from '@/components/screen-header';
import { SectionHeader } from '@/components/section-header';
import { StatCard } from '@/components/stat-card';
import { useTheme } from '@/theme';

import { ActivityRow } from './activity-row';
import { profileMock } from './mock-data';
import { WeeklyActivityChart } from './weekly-activity-chart';

export function ProfileScreen() {
  const theme = useTheme();

  return (
    <ScreenContainer>
      <ScreenHeader subtitle="Your Sprout space" title="Profile" />

      <View style={styles.profileRow}>
        <View
          accessibilityLabel={`${profileMock.displayName} avatar placeholder`}
          accessible
          style={[
            styles.avatar,
            {
              backgroundColor: theme.colors.primarySoft,
              borderRadius: theme.radius.full,
            },
          ]}>
          <Text style={[theme.typography.title, { color: theme.colors.primary }]}>
            {profileMock.avatarInitials}
          </Text>
        </View>
        <View style={styles.profileText}>
          <Text style={[theme.typography.title, { color: theme.colors.text }]}>
            {profileMock.displayName}
          </Text>
          <Text style={[theme.typography.body, { color: theme.colors.primary }]}>
            {profileMock.handle}
          </Text>
          <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
            {profileMock.joinedLabel}
          </Text>
        </View>
      </View>

      <View style={styles.statsGrid}>
        <StatCard label="Total focused" value={profileMock.stats.totalFocusedLabel} />
        <StatCard label="Completed" value={String(profileMock.stats.totalCompletedTasks)} />
        <StatCard label="Streak" value={`${profileMock.stats.currentStreakDays} days`} />
      </View>

      <SectionHeader title="This week" />
      <View
        style={[
          styles.chartCard,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.border,
            borderRadius: theme.radius.lg,
            borderCurve: 'continuous',
            padding: theme.spacing.md,
          },
        ]}>
        <WeeklyActivityChart data={profileMock.weeklyActivity} />
      </View>

      <SectionHeader title="Recent activity" />
      <View
        style={[
          styles.activityList,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.border,
            borderRadius: theme.radius.lg,
            borderCurve: 'continuous',
            paddingHorizontal: theme.spacing.md,
          },
        ]}>
        {profileMock.recentActivity.length === 0 ? (
          <EmptyState body="Completed sessions will appear here." title="No recent activity" />
        ) : (
          profileMock.recentActivity.map((item) => <ActivityRow item={item} key={item.id} />)
        )}
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  profileRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 16,
  },
  avatar: {
    alignItems: 'center',
    height: 72,
    justifyContent: 'center',
    width: 72,
  },
  profileText: {
    flex: 1,
    gap: 2,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  chartCard: {
    borderWidth: StyleSheet.hairlineWidth,
  },
  activityList: {
    borderWidth: StyleSheet.hairlineWidth,
    gap: 4,
    paddingVertical: 4,
  },
});
