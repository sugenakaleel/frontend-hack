import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { TouchTarget } from '@/components/ui/TouchTarget';
import { useAppLocale } from '@/hooks/useAppLocale';
import { masariColors, masariLayout } from '@/styles/tokens';

export type BottomNavDestination = 'home' | 'explore' | 'learning' | 'profile';

export interface BottomNavigationProps {
  readonly activeTab: BottomNavDestination;
  readonly labels: {
    readonly home: string;
    readonly explore: string;
    readonly learning: string;
    readonly profile: string;
  };
  readonly onSelect: (tab: BottomNavDestination) => void;
  readonly action: {
    readonly label: string;
    readonly hint: string;
    readonly onPress: () => void;
    readonly onLongPress: () => void;
  };
}

const NAV_ITEMS: readonly ('plus' | {
  readonly key: BottomNavDestination;
  readonly activeIcon: keyof typeof Ionicons.glyphMap;
  readonly inactiveIcon: keyof typeof Ionicons.glyphMap;
})[] = [
  { key: 'home', activeIcon: 'home', inactiveIcon: 'home-outline' },
  { key: 'explore', activeIcon: 'compass', inactiveIcon: 'compass-outline' },
  'plus',
  { key: 'learning', activeIcon: 'book', inactiveIcon: 'book-outline' },
  { key: 'profile', activeIcon: 'person', inactiveIcon: 'person-outline' },
];

export function BottomNavigation({
  activeTab,
  labels,
  onSelect,
  action,
}: BottomNavigationProps): React.JSX.Element {
  const locale = useAppLocale();

  return (
    <View style={[styles.bar, { flexDirection: locale.rowDirection }]}>
      {NAV_ITEMS.map((item) => {
        if (item === 'plus') {
          return (
            <TouchTarget key={item} style={styles.tab} accessibilityLabel={action.label}
              accessibilityHint={action.hint} onPress={action.onPress} onLongPress={action.onLongPress}>
              <View style={styles.actionPill}>
                <Ionicons name="add" size={20} color={masariColors.white} />
              </View>
              <AppText variant="caption" weight="600" style={styles.labelActive}>{action.label}</AppText>
            </TouchTarget>
          );
        }
        const isSelected = activeTab === item.key;
        const label = labels[item.key];
        return (
          <TouchTarget
            key={item.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: isSelected }}
            accessibilityLabel={label}
            onPress={() => onSelect(item.key)}
            style={styles.tab}>
            <View
              style={[
                styles.iconPill,
                isSelected ? styles.iconPillSelected : null,
              ]}>
              <Ionicons
                name={isSelected ? item.activeIcon : item.inactiveIcon}
                size={20}
                color={
                  isSelected
                    ? masariColors.primary
                    : masariColors.textSecondary
                }
              />
            </View>
            <AppText
              variant="caption"
              weight={isSelected ? '700' : '500'}
              style={[{ textAlign: 'center' }, isSelected ? styles.labelActive : styles.labelInactive]}>
              {label}
            </AppText>
          </TouchTarget>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    minHeight: masariLayout.bottomNavHeight,
    paddingHorizontal: 8,
    paddingTop: 6,
    paddingBottom: 6,
    backgroundColor: masariColors.surface,
    borderTopWidth: 1,
    borderTopColor: masariColors.border,
    alignItems: 'center',
    justifyContent: 'space-around',
    flexShrink: 0,
  },
  tab: {
    flex: 1,
    minHeight: 50,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  actionPill: {
    width: 44, height: 30, borderRadius: 12,
    backgroundColor: masariColors.primary, alignItems: 'center', justifyContent: 'center',
  },
  iconPill: {
    width: 54,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconPillSelected: {
    backgroundColor: masariColors.softSage,
  },
  labelActive: {
    color: masariColors.primary,
    fontSize: 11.5,
  },
  labelInactive: {
    color: masariColors.textSecondary,
    fontSize: 11.5,
  },
});
