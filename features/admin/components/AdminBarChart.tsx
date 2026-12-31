import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import type { AdminChartPoint } from '@/features/admin/adminTypes';
import { masariColors, masariRadii, masariShadows } from '@/styles/tokens';

export interface AdminBarChartProps {
  readonly title: string;
  readonly subtitle?: string;
  readonly data: readonly AdminChartPoint[];
  readonly orientation?: 'vertical' | 'horizontal';
  readonly barColor?: string;
  readonly valueSuffix?: string;
}

export function AdminBarChart({
  title,
  subtitle,
  data,
  orientation = 'vertical',
  barColor = masariColors.primary,
  valueSuffix = '',
}: AdminBarChartProps): React.JSX.Element {
  const maxVal = Math.max(1, ...data.map((item) => item.value));

  return (
    <View style={[styles.card, masariShadows.card]}>
      <View style={styles.header}>
        <AppText variant="subtitle" weight="700">
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="caption" muted>
            {subtitle}
          </AppText>
        ) : null}
      </View>

      {orientation === 'vertical' ? (
        <View style={styles.verticalChart}>
          {data.map((point) => {
            const heightPct = Math.max(8, Math.round((point.value / maxVal) * 100));
            return (
              <View key={point.label} style={styles.verticalCol}>
                <AppText variant="caption" weight="600" style={styles.valueText}>
                  {`${point.value}${valueSuffix}`}
                </AppText>
                <View style={styles.verticalTrack}>
                  <View
                    style={[
                      styles.verticalBar,
                      {
                        height: `${heightPct}%`,
                        backgroundColor: barColor,
                      },
                    ]}
                  />
                </View>
                <AppText
                  variant="caption"
                  muted
                  numberOfLines={1}
                  style={styles.axisLabel}>
                  {point.label}
                </AppText>
              </View>
            );
          })}
        </View>
      ) : (
        <View style={styles.horizontalList}>
          {data.map((point) => {
            const widthPct = Math.max(6, Math.round((point.value / maxVal) * 100));
            return (
              <View key={point.label} style={styles.horizontalRow}>
                <View style={styles.horizontalTop}>
                  <AppText variant="bodySmall" weight="600" numberOfLines={1}>
                    {point.label}
                  </AppText>
                  <AppText variant="caption" weight="700" style={{ color: barColor }}>
                    {point.secondaryLabel ?? `${point.value}${valueSuffix}`}
                  </AppText>
                </View>
                <View style={styles.horizontalTrack}>
                  <View
                    style={[
                      styles.horizontalBar,
                      {
                        width: `${widthPct}%`,
                        backgroundColor: barColor,
                      },
                    ]}
                  />
                </View>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: masariColors.surface,
    borderRadius: masariRadii.lg,
    borderWidth: 1,
    borderColor: masariColors.border,
    padding: 16,
    gap: 14,
  },
  header: {
    gap: 2,
  },
  verticalChart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 6,
    paddingTop: 6,
  },
  verticalCol: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  valueText: {
    color: masariColors.textPrimary,
    fontSize: 11,
  },
  verticalTrack: {
    width: '100%',
    maxWidth: 28,
    height: 112,
    borderRadius: 8,
    backgroundColor: masariColors.surfaceSubtle,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  verticalBar: {
    width: '100%',
    borderRadius: 8,
  },
  axisLabel: {
    fontSize: 11,
  },
  horizontalList: {
    gap: 12,
  },
  horizontalRow: {
    gap: 6,
  },
  horizontalTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  horizontalTrack: {
    width: '100%',
    height: 10,
    borderRadius: 5,
    backgroundColor: masariColors.surfaceSubtle,
    overflow: 'hidden',
  },
  horizontalBar: {
    height: '100%',
    borderRadius: 5,
  },
});
