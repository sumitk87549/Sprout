import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { EmptyState } from '@/components/empty-state';
import { ScreenContainer } from '@/components/screen-container';
import { ScreenHeader } from '@/components/screen-header';
import { SectionHeader } from '@/components/section-header';
import { SproutLogo } from '@/components/sprout-logo';
import { StatCard } from '@/components/stat-card';
import { formatFocusedDuration } from '@/lib/date';
import { useTheme } from '@/theme';

import { ActivityRow } from './activity-row';
import { useProfileData } from './hooks/use-profile-data';
import type { ProfileService } from './services/profile-service';
import { WeeklyActivityChart } from './weekly-activity-chart';

interface ProfileScreenProps {
  today?: Date;
  refreshKey?: number;
  profileService?: ProfileService | null;
}

function streakLabel(days: number): string {
  return `${days} day${days === 1 ? '' : 's'}`;
}

export function ProfileScreen({ today, refreshKey = 0, profileService }: ProfileScreenProps) {
  const router = useRouter();
  const theme = useTheme();
  const [fallbackNow] = useState(() => new Date());
  const day = today ?? fallbackNow;
  const { data, loading, error } = useProfileData({ day, refreshKey, profileService });
  const hasActivity = data.lifetime.focusedMs > 0 || data.lifetime.completionCount > 0 || data.recentActivity.length > 0;
  const weekHasFocus = data.week.some((point) => point.focusedMs > 0);

  const openTaskDetails = (taskId: string) => {
    router.push({ pathname: '/task/details', params: { id: taskId } });
  };

  return (
    <ScreenContainer>
      <ScreenHeader eyebrow="Local profile" subtitle="Your productivity, stored on this device." title="Your Sprout space" />

      <View style={styles.profileRow}>
        <SproutLogo backgroundColor={theme.colors.primarySoft} color={theme.colors.primary} size={72} />
        <View style={styles.profileText}>
          <Text style={[theme.typography.title, { color: theme.colors.text }]}>Local workspace</Text>
          <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>No account required</Text>
        </View>
      </View>

      {loading ? <ActivityIndicator color={theme.colors.primary} /> : null}
      {error ? <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>{error}</Text> : null}

      <View style={styles.statsGrid}>
        <StatCard label="Total focused" value={formatFocusedDuration(data.lifetime.focusedMs)} />
        <StatCard label="Completions" value={String(data.lifetime.completionCount)} />
        <StatCard label="Streak" value={streakLabel(data.lifetime.currentStreakDays)} />
      </View>

      <SectionHeader title="This week" />
      <View style={[styles.chartCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderRadius: theme.radius.lg, borderCurve: 'continuous', padding: theme.spacing.md }]}>
        <WeeklyActivityChart data={data.week} />
        {!weekHasFocus ? <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>No focus time recorded this week.</Text> : null}
      </View>

      <SectionHeader title="Recent activity" />
      <View style={[styles.activityList, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderRadius: theme.radius.lg, borderCurve: 'continuous', paddingHorizontal: theme.spacing.md }]}>
        {data.recentActivity.length === 0 ? (
          <EmptyState body="Your progress starts here. Complete a task or start a focus session to see your activity grow." title={hasActivity ? 'No recent activity' : 'No activity yet'} />
        ) : (
          data.recentActivity.map((item) => (
            <ActivityRow item={item} key={item.id} onPress={item.taskId ? () => openTaskDetails(item.taskId!) : undefined} />
          ))
        )}
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  profileRow: { alignItems: 'center', flexDirection: 'row', gap: 16 },
  profileText: { flex: 1, gap: 2 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  chartCard: { borderWidth: StyleSheet.hairlineWidth, gap: 8 },
  activityList: { borderWidth: StyleSheet.hairlineWidth, gap: 4, paddingVertical: 4 },
});
