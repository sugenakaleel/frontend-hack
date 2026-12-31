import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Redirect, useRouter, type Href } from 'expo-router';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import {
  AppHeader,
  AppText,
  EmptyState,
  LoadingSkeleton,
  ProgressBar,
  ScreenContainer,
  SecondaryButton,
  SectionHeader,
  StatCard,
  StatusBadge,
} from '@/components/ui';
import {
  buildDemoStudentSnapshot,
  canAccessParentDashboard,
  findInvitationForParent,
  parentPortalRepository,
  type ParentPortalAction,
} from '@/features/parent/parentPortalRepository';
import { useAppLocale } from '@/hooks/useAppLocale';
import { masariColors, masariRadii, masariShadows } from '@/styles/tokens';

const portalRepo = parentPortalRepository(AsyncStorage);

export default function ParentDashboardScreen(): React.JSX.Element {
  const { t } = useTranslation('common');
  const locale = useAppLocale();
  const router = useRouter();
  const qc = useQueryClient();

  const portalQuery = useQuery({
    queryKey: ['parent-portal-v1'],
    queryFn: () => portalRepo.load(),
  });

  const mutation = useMutation({
    mutationFn: (action: ParentPortalAction) => portalRepo.save(action),
    onSuccess: (nextState) => {
      qc.setQueryData(['parent-portal-v1'], nextState);
    },
  });

  if (portalQuery.isPending) {
    return (
      <ScreenContainer scrollable>
        <LoadingSkeleton rows={5} />
      </ScreenContainer>
    );
  }

  const state = portalQuery.data;
  if (!state) {
    return <Redirect href={'/(parent)/auth' as Href} />;
  }

  const access = canAccessParentDashboard(state);
  if (!access.allowed) {
    if (
      access.reason === 'unauthenticated' ||
      access.reason === 'unverified_otp' ||
      access.reason === 'no_invite'
    ) {
      return <Redirect href={'/(parent)/auth' as Href} />;
    }
    return <Redirect href={'/(parent)/consent' as Href} />;
  }

  const invite = findInvitationForParent(state)!;
  const snapshot =
    state.snapshotsByStudentUid[invite.studentUid] ??
    buildDemoStudentSnapshot({
      studentUid: invite.studentUid,
      studentName: invite.studentName,
    });

  const completedTasks = snapshot.tasks.filter((task) => task.done);

  return (
    <ScreenContainer scrollable edges={['top', 'bottom', 'left', 'right']} contentStyle={styles.container}>
      <AppHeader
        title={t('parentPortal.dashboardTitle')}
        subtitle={snapshot.studentName}
        showBrandMark
        rightAction={
          <StatusBadge
            tone="primary"
            icon="eye-outline"
            label={t('parentPortal.readOnlyBadge')}
          />
        }
      />

      <View style={styles.body}>
        <View style={[styles.card, masariShadows.card]}>
          <View style={[styles.rowBetween, { flexDirection: locale.rowDirection }]}>
            <View style={styles.flexOne}>
              <AppText variant="subtitle" weight="700" style={{ textAlign: locale.textAlignStart }}>
                {snapshot.studentName}
              </AppText>
              <AppText variant="caption" muted style={{ textAlign: locale.textAlignStart }}>
                {snapshot.educationLevelLabel} · {snapshot.careerGoal}
              </AppText>
            </View>
            <StatusBadge
              tone="success"
              icon="shield-checkmark-outline"
              label={t('parentPortal.statusApproved')}
            />
          </View>
        </View>

        <View style={[styles.statsRow, { flexDirection: locale.rowDirection }]}>
          <View style={styles.flexOne}>
            <StatCard
              icon="checkmark-done-outline"
              label={locale.isRTL ? 'مهام مكتملة' : 'Tasks Done'}
              value={`${completedTasks.length}/${snapshot.tasks.length}`}
              tone="primary"
            />
          </View>
          <View style={styles.flexOne}>
            <StatCard
              icon="calendar-outline"
              label={locale.isRTL ? 'مواعيد قادمة' : 'Deadlines'}
              value={String(snapshot.upcomingDeadlines.length)}
              tone="violet"
            />
          </View>
          <View style={styles.flexOne}>
            <StatCard
              icon="compass-outline"
              label={locale.isRTL ? 'رحلات التعلم' : 'Learning Paths'}
              value={String(snapshot.learningPathsCount)}
              tone="primary"
            />
          </View>
        </View>

        <SectionHeader title={t('parentPortal.tasksSection')} />
        <View style={[styles.card, masariShadows.card]}>
          {snapshot.tasks.length === 0 ? (
            <EmptyState
              icon="checkbox-outline"
              title={locale.isRTL ? 'لا توجد مهام مسجلة' : 'No tasks recorded yet'}
              description={locale.isRTL ? 'ستظهر مهام الطالب هنا بمجرد إضافتها.' : 'Student tasks will appear here once added.'}
            />
          ) : (
            snapshot.tasks.map((task) => (
              <View key={task.id} style={[styles.itemRow, { flexDirection: locale.rowDirection }]}>
                <Ionicons
                  name={task.done ? 'checkmark-circle' : 'ellipse-outline'}
                  size={18}
                  color={task.done ? masariColors.success : masariColors.textSecondary}
                />
                <AppText variant="bodySmall" style={[styles.flexOne, { textAlign: locale.textAlignStart }]}>
                  {task.title}
                </AppText>
                <StatusBadge
                  tone={task.done ? 'success' : 'neutral'}
                  label={
                    task.done
                      ? locale.isRTL ? 'مكتمل' : 'Done'
                      : locale.isRTL ? 'قيد التنفيذ' : 'Pending'
                  }
                />
              </View>
            ))
          )}
        </View>

        <SectionHeader title={t('parentPortal.deadlinesSection')} />
        <View style={[styles.card, masariShadows.card]}>
          {snapshot.upcomingDeadlines.length === 0 ? (
            <EmptyState
              icon="calendar-clear-outline"
              title={locale.isRTL ? 'لا توجد مواعيد قادمة' : 'No upcoming deadlines'}
              description={locale.isRTL ? 'لم يحفظ الطالب فرصاً بمواعيد إغلاق حالياً.' : 'No saved opportunity deadlines yet.'}
            />
          ) : (
            snapshot.upcomingDeadlines.map((item) => (
              <View key={item.id} style={[styles.itemRow, { flexDirection: locale.rowDirection }]}>
                <Ionicons name="time-outline" size={18} color={masariColors.violet} />
                <View style={styles.flexOne}>
                  <AppText variant="bodySmall" weight="600" style={{ textAlign: locale.textAlignStart }}>
                    {item.title}
                  </AppText>
                  <AppText variant="caption" muted style={{ textAlign: locale.textAlignStart }}>
                    {item.organization}
                  </AppText>
                </View>
                <StatusBadge tone="warning" label={item.deadline} />
              </View>
            ))
          )}
        </View>

        <SectionHeader title={t('parentPortal.progressSection')} />
        <View style={[styles.card, masariShadows.card]}>
          <View style={[styles.rowBetween, { flexDirection: locale.rowDirection }]}>
            <AppText variant="bodySmall" weight="700">
              {locale.isRTL ? 'اكتمال الملف المهني' : 'Profile Readiness'}
            </AppText>
            <StatusBadge tone="primary" label={`${snapshot.profileCompletionPct}%`} />
          </View>
          <ProgressBar value={snapshot.profileCompletionPct} tone="primary" />
          <View style={[styles.rowBetween, { flexDirection: locale.rowDirection }]}>
            <AppText variant="caption" muted>
              {locale.isRTL ? 'الفرص المحفوظة' : 'Saved Opportunities'}: {snapshot.savedOpportunitiesCount}
            </AppText>
            <AppText variant="caption" muted>
              {locale.isRTL ? 'طلبات التقديم' : 'Applications'}: {snapshot.applicationsCount}
            </AppText>
          </View>
        </View>

        <SectionHeader title={t('parentPortal.notificationsSection')} />
        <View style={[styles.card, masariShadows.card]}>
          {snapshot.notifications.map((notif) => (
            <View key={notif.id} style={[styles.itemRow, { flexDirection: locale.rowDirection }]}>
              <Ionicons name="notifications-outline" size={18} color={masariColors.primary} />
              <View style={styles.flexOne}>
                <AppText variant="bodySmall" weight="700" style={{ textAlign: locale.textAlignStart }}>
                  {notif.title}
                </AppText>
                <AppText variant="caption" muted style={{ textAlign: locale.textAlignStart }}>
                  {notif.body}
                </AppText>
              </View>
              <AppText variant="caption" muted>
                {notif.dateLabel}
              </AppText>
            </View>
          ))}
        </View>

        <SecondaryButton
          destructive
          icon="log-out-outline"
          label={t('parentPortal.signOutParent')}
          onPress={() => {
            void mutation.mutateAsync({ type: 'signOutParent' }).then(() => {
              router.replace('/(auth)/login');
            });
          }}
        />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: 0, paddingVertical: 0, maxWidth: '100%' },
  body: { padding: 20, gap: 14, maxWidth: 720, width: '100%', alignSelf: 'center', paddingBottom: 36 },
  flexOne: { flex: 1 },
  statsRow: { gap: 10 },
  card: {
    backgroundColor: masariColors.surface,
    borderRadius: masariRadii.lg,
    borderWidth: 1,
    borderColor: masariColors.border,
    padding: 16,
    gap: 10,
  },
  rowBetween: {
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  itemRow: {
    alignItems: 'center',
    gap: 10,
    paddingVertical: 4,
  },
});
