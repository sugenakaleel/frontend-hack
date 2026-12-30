import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppHeader, AppText, TouchTarget } from '@/components/ui';
import { ADMIN_PREVIEW_DATA } from '@/features/admin/adminPreviewData';
import type { AdminDashboardSection } from '@/features/admin/adminTypes';
import { AdminAiAgentsSection } from '@/features/admin/components/AdminAiAgentsSection';
import { AdminAnalyticsSection } from '@/features/admin/components/AdminAnalyticsSection';
import { AdminCoursesSection } from '@/features/admin/components/AdminCoursesSection';
import { AdminOverviewSection } from '@/features/admin/components/AdminOverviewSection';
import { AdminUsersSection } from '@/features/admin/components/AdminUsersSection';
import { masariColors, masariLayout, masariRadii } from '@/styles/tokens';

const ADMIN_TABS: readonly {
  readonly key: AdminDashboardSection;
  readonly label: string;
  readonly icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { key: 'overview', label: 'Overview', icon: 'grid-outline' },
  { key: 'users', label: 'Users', icon: 'people-outline' },
  { key: 'courses', label: 'Courses', icon: 'book-outline' },
  { key: 'analytics', label: 'Analytics', icon: 'bar-chart-outline' },
  { key: 'ai_agents', label: 'AI Agents', icon: 'sparkles-outline' },
];

export default function OwnerAdminDashboardScreen(): React.JSX.Element {
  const [activeSection, setActiveSection] = useState<AdminDashboardSection>('overview');

  return (
    <SafeAreaView
      edges={['top', 'bottom', 'left', 'right']}
      style={styles.safeArea}>
      <AppHeader
        title="Masari Admin"
        subtitle="Owner Console · Preview"
        showBrandMark
      />

      <View style={styles.tabBarWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabBarContent}>
          {ADMIN_TABS.map((tab) => {
            const selected = activeSection === tab.key;
            return (
              <TouchTarget
                key={tab.key}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                accessibilityLabel={tab.label}
                onPress={() => setActiveSection(tab.key)}
                style={[
                  styles.tabPill,
                  selected ? styles.tabPillSelected : null,
                ]}>
                <Ionicons
                  name={tab.icon}
                  size={16}
                  color={selected ? masariColors.white : masariColors.textSecondary}
                />
                <AppText
                  variant="bodySmall"
                  weight={selected ? '700' : '600'}
                  numberOfLines={1}
                  style={selected ? styles.tabLabelSelected : styles.tabLabel}>
                  {tab.label}
                </AppText>
              </TouchTarget>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        style={styles.flexOne}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scrollContent}>
        {activeSection === 'overview' ? (
          <AdminOverviewSection data={ADMIN_PREVIEW_DATA.overview} />
        ) : null}

        {activeSection === 'users' ? (
          <AdminUsersSection users={ADMIN_PREVIEW_DATA.users} />
        ) : null}

        {activeSection === 'courses' ? (
          <AdminCoursesSection courses={ADMIN_PREVIEW_DATA.courses} />
        ) : null}

        {activeSection === 'analytics' ? (
          <AdminAnalyticsSection data={ADMIN_PREVIEW_DATA.analytics} />
        ) : null}

        {activeSection === 'ai_agents' ? (
          <AdminAiAgentsSection data={ADMIN_PREVIEW_DATA.aiMonitoring} />
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: masariColors.background,
  },
  flexOne: {
    flex: 1,
  },
  tabBarWrap: {
    backgroundColor: masariColors.surface,
    borderBottomWidth: 1,
    borderBottomColor: masariColors.border,
  },
  tabBarContent: {
    paddingHorizontal: masariLayout.screenPaddingX,
    paddingVertical: 10,
    gap: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },
  tabPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    minHeight: 38,
    borderRadius: masariRadii.pill,
    backgroundColor: masariColors.surfaceSubtle,
    borderWidth: 1,
    borderColor: masariColors.border,
  },
  tabPillSelected: {
    backgroundColor: masariColors.primary,
    borderColor: masariColors.primary,
  },
  tabLabel: {
    color: masariColors.textPrimary,
  },
  tabLabelSelected: {
    color: masariColors.white,
  },
  scrollContent: {
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
    paddingHorizontal: masariLayout.screenPaddingX,
    paddingVertical: 18,
    paddingBottom: 32,
  },
});
