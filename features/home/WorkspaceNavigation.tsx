import { MasariLiveAudio } from '@/modules/masari-live-audio';
import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { useRouter } from 'expo-router';
import { AppHeader, AppText, BottomNavigation, IconButton, QuickActionCard, type BottomNavDestination } from '@/components/ui';
import { WorkspaceDrawer } from '@/features/home/WorkspaceDrawer';
import { WorkspaceSearchModal } from '@/features/home/WorkspaceSearchModal';
import { masariColors, masariRadii } from '@/styles/tokens';
import { useAppLocale } from '@/hooks/useAppLocale';
import { useStudentWorkspaceStore } from '@/store/useStudentWorkspaceStore';

export function WorkspaceHeader({ onNotificationsPress, hasUnreadNotifications }: {
  readonly onNotificationsPress: () => void; readonly hasUnreadNotifications: boolean;
}): React.JSX.Element {
  const { t } = useTranslation('common');
  const activeTab = useStudentWorkspaceStore((s) => s.activeTab);
  const editing = useStudentWorkspaceStore((s) => s.profileEditMode);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const title = activeTab === 'profile' ? t(editing ? 'onboarding.manualEditTitle' : 'profileView.pageTitle')
    : activeTab === 'explore' ? t('home.exploreTitle') : activeTab === 'learning' ? t('home.learningTitle')
      : t('home.navHome');

  return (
    <>
      <AppHeader
        title={title}
        onMenuPress={() => setDrawerOpen(true)}
        menuLabel={t('mustaqbali.header.menuLabel')}
        onNotificationsPress={activeTab === 'home' ? onNotificationsPress : undefined}
        notificationsLabel={t('home.notificationsTitle')}
        hasUnreadNotifications={hasUnreadNotifications}
        rightAction={activeTab !== 'profile' &&
          <IconButton
            icon="search-outline"
            variant="subtle"
            accessibilityLabel={t('mustaqbali.header.searchLabel')}
            onPress={() => setSearchOpen(true)}
          />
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
      action={{ label: locale.isRTL ? 'إنشاء' : 'Create', hint: MasariLiveAudio.isAvailable() ? t('home.quickActionsHint') : t('home.quickActions'),
        onPress: () => setOptionsOpen(true), onLongPress: () => openGuidance(MasariLiveAudio.isAvailable() ? 'voice' : 'text') }} />
    <Modal transparent animationType="fade" visible={optionsOpen} onRequestClose={close}>
      <View style={styles.backdrop}>
        <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={close} />
        <ScrollView accessibilityViewIsModal style={styles.sheetFrame} contentContainerStyle={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]} >
          <View style={[styles.heading, { flexDirection: locale.rowDirection }]}>
            <AppText accessibilityRole="header" variant="subtitle" weight="700">{t('home.quickActions')}</AppText>
            <IconButton icon="close" accessibilityLabel={t('home.closeModal')} onPress={close} />
          </View>
          <QuickActionCard icon="document-text-outline" tone="success"
            title={locale.isRTL ? 'إنشاء سيرة ذاتية' : 'Create CV'}
            description={locale.isRTL ? 'اختر التصميم وعدّل المحتوى ثم نزّل السيرة.' : 'Choose a layout, edit your details, and export a PDF.'}
            onPress={() => { close(); router.push('/(app)/career-branding'); }} />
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
        </ScrollView>
      </View>
    </Modal>
  </>;
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.40)' },
  sheetFrame: { flexGrow: 0, maxHeight: '90%', width: '100%', maxWidth: 640, alignSelf: 'center', borderTopStartRadius: masariRadii.xl, borderTopEndRadius: masariRadii.xl, overflow: 'hidden' },
  sheet: { padding: 20, gap: 12, backgroundColor: masariColors.surface,
    borderTopStartRadius: masariRadii.xl, borderTopEndRadius: masariRadii.xl },
  heading: { alignItems: 'center', justifyContent: 'space-between' },
});
