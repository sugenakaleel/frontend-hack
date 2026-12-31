import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import {
  AppText,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  ProgressBar,
  SectionHeader,
  StatusBadge,
  type BadgeTone,
} from '@/components/ui';
import { useAppLocale } from '@/hooks/useAppLocale';
import { masariColors, masariRadii, masariShadows } from '@/styles/tokens';
import {
  sanitizeAgentDisplayText,
  type AgentActivityFeedResponse,
  type AgentActivityItem,
  type AgentActivityStatus,
  type AgentActivityStepStatus,
} from './agentActivityTypes';

export interface AgentActivityPanelProps {
  readonly data?: AgentActivityFeedResponse;
  readonly isLoading?: boolean;
  readonly errorMessage?: string | null;
  readonly onRetry?: () => void;
}

function statusToTone(status: AgentActivityStatus): BadgeTone {
  switch (status) {
    case 'completed':
      return 'success';
    case 'in_progress':
      return 'primary';
    case 'blocked':
    case 'failed':
      return 'error';
    case 'queued':
    default:
      return 'neutral';
  }
}

function stepIconName(status: AgentActivityStepStatus): keyof typeof Ionicons.glyphMap {
  switch (status) {
    case 'completed':
      return 'checkmark-circle';
    case 'in_progress':
      return 'time-outline';
    case 'blocked':
      return 'ban-outline';
    case 'pending':
    default:
      return 'ellipse-outline';
  }
}

function stepIconColor(status: AgentActivityStepStatus): string {
  switch (status) {
    case 'completed':
      return masariColors.success;
    case 'in_progress':
      return masariColors.primary;
    case 'blocked':
      return masariColors.error;
    case 'pending':
    default:
      return masariColors.textSecondary;
  }
}

