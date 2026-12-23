import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Image, StyleSheet, View } from 'react-native';

import AppIconSource from '@/assets/icon.png';
import { AppText } from '@/components/ui/AppText';
import { IconButton } from '@/components/ui/Buttons';
import { TouchTarget } from '@/components/ui/TouchTarget';
import { useAppLocale } from '@/hooks/useAppLocale';
import { masariColors, masariLayout } from '@/styles/tokens';

export interface AppHeaderProps {
  readonly title: string;
  readonly subtitle?: string;
  readonly showBrandMark?: boolean;
  readonly onMenuPress?: () => void;
  readonly menuLabel?: string;
  readonly onBack?: () => void;
  readonly backLabel?: string;
  readonly onNotificationsPress?: () => void;
  readonly notificationsLabel?: string;
  readonly hasUnreadNotifications?: boolean;
  readonly avatarUrl?: string | null;
  readonly avatarInitials?: string;
  readonly onAvatarPress?: () => void;
  readonly avatarLabel?: string;
  readonly rightAction?: React.ReactNode;
}

export function AppHeader({
  title,
  subtitle,
  showBrandMark = false,
  onMenuPress,
  menuLabel = 'Menu',
  onBack,
  backLabel = 'Back',
  onNotificationsPress,
  notificationsLabel = 'Notifications',
  hasUnreadNotifications = false,
  avatarUrl,
  avatarInitials,
  onAvatarPress,
  avatarLabel = 'Profile',
  rightAction,
}: AppHeaderProps): React.JSX.Element {
  const locale = useAppLocale();
  const rowDir = locale.rowDirection;

  return (
    <View style={[styles.header, { flexDirection: rowDir }]}>
      <View style={[styles.leftCluster, { flexDirection: rowDir }]}>
        {onMenuPress ? (
          <IconButton
            icon="menu-outline"
            accessibilityLabel={menuLabel}
            onPress={onMenuPress}
          />
        ) : null}
        {onBack ? (
          <IconButton
            icon={locale.isRTL ? 'arrow-forward' : 'arrow-back'}
            accessibilityLabel={backLabel}
            onPress={onBack}
          />
        ) : showBrandMark ? (
          <View style={styles.brandBadge}>
            <Image
              source={AppIconSource}
              accessibilityLabel="Masari"
              resizeMode="contain"
              style={styles.brandIcon}
            />
          </View>
        ) : null}

        <View style={styles.titleCol}>
          {subtitle ? (
            <AppText
              variant="caption"
              weight="600"
              numberOfLines={1}
              style={[styles.subtitle, { textAlign: locale.textAlignStart }]}>
              {subtitle}
            </AppText>
          ) : null}
          <AppText
            variant="subtitle"
            weight="700"
            numberOfLines={1}
            accessibilityRole="header"
            style={[styles.title, { textAlign: locale.textAlignStart }]}>
            {title}
          </AppText>
        </View>
      </View>

      {rightAction || onNotificationsPress || onAvatarPress ? (
        <View style={[styles.rightCluster, { flexDirection: rowDir }]}>
          {rightAction}

          {onNotificationsPress ? (
            <IconButton
              icon="notifications-outline"
              accessibilityLabel={notificationsLabel}
              onPress={onNotificationsPress}
              badgeDot={hasUnreadNotifications}
            />
          ) : null}

          {onAvatarPress ? (
            <TouchTarget
              accessibilityRole="button"
              accessibilityLabel={avatarLabel}
              onPress={onAvatarPress}
              style={styles.avatarCircle}>
              {avatarUrl ? (
                <Image
                  source={{ uri: avatarUrl }}
                  accessibilityLabel={avatarLabel}
                  style={styles.avatarImg}
                />
              ) : avatarInitials ? (
                <AppText
                  variant="caption"
                  weight="700"
                  style={styles.avatarInitials}>
                  {avatarInitials}
                </AppText>
              ) : (
                <Ionicons
                  name="person-outline"
                  size={18}
                  color={masariColors.white}
                />
              )}
            </TouchTarget>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    minHeight: masariLayout.headerHeight,
    paddingHorizontal: masariLayout.screenPaddingX,
    paddingVertical: 10,
    backgroundColor: masariColors.surface,
    borderBottomWidth: 1,
    borderBottomColor: masariColors.border,
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    flexShrink: 0,
  },
  leftCluster: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    gap: 10,
  },
  brandBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: masariColors.softSage,
    borderWidth: 1,
    borderColor: masariColors.border,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  brandIcon: {
    width: 22,
    height: 22,
  },
  titleCol: {
    flex: 1,
    minWidth: 0,
  },
  subtitle: {
    color: masariColors.primary,
    fontSize: 11,
    lineHeight: 14,
  },
  title: {
    color: masariColors.textPrimary,
    fontSize: 17,
    lineHeight: 22,
  },
  rightCluster: {
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
  },
  avatarCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: masariColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: masariColors.softLavender,
  },
  avatarImg: {
    width: '100%',
    height: '100%',
  },
  avatarInitials: {
    color: masariColors.white,
    fontSize: 13,
  },
});
