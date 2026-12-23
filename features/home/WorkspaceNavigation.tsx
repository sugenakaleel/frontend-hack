import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { useRouter } from 'expo-router';
import { AppHeader, AppText, BottomNavigation, IconButton, QuickActionCard, type BottomNavDestination } from '@/components/ui';
import { WorkspaceDrawer } from '@/features/home/WorkspaceDrawer';
import { WorkspaceSearchModal } from '@/features/home/WorkspaceSearchModal';
import { masariColors, masariRadii } from '@/styles/tokens';
import { useAppLocale } from '@/hooks/useAppLocale';
import { useStudentWorkspaceStore } from '@/store/useStudentWorkspaceStore';

export function WorkspaceHeader({ firstName, onNotificationsPress, hasUnreadNotifications }: {
  readonly firstName: string; readonly onNotificationsPress: () => void; readonly hasUnreadNotifications: boolean;
}): React.JSX.Element {
  const { t } = useTranslation('common');
  const locale = useAppLocale();
  const activeTab = useStudentWorkspaceStore((s) => s.activeTab);
  const profile = useStudentWorkspaceStore((s) => s.profile);
  const router = useRouter();
  const editing = useStudentWorkspaceStore((s) => s.profileEditMode);
  const setActiveTab = useStudentWorkspaceStore((s) => s.setActiveTab);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const initials = (profile?.full_name || firstName || 'M')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  const title = activeTab === 'profile' ? t(editing ? 'onboarding.manualEditTitle' : 'profileView.pageTitle')
    : activeTab === 'explore' ? t('home.exploreTitle') : activeTab === 'learning' ? t('home.learningTitle')
      : t('home.welcomeBackTitle', { name: firstName });

  return (
    <>
      <AppHeader
        title={title}
        subtitle={activeTab === 'home' ? t('home.welcomeBackSubtitle') : undefined}
        showBrandMark={activeTab !== 'profile'}
        onMenuPress={() => setDrawerOpen(true)}
        menuLabel={t('mustaqbali.header.menuLabel')}
        onBack={activeTab === 'profile' ? () => setActiveTab('home') : undefined}
        backLabel={t('profile.backToHome')}
        onNotificationsPress={activeTab === 'home' ? onNotificationsPress : undefined}
        notificationsLabel={t('home.notificationsTitle')}
        hasUnreadNotifications={hasUnreadNotifications}
        avatarUrl={profile?.has_approved_profile_photo ? profile.profile_photo_url : null}
        avatarInitials={initials}
        avatarLabel={t('home.navProfile')}
        onAvatarPress={() => setActiveTab('profile')}
        rightAction={
          <View style={{ flexDirection: locale.rowDirection, alignItems: 'center', gap: 6 }}>
            <IconButton
              icon="search-outline"
              variant="subtle"
              accessibilityLabel={t('mustaqbali.header.searchLabel')}
              onPress={() => setSearchOpen(true)}
            />
            <IconButton
              icon="sparkles-outline"
              variant="subtle"
              iconColor={masariColors.primary}
              accessibilityLabel={t('mustaqbali.header.quickCoach')}
              onPress={() => router.push({ pathname: '/(app)/guidance', params: { mode: 'text' } })}
            />
            {activeTab === 'learning' ? (
              <IconButton
                icon="ribbon-outline"
                accessibilityLabel={t('study.passport')}
                onPress={() => router.push('/(app)/skills-passport')}
              />
            ) : null}
          </View>
        }
      />
      <WorkspaceDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} />
      <WorkspaceSearchModal visible={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
}

export function WorkspaceNavigation({ onSelect, selectedTab }: {
  readonly onSelect: (tab: BottomNavDestination) => void;
  readonly selectedTab?: BottomNavDestination;
}): React.JSX.Element {
  const { t } = useTranslation('common');
  const activeTab = useStudentWorkspaceStore((s) => s.activeTab);
  const router = useRouter();
  const locale = useAppLocale();
  const insets = useSafeAreaInsets();
  const [optionsOpen, setOptionsOpen] = useState(false);
  const close = () => setOptionsOpen(false);
  const openGuidance = (mode: 'voice' | 'text') => {
    close();
    router.push({ pathname: '/(app)/guidance', params: { mode } });
  };

  return <>
    <BottomNavigation activeTab={selectedTab ?? activeTab} onSelect={onSelect}
      labels={{ home: t('home.navHome'), explore: t('home.navExplore'), learning: t('home.navLearning'), profile: t('home.navProfile') }}
      action={{ label: locale.isRTL ? 'إنشاء' : 'Create', hint: t('home.quickActionsHint'),
        onPress: () => setOptionsOpen(true), onLongPress: () => openGuidance('voice') }} />
    <Modal transparent animationType="fade" visible={optionsOpen} onRequestClose={close}>
      <View style={styles.backdrop}>
        <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={close} />
        <View accessibilityViewIsModal style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <View style={[styles.heading, { flexDirection: locale.rowDirection }]}>
            <AppText accessibilityRole="header" variant="subtitle" weight="700">{t('home.quickActions')}</AppText>
            <IconButton icon="close" accessibilityLabel={t('home.closeModal')} onPress={close} />
          </View>
          <QuickActionCard
            icon="briefcase-outline"
            tone="violet"
            title={t('home.interviewAction')}
            description={t('home.interviewDesc')}
            onPress={() => { close(); router.push('/(app)/interviews'); }}
          />
          <QuickActionCard
            icon="chatbubbles-outline"
            tone="primary"
            title={t('home.guidanceAction')}
            description={t('home.guidanceDesc')}
            onPress={() => openGuidance('text')}
          />
          <QuickActionCard
            icon="school-outline"
            tone="success"
            title={t('home.learningPlanAction')}
            description={t('home.learningPlanDesc')}
            onPress={() => { close(); router.push('/(app)/learning-journey'); }}
          />
        </View>
      </View>
    </Modal>
  </>;
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.40)' },
  sheet: { padding: 20, gap: 12, backgroundColor: masariColors.surface,
    borderTopStartRadius: masariRadii.xl, borderTopEndRadius: masariRadii.xl },
  heading: { alignItems: 'center', justifyContent: 'space-between' },
});