export function AgentActivityPanel({
  data,
  isLoading = false,
  errorMessage = null,
  onRetry,
}: AgentActivityPanelProps): React.JSX.Element {
  const { t } = useTranslation('common');
  const locale = useAppLocale();

  if (isLoading) {
    return <LoadingSkeleton rows={4} />;
  }

  if (errorMessage) {
    return (
      <ErrorState
        title={t('activityPanel.errorTitle')}
        message={errorMessage}
        retryLabel={t('study.retry')}
        onRetry={onRetry}
      />
    );
  }

  const activities = data?.activities ?? [];
  const explicitBlocked = data?.blockedActions ?? [];
  const blockedIds = new Set(explicitBlocked.map((item) => item.id));
  const blockedItems = [
    ...explicitBlocked,
    ...activities.filter((item) => item.status === 'blocked' && !blockedIds.has(item.id)),
  ];
  const regularItems = activities.filter(
    (item) => item.status !== 'blocked' && !blockedIds.has(item.id),
  );

  if (blockedItems.length === 0 && regularItems.length === 0) {
    return (
      <EmptyState
        icon="pulse-outline"
        title={t('activityPanel.emptyTitle')}
        description={t('activityPanel.emptyBody')}
      />
    );
  }

  const renderMetaField = (label: string, value: string) => (
    <View style={[styles.metaRow, { flexDirection: locale.rowDirection }]}>
      <AppText variant="caption" weight="700" style={styles.metaLabel}>
        {label}:
      </AppText>
      <AppText
        variant="bodySmall"
        style={[styles.metaValue, { textAlign: locale.textAlignStart }]}>
        {sanitizeAgentDisplayText(value)}
      </AppText>
    </View>
  );

  const renderActivityCard = (item: AgentActivityItem, isBlockedCard: boolean) => {
    const statusLabel = t(`activityPanel.status.${item.status}`);
    const pct =
      typeof item.progressPercent === 'number'
        ? Math.max(0, Math.min(100, Math.round(item.progressPercent)))
        : null;

    return (
      <View
        key={item.id}
        style={[
          styles.card,
          masariShadows.card,
          isBlockedCard ? styles.blockedCard : null,
        ]}>
        <View style={[styles.cardHeader, { flexDirection: locale.rowDirection }]}>
          <View style={[styles.agentBadgeRow, { flexDirection: locale.rowDirection }]}>
            <Ionicons
              name={isBlockedCard ? 'ban-outline' : 'sparkles-outline'}
              size={18}
              color={isBlockedCard ? masariColors.error : masariColors.primary}
            />
            <AppText variant="subtitle" weight="700" style={{ textAlign: locale.textAlignStart }}>
              {sanitizeAgentDisplayText(item.agent)}
            </AppText>
          </View>
          <StatusBadge
            tone={isBlockedCard ? 'error' : statusToTone(item.status)}
            label={statusLabel}
          />
        </View>

        {renderMetaField(t('activityPanel.fields.action'), item.action)}
        {renderMetaField(t('activityPanel.fields.tool'), item.tool)}
        {renderMetaField(
          t('activityPanel.fields.reason'),
          isBlockedCard && item.blockedReason ? item.blockedReason : item.reason,
        )}
        {item.time || item.updatedAt
          ? renderMetaField(
              t('activityPanel.fields.time'),
              item.time ?? item.updatedAt ?? '',
            )
          : null}
        {item.cost
          ? renderMetaField(t('activityPanel.fields.cost'), item.cost)
          : null}

        {pct !== null && !isBlockedCard ? (
          <View style={styles.progressBlock}>
            <View style={[styles.cardHeader, { flexDirection: locale.rowDirection }]}>
              <AppText variant="caption" muted>
                {t('activityPanel.fields.progress')}
              </AppText>
              <AppText variant="caption" weight="700">
                {pct}%
              </AppText>
            </View>
            <ProgressBar value={pct} tone={item.status === 'completed' ? 'success' : 'primary'} />
          </View>
        ) : null}

        {item.steps && item.steps.length > 0 ? (
          <View style={styles.stepsList}>
            <AppText variant="caption" weight="700" style={{ textAlign: locale.textAlignStart }}>
              {t('activityPanel.stepsTitle')}
            </AppText>
            {item.steps.map((step) => {
              const stepMeta = [
                step.agent ? `${t('activityPanel.fields.agent')}: ${sanitizeAgentDisplayText(step.agent)}` : null,
                step.tool ? `${t('activityPanel.fields.tool')}: ${sanitizeAgentDisplayText(step.tool)}` : null,
                step.time ? `${t('activityPanel.fields.time')}: ${sanitizeAgentDisplayText(step.time)}` : null,
                step.cost ? `${t('activityPanel.fields.cost')}: ${sanitizeAgentDisplayText(step.cost)}` : null,
              ]
                .filter(Boolean)
                .join(' · ');

              return (
                <View key={step.id} style={styles.stepItem}>
                  <View style={[styles.stepRow, { flexDirection: locale.rowDirection }]}>
                    <Ionicons
                      name={stepIconName(step.status)}
                      size={16}
                      color={stepIconColor(step.status)}
                    />
                    <AppText
                      variant="caption"
                      style={[styles.flexOne, { textAlign: locale.textAlignStart }]}>
                      {sanitizeAgentDisplayText(step.label)}
                    </AppText>
                  </View>
                  {stepMeta ? (
                    <AppText
                      variant="caption"
                      muted
                      style={{ textAlign: locale.textAlignStart }}>
                      {stepMeta}
                    </AppText>
                  ) : null}
                </View>
              );
            })}
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <View style={styles.root}>
      {blockedItems.length > 0 ? (
        <View style={styles.section}>
          <SectionHeader title={t('activityPanel.blockedTitle')} />
          {blockedItems.map((item) => renderActivityCard(item, true))}
        </View>
      ) : null}

      {regularItems.length > 0 ? (
        <View style={styles.section}>
          <SectionHeader title={t('activityPanel.activitiesTitle')} />
          {regularItems.map((item) => renderActivityCard(item, false))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 18,
  },
  section: {
    gap: 10,
  },
  flexOne: {
    flex: 1,
  },
  card: {
    backgroundColor: masariColors.surface,
    borderRadius: masariRadii.lg,
    borderWidth: 1,
    borderColor: masariColors.border,
    padding: 16,
    gap: 10,
  },
  blockedCard: {
    backgroundColor: masariColors.errorBg,
    borderColor: masariColors.errorBorder,
  },
  cardHeader: {
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  agentBadgeRow: {
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  metaRow: {
    gap: 6,
    alignItems: 'flex-start',
  },
  metaLabel: {
    color: masariColors.textSecondary,
    minWidth: 58,
  },
  metaValue: {
    flex: 1,
    color: masariColors.textPrimary,
  },
  progressBlock: {
    gap: 6,
    marginTop: 2,
  },
  stepsList: {
    gap: 6,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: masariColors.border,
  },
  stepItem: {
    gap: 2,
  },
  stepRow: {
    alignItems: 'center',
    gap: 8,
  },
});
