import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { TouchTarget } from '@/components/ui/TouchTarget';
import { useAppLocale } from '@/hooks/useAppLocale';
import { masariColors } from '@/styles/tokens';

export interface SectionHeaderProps {
  readonly title: string;
  readonly actionLabel?: string;
  readonly onActionPress?: () => void;
}

export function SectionHeader({
  title,
  actionLabel,
  onActionPress,
}: SectionHeaderProps): React.JSX.Element {
  const locale = useAppLocale();

  return (
    <View style={[styles.row, { flexDirection: locale.rowDirection }]}>
      <AppText
        variant="title"
        weight="700"
        numberOfLines={1}
        style={[styles.title, { textAlign: locale.textAlignStart }]}>
        {title}
      </AppText>
      {actionLabel && onActionPress ? (
        <TouchTarget
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
          onPress={onActionPress}
          style={styles.actionBtn}>
          <AppText variant="bodySmall" weight="600" style={styles.actionText}>
            {actionLabel}
          </AppText>
        </TouchTarget>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  title: {
    flex: 1,
    fontSize: 19,
    lineHeight: 25,
    color: masariColors.textPrimary,
  },
  actionBtn: {
    minHeight: 36,
    paddingHorizontal: 6,
    justifyContent: 'center',
  },
  actionText: {
    color: masariColors.primary,
    fontSize: 13.5,
  },
});
