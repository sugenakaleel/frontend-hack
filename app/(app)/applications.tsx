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
import { OpportunityWatch } from '@/features/home/OpportunityTools';
import { apiClient } from '@/services/apiClient';
import { homepageApi } from '@/services/homepageApi';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAppLocale } from '@/hooks/useAppLocale';
import { useStudentWorkspaceStore } from '@/store/useStudentWorkspaceStore';
import { masariColors, masariRadii, masariShadows } from '@/styles/tokens';

const stages = [
  ['saved', 'Saved', 'محفوظ'],
  ['preparing', 'Preparing', 'قيد التحضير'],
  ['submitted', 'Submitted', 'تم التقديم'],
  ['under_review', 'Under review', 'قيد المراجعة'],
  ['accepted', 'Accepted', 'مقبول'],
  ['declined', 'Declined', 'مرفوض'],
  ['withdrawn', 'Withdrawn', 'مسحوب'],
] as const;

export default function ApplicationTrackerScreen(): React.JSX.Element {
  const { t } = useTranslation('common');
  const locale = useAppLocale();
  const router = useRouter();
  const owner = useStudentWorkspaceStore((s) => s.ownerUid);
  const client = useQueryClient();
  const key = ['tracked-applications', owner];
  const records = useQuery({
    queryKey: key,
    queryFn: () => homepageApi.listOpportunityApplications(),
    enabled: !!owner,
  });
  const applications = records.data ?? [];
  const [editing, setEditing] = React.useState('');
  const save = useMutation({
    mutationFn: ({
      id,
      status,
      create,
    }: {
      id: string;
      status: string;
      create?: boolean;
    }) =>
      apiClient.request(
        '/api/v1/opportunities/applications' +
          (create ? '' : `/${encodeURIComponent(id)}`),
        {
          method: create ? 'POST' : 'PATCH',
          body: create ? { opportunity_id: id, status } : { status },
        },
      ),
    onSuccess: async () => {
      setEditing('');
      await client.invalidateQueries({ queryKey: key });
      const data = client.getQueryData<typeof applications>(key);
      if (data && useStudentWorkspaceStore.getState().ownerUid === owner)
        useStudentWorkspaceStore.setState({ applications: data });
    },
  });
  const savedOpportunities = useStudentWorkspaceStore(
    (s) => s.savedOpportunities,
  );
  const openExploreDestination = useStudentWorkspaceStore(
    (s) => s.openExploreDestination,
  );

  const hasAny = applications.length > 0 || savedOpportunities.length > 0;

  return (
    <ScreenContainer
      scrollable
      edges={['top', 'bottom', 'left', 'right']}
      contentStyle={styles.container}
    >
      <AppHeader
        title={t('mustaqbali.applications.title')}
        onBack={() =>
          router.canGoBack() ? router.back() : router.replace('/(app)')
        }
        backLabel={t('profile.backToHome')}
      />

      <View style={styles.body}>
        <AppText
          variant="bodySmall"
          muted
          style={{ textAlign: locale.textAlignStart }}
        >
          {t('mustaqbali.applications.subtitle')}
        </AppText>

        <OpportunityWatch />
        {(save.error || records.error) && (
          <AppText accessibilityRole="alert">
            {(save.error || records.error)?.message}
          </AppText>
        )}
        {records.isPending ? (
          <AppText>
            {locale.isRTL ? 'جارٍ التحميل…' : 'Loading applications…'}
          </AppText>
        ) : !hasAny ? (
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
                <SectionHeader
                  title={t('mustaqbali.applications.appliedSection')}
                />
                {applications.map((app) => (
                  <View
                    key={app.application_id}
                    style={[styles.card, masariShadows.card]}
                  >
                    <View
                      style={[
                        styles.rowBetween,
                        { flexDirection: locale.rowDirection },
                      ]}
                    >
                      <AppText
                        variant="subtitle"
                        weight="700"
                        style={[
                          styles.flexOne,
                          { textAlign: locale.textAlignStart },
                        ]}
                      >
                        {app.opportunity_title || app.opportunity_id}
                      </AppText>
                      <StatusBadge
                        tone="primary"
                        label={
                          stages.find((s) => s[0] === app.status)?.[
                            locale.isRTL ? 2 : 1
                          ] ?? app.status
                        }
                      />
                    </View>
                    <SecondaryButton
                      compact
                      label={locale.isRTL ? 'تغيير المرحلة' : 'Change stage'}
                      onPress={() =>
                        setEditing(
                          editing === app.application_id
                            ? ''
                            : app.application_id,
                        )
                      }
                    />
                    {editing === app.application_id &&
                      stages
                        .filter((s) => s[0] !== app.status)
                        .map((s) => (
                          <SecondaryButton
                            key={s[0]}
                            compact
                            disabled={save.isPending}
                            label={s[locale.isRTL ? 2 : 1]}
                            onPress={() =>
                              save.mutate({
                                id: app.application_id,
                                status: s[0],
                              })
                            }
                          />
                        ))}
                    <AppText
                      variant="caption"
                      muted
                      style={{ textAlign: locale.textAlignStart }}
                    >
                      {[
                        app.organization,
                        app.updated_at
                          ? new Date(app.updated_at).toLocaleDateString(
                              locale.localeTag,
                            )
                          : '',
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
                <SectionHeader
                  title={t('mustaqbali.applications.savedSection')}
                />
                {savedOpportunities.map((rec) => {
                  const opp = rec.opportunity;
                  const link = applicationLinkFor(opp);
                  return (
                    <View
                      key={rec.opportunity_id}
                      style={[styles.card, masariShadows.card]}
                    >
                      <View
                        style={[
                          styles.rowBetween,
                          { flexDirection: locale.rowDirection },
                        ]}
                      >
                        <AppText
                          variant="subtitle"
                          weight="700"
                          style={[
                            styles.flexOne,
                            { textAlign: locale.textAlignStart },
                          ]}
                        >
                          {opp.title}
                        </AppText>
                        <StatusBadge
                          tone="violet"
                          label={t('home.filterSaved')}
                        />
                      </View>
                      <AppText
                        variant="caption"
                        muted
                        style={{ textAlign: locale.textAlignStart }}
                      >
                        {[
                          opp.organization || opp.employer || opp.provider,
                          opp.location || opp.emirate,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </AppText>
                      {!applications.some(
                        (a) => a.opportunity_id === rec.opportunity_id,
                      ) && (
                        <SecondaryButton
                          compact
                          disabled={save.isPending || records.isError}
                          label={
                            locale.isRTL
                              ? 'بدء تتبع الطلب'
                              : 'Start tracking application'
                          }
                          onPress={() =>
                            save.mutate({
                              id: rec.opportunity_id,
                              status: 'preparing',
                              create: true,
                            })
                          }
                        />
                      )}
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
  body: {
    padding: 20,
    gap: 18,
    maxWidth: 720,
    width: '100%',
    alignSelf: 'center',
  },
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
