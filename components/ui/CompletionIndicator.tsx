import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { useAppLocale } from '@/hooks/useAppLocale';
import { masariColors, masariRadii } from '@/styles/tokens';

export interface CompletionIndicatorProps {
  readonly title: string;
  readonly percentage: number;
  readonly requiredStatusLabel: string;
  readonly isRequiredComplete: boolean;
  readonly optionalSummaryLabel?: string;
}

export function CompletionIndicator({
  title,
  percentage,
  requiredStatusLabel,
  isRequiredComplete,
  optionalSummaryLabel,
}: CompletionIndicatorProps): React.JSX.Element {
  const locale = useAppLocale();
  const clamped = Math.max(0, Math.min(100, Math.round(percentage)));

  return (
    <View style={styles.wrap}>
      <View style={[styles.topRow, { flexDirection: locale.rowDirection }]}>
        <View style={styles.leftCol}>
          <AppText
            variant="subtitle"
            weight="700"
            style={[styles.title, { textAlign: locale.textAlignStart }]}>
            {title}
          </AppText>
          <View style={[styles.metaRow, { flexDirection: locale.rowDirection }]}>
            <View
              style={[
                styles.statusBadge,
                isRequiredComplete ? styles.badgeOk : styles.badgePending,
              ]}>
              <AppText
                variant="caption"
                weight="600"
                style={
                  isRequiredComplete ? styles.badgeOkText : styles.badgePendingText
                }>
                {requiredStatusLabel}
              </AppText>
            </View>
          </View>
        </View>

        <View style={styles.percentPill}>
          <AppText variant="bodySmall" weight="700" style={styles.percentText}>
            {clamped}%
          </AppText>
        </View>
      </View>

      <View style={styles.track}>
        <View
          style={[
            styles.fill,
            { width: `${Math.max(4, clamped)}%` },
          ]}
        />
      </View>

      {optionalSummaryLabel ? (
        <AppText
          variant="caption"
          style={[styles.optionalText, { textAlign: locale.textAlignStart }]}>
          {optionalSummaryLabel}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 10,
  },
  topRow: {
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  leftCol: {
    flex: 1,
    gap: 4,
  },
  title: {
    fontSize: 16,
    lineHeight: 22,
    color: masariColors.textPrimary,
  },
  metaRow: {
    flexWrap: 'wrap',
    gap: 6,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: masariRadii.pill,
  },
  badgeOk: {
    backgroundColor: masariColors.softSage,
  },
  badgePending: {
    backgroundColor: masariColors.warningBg,
  },
  badgeOkText: {
    color: masariColors.primary,
    fontSize: 11.5,
  },
  badgePendingText: {
    color: masariColors.warning,
    fontSize: 11.5,
  },
  percentPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: masariRadii.pill,
    backgroundColor: masariColors.softLavender,
  },
  percentText: {
    color: masariColors.violet,
    fontSize: 13,
  },
  track: {
    height: 7,
    borderRadius: masariRadii.pill,
    backgroundColor: masariColors.softSage,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: masariRadii.pill,
    backgroundColor: masariColors.primary,
  },
  optionalText: {
    color: masariColors.textSecondary,
    lineHeight: 18,
  },
});
