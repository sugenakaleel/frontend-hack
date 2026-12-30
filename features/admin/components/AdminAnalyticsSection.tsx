import React from 'react';
import { StyleSheet, View } from 'react-native';

import {
  AppText,
  ProgressBar,
  SectionHeader,
  StatCard,
} from '@/components/ui';
import type { AdminAnalyticsData } from '@/features/admin/adminTypes';
import { masariColors, masariRadii, masariShadows } from '@/styles/tokens';
import { AdminBarChart } from './AdminBarChart';

export interface AdminAnalyticsSectionProps {
  readonly data: AdminAnalyticsData;
}

export function AdminAnalyticsSection({
  data,
}: AdminAnalyticsSectionProps): React.JSX.Element {
  return (
    <View style={styles.root}>
      <SectionHeader title="Performance & Retention" />

      <View style={styles.kpiRow}>
        <StatCard
          icon="time-outline"
          tone="primary"
          value={`${data.averageSessionMinutes}m`}
          label="Avg Study Session"
        />
        <StatCard
          icon="repeat-outline"
          tone="success"
          value={`${data.weeklyRetentionRate}%`}
          label="Weekly Retention"
        />
        <StatCard
          icon="mic-outline"
          tone="violet"
          value={`${data.interviewCompletionRate}%`}
          label="Interview Finish"
        />
      </View>

      <AdminBarChart
        title="Weekly Active Learners"
        subtitle="Daily active students across the past 7 days"
        data={data.weeklyActiveLearners}
        orientation="vertical"
        barColor={masariColors.primary}
      />

      <AdminBarChart
        title="Career Track Distribution"
        subtitle="Share of students by target career focus"
        data={data.careerTrackDistribution}
        orientation="horizontal"
        barColor={masariColors.violet}
        valueSuffix="%"
      />

      <View style={[styles.card, masariShadows.card]}>
        <AppText variant="subtitle" weight="700">
          Engagement Benchmarks
        </AppText>
        <View style={styles.metricsList}>
          {data.engagementMetrics.map((metric) => (
            <View key={metric.id} style={styles.metricRow}>
              <View style={styles.rowBetween}>
                <AppText variant="bodySmall" weight="600">
                  {metric.title}
                </AppText>
                <AppText variant="bodySmall" weight="700">
                  {metric.valueLabel}
                </AppText>
              </View>
              <ProgressBar
                value={metric.percentage}
                height={8}
                tone={metric.tone === 'warning' ? 'primary' : metric.tone}
                accessibilityLabel={metric.title}
              />
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 16,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 8,
  },
  card: {
    backgroundColor: masariColors.surface,
    borderRadius: masariRadii.lg,
    borderWidth: 1,
    borderColor: masariColors.border,
    padding: 16,
    gap: 14,
  },
  metricsList: {
    gap: 14,
  },
  metricRow: {
    gap: 6,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
});
