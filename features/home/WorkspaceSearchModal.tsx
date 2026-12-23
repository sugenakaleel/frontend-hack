import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AppText,
  EmptyState,
  IconButton,
  SearchBar,
  StatusBadge,
  TouchTarget,
} from '@/components/ui';
import { useAuth } from '@/features/auth/context/AuthContext';
import { MUSTAQBALI_NAV_GROUPS } from '@/features/home/WorkspaceDrawer';
import { useAppLocale } from '@/hooks/useAppLocale';
import { learningApi } from '@/services/learningApi';
import { useStudentWorkspaceStore } from '@/store/useStudentWorkspaceStore';
import { masariColors, masariRadii } from '@/styles/tokens';

export interface WorkspaceSearchModalProps {
  readonly visible: boolean;
  readonly onClose: () => void;
}

export function WorkspaceSearchModal({
  visible,
  onClose,
}: WorkspaceSearchModalProps): React.JSX.Element {
  const { t } = useTranslation('common');
  const locale = useAppLocale();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const owner = session?.uid ?? '';

  const [query, setQuery] = useState('');
  const setActiveTab = useStudentWorkspaceStore((s) => s.setActiveTab);
  const openExploreDestination = useStudentWorkspaceStore((s) => s.openExploreDestination);
  const recommendedOpportunities = useStudentWorkspaceStore(
    (s) => s.recommendedOpportunities,
  );

  const journeysQuery = useQuery({
    queryKey: ['study-journeys', owner],
    queryFn: learningApi.list,
    enabled: visible && !!owner,
  });

  const q = query.trim().toLowerCase();

  const matchingModules = useMemo(() => {
    const all = MUSTAQBALI_NAV_GROUPS.flatMap((g) => g.items).filter((i) => !i.planned);
    if (!q) return all.slice(0, 6);
    return all.filter((item) => t(item.labelKey).toLowerCase().includes(q));
  }, [q, t]);

  const matchingJourneys = useMemo(() => {
    const list = journeysQuery.data?.journeys ?? [];
    if (!q) return list.slice(0, 3);
    return list.filter((j) => j.career_goal.toLowerCase().includes(q)).slice(0, 5);
  }, [journeysQuery.data?.journeys, q]);

  const matchingOpportunities = useMemo(() => {
    if (!q) return [];
    return recommendedOpportunities
      .filter((opp) =>
        `${opp.title} ${opp.organization ?? ''} ${opp.location ?? ''}`
          .toLowerCase()
          .includes(q),
      )
      .slice(0, 5);
  }, [q, recommendedOpportunities]);

  const hasAny =
    matchingModules.length > 0 ||
    matchingJourneys.length > 0 ||
    matchingOpportunities.length > 0;

  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      onRequestClose={onClose}>
      <View style={[styles.backdrop, { paddingTop: Math.max(insets.top + 12, 24) }]}>
        <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={onClose} />
        <View
          accessibilityViewIsModal
          style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <View style={[styles.headerRow, { flexDirection: locale.rowDirection }]}>
            <AppText variant="subtitle" weight="700" accessibilityRole="header">
              {t('mustaqbali.header.searchLabel')}
            </AppText>
            <IconButton
              icon="close"
              accessibilityLabel={t('home.closeModal')}
              onPress={onClose}
            />
          </View>

          <SearchBar
            value={query}
            onChangeText={setQuery}
            placeholder={t('mustaqbali.header.searchPlaceholder')}
            clearLabel={t('home.closeModal')}
          />

          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.resultsScroll}>
            {!hasAny ? (
              <EmptyState
                icon="search-outline"
                title={t('mustaqbali.header.noSearchResults')}
                description={t('mustaqbali.header.searchPlaceholder')}
              />
            ) : (
              <>
                {matchingModules.length > 0 ? (
                  <View style={styles.section}>
                    <AppText
                      variant="caption"
                      weight="700"
                      style={[styles.sectionTitle, { textAlign: locale.textAlignStart }]}>
                      {t('mustaqbali.header.modulesSection')}
                    </AppText>
                    {matchingModules.map((item) => (
                      <TouchTarget
                        key={item.key}
                        accessibilityRole="button"
                        accessibilityLabel={t(item.labelKey)}
                        onPress={() => {
                          onClose();
                          if (item.tab) {
                            setActiveTab(item.tab);
                          } else if (item.route) {
                            router.push(item.route as never);
                          }
                        }}
                        style={[styles.rowItem, { flexDirection: locale.rowDirection }]}>
                        <View style={styles.iconBox}>
                          <Ionicons name={item.icon} size={18} color={masariColors.primary} />
                        </View>
                        <AppText
                          variant="bodySmall"
                          weight="600"
                          style={[styles.flexOne, { textAlign: locale.textAlignStart }]}>
                          {t(item.labelKey)}
                        </AppText>
                        <Ionicons
                          name={locale.isRTL ? 'chevron-back' : 'chevron-forward'}
                          size={16}
                          color={masariColors.textSecondary}
                        />
                      </TouchTarget>
                    ))}
                  </View>
                ) : null}

                {matchingJourneys.length > 0 ? (
                  <View style={styles.section}>
                    <AppText
                      variant="caption"
                      weight="700"
                      style={[styles.sectionTitle, { textAlign: locale.textAlignStart }]}>
                      {t('mustaqbali.header.journeysSection')}
                    </AppText>
                    {matchingJourneys.map((j) => (
                      <TouchTarget
                        key={j.journey_id}
                        accessibilityRole="button"
                        accessibilityLabel={j.career_goal}
                        onPress={() => {
                          onClose();
                          router.push({
                            pathname: '/(app)/learning-journey',
                            params: { id: j.journey_id },
                          });
                        }}
                        style={[styles.rowItem, { flexDirection: locale.rowDirection }]}>
                        <View style={styles.iconBox}>
                          <Ionicons name="book-outline" size={18} color={masariColors.primary} />
                        </View>
                        <AppText
                          variant="bodySmall"
                          weight="600"
                          style={[styles.flexOne, { textAlign: locale.textAlignStart }]}>
                          {j.career_goal}
                        </AppText>
                        <StatusBadge label={t(`study.${j.status}`)} tone="primary" />
                      </TouchTarget>
                    ))}
                  </View>
                ) : null}

                {matchingOpportunities.length > 0 ? (
                  <View style={styles.section}>
                    <AppText
                      variant="caption"
                      weight="700"
                      style={[styles.sectionTitle, { textAlign: locale.textAlignStart }]}>
                      {t('mustaqbali.header.opportunitiesSection')}
                    </AppText>
                    {matchingOpportunities.map((opp) => (
                      <TouchTarget
                        key={opp.id}
                        accessibilityRole="button"
                        accessibilityLabel={opp.title}
                        onPress={() => {
                          onClose();
                          openExploreDestination({ savedOnly: false });
                        }}
                        style={[styles.rowItem, { flexDirection: locale.rowDirection }]}>
                        <View style={styles.iconBox}>
                          <Ionicons name="compass-outline" size={18} color={masariColors.violet} />
                        </View>
                        <View style={styles.flexOne}>
                          <AppText
                            variant="bodySmall"
                            weight="600"
                            numberOfLines={1}
                            style={{ textAlign: locale.textAlignStart }}>
                            {opp.title}
                          </AppText>
                          {opp.organization ? (
                            <AppText
                              variant="caption"
                              muted
                              numberOfLines={1}
                              style={{ textAlign: locale.textAlignStart }}>
                              {opp.organization}
                            </AppText>
                          ) : null}
                        </View>
                      </TouchTarget>
                    ))}
                  </View>
                ) : null}
              </>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(16, 42, 67, 0.45)',
    paddingHorizontal: 14,
    paddingBottom: 24,
  },
  sheet: {
    backgroundColor: masariColors.surface,
    borderRadius: masariRadii.xl,
    padding: 16,
    gap: 12,
    maxHeight: '84%',
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  headerRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  resultsScroll: {
    gap: 14,
    paddingBottom: 8,
  },
  section: {
    gap: 6,
  },
  sectionTitle: {
    color: masariColors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    fontSize: 11,
  },
  rowItem: {
    minHeight: 46,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: masariRadii.md,
    backgroundColor: masariColors.background,
    borderWidth: 1,
    borderColor: masariColors.border,
    alignItems: 'center',
    gap: 10,
  },
  iconBox: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: masariColors.softSage,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flexOne: {
    flex: 1,
    minWidth: 0,
  },
});
