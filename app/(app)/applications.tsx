import { useRouter } from 'expo-router';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, StyleSheet, View } from 'react-native';

import {
  AppHeader,
  AppText,
  EmptyState,
  ScreenContainer,
  SecondaryButton,
  SectionHeader,
  StatusBadge,
} from '@/components/ui';
import { applicationLinkFor } from '@/features/home/opportunityFeed';
import { useAppLocale } from '@/hooks/useAppLocale';
import { useStudentWorkspaceStore } from '@/store/useStudentWorkspaceStore';
import { masariColors, masariRadii, masariShadows } from '@/styles/tokens';

export default function ApplicationTrackerScreen(): React.JSX.Element {
  const { t } = useTranslation('common');
  const locale = useAppLocale();
  const router = useRouter();
  const applications = useStudentWorkspaceStore((s) => s.applications);
  const savedOpportunities = useStudentWorkspaceStore((s) => s.savedOpportunities);
  const openExploreDestination = useStudentWorkspaceStore((s) => s.openExploreDestination);

  const hasAny = applications.length > 0 || savedOpportunities.length > 0;

  return (
    <ScreenContainer scrollable edges={['top', 'bottom', 'left', 'right']} contentStyle={styles.container}>
      <AppHeader
        title={t('mustaqbali.applications.title')}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/(app)'))}
        backLabel={t('profile.backToHome')}
      />

      <View style={styles.body}>
        <AppText variant="bodySmall" muted style={{ textAlign: locale.textAlignStart }}>
          {t('mustaqbali.applications.subtitle')}
        </AppText>

        {!hasAny ? (
          <EmptyState
            icon="clipboard-outline"
            title={t('mustaqbali.applications.emptyTitle')}
            description={t('mustaqbali.applications.emptyBody')}
            actionLabel={t('home.exploreAllAction')}
            onAction={() => {
              openExploreDestination({ savedOnly: false });
              router.replace('/(app)');
            }}
          />
        ) : (
          <>
            {applications.length > 0 ? (
              <View style={styles.section}>
                <SectionHeader title={t('mustaqbali.applications.appliedSection')} />
                {applications.map((app) => (
                  <View key={app.application_id} style={[styles.card, masariShadows.card]}>
                    <View style={[styles.rowBetween, { flexDirection: locale.rowDirection }]}>
                      <AppText
                        variant="subtitle"
                        weight="700"
                        style={[styles.flexOne, { textAlign: locale.textAlignStart }]}>
                        {app.opportunity_title || app.opportunity_id}
                      </AppText>
                      <StatusBadge tone="primary" label={app.status} />
                    </View>
                    <AppText variant="caption" muted style={{ textAlign: locale.textAlignStart }}>
                      {[
                        app.organization,
                        app.updated_at ? new Date(app.updated_at).toLocaleDateString(locale.localeTag) : '',
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </AppText>
                  </View>
                ))}
              </View>
            ) : null}

            {savedOpportunities.length > 0 ? (
              <View style={styles.section}>
                <SectionHeader title={t('mustaqbali.applications.savedSection')} />
                {savedOpportunities.map((rec) => {
                  const opp = rec.opportunity;
                  const link = applicationLinkFor(opp);
                  return (
                    <View key={rec.opportunity_id} style={[styles.card, masariShadows.card]}>
                      <View style={[styles.rowBetween, { flexDirection: locale.rowDirection }]}>
                        <AppText
                          variant="subtitle"
                          weight="700"
                          style={[styles.flexOne, { textAlign: locale.textAlignStart }]}>
                          {opp.title}
                        </AppText>
                        <StatusBadge tone="violet" label={t('home.filterSaved')} />
                      </View>
                      <AppText variant="caption" muted style={{ textAlign: locale.textAlignStart }}>
                        {[
                          opp.organization || opp.employer || opp.provider,
                          opp.location || opp.emirate,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </AppText>
                      {link ? (
                        <SecondaryButton
                          compact
                          icon="open-outline"
                          label={t('mustaqbali.applications.openOfficial')}
                          onPress={() => {
                            void Linking.openURL(link);
                          }}
                        />
                      ) : null}
                    </View>
                  );
                })}
              </View>
            ) : null}
          </>
        )}
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: 0, paddingVertical: 0, maxWidth: '100%' },
  body: { padding: 20, gap: 18, maxWidth: 720, width: '100%', alignSelf: 'center' },
  section: { gap: 10 },
  card: {
    backgroundColor: masariColors.surface,
    borderRadius: masariRadii.lg,
    borderWidth: 1,
    borderColor: masariColors.border,
    padding: 16,
    gap: 8,
  },
  rowBetween: { alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  flexOne: { flex: 1, minWidth: 0 },
});
