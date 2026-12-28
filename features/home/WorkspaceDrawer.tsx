import { workspaceAlert as Alert } from '@/lib/workspaceAlert';
import { Ionicons } from '@expo/vector-icons';
import { usePathname, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Animated,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import AppIconSource from '@/assets/icon.png';
import { AppText, IconButton, StatusBadge, TouchTarget, type BottomNavDestination } from '@/components/ui';
import { useAuth } from '@/features/auth/context/AuthContext';
import { useAppLocale } from '@/hooks/useAppLocale';
import { useStudentWorkspaceStore } from '@/store/useStudentWorkspaceStore';
import { masariColors, masariRadii } from '@/styles/tokens';

export interface DrawerNavItem {
  readonly key: string;
  readonly labelKey: string;
  readonly icon: keyof typeof Ionicons.glyphMap;
  readonly tab?: BottomNavDestination;
  readonly route?: string;
  readonly planned?: boolean;
}

export interface DrawerNavGroup {
  readonly groupKey: string;
  readonly items: readonly DrawerNavItem[];
}

export const MUSTAQBALI_NAV_GROUPS: readonly DrawerNavGroup[] = [
  {
    groupKey: 'mustaqbali.groups.workspace',
    items: [
      { key: 'dashboard', labelKey: 'mustaqbali.nav.dashboard', icon: 'grid-outline', tab: 'home' },
      { key: 'aiCoach', labelKey: 'mustaqbali.nav.aiCoach', icon: 'sparkles-outline', route: '/(app)/guidance' },
      { key: 'roadmap', labelKey: 'mustaqbali.nav.roadmap', icon: 'map-outline', route: '/(app)/roadmap' },
    ],
  },
  {
    groupKey: 'mustaqbali.groups.develop',
    items: [
      { key: 'learning', labelKey: 'mustaqbali.nav.learning', icon: 'book-outline', tab: 'learning' },
      { key: 'communication', labelKey: 'mustaqbali.nav.communication', icon: 'chatbox-ellipses-outline', route: '/(app)/communication' },
      { key: 'workplaceLab', labelKey: 'mustaqbali.nav.workplaceLab', icon: 'briefcase-outline', route: '/(app)/workplace-lab' },
      { key: 'interviews', labelKey: 'mustaqbali.nav.interviews', icon: 'mic-outline', route: '/(app)/interviews' },
      { key: 'retention', labelKey: 'mustaqbali.nav.retention', icon: 'refresh-outline', route: '/(app)/skill-retention' },
      { key: 'careerBranding', labelKey: 'mustaqbali.nav.careerBranding', icon: 'ribbon-outline', route: '/(app)/career-branding' },
    ],
  },
  {
    groupKey: 'mustaqbali.groups.employment',
    items: [
      { key: 'opportunities', labelKey: 'mustaqbali.nav.opportunities', icon: 'compass-outline', tab: 'explore' },
      { key: 'nafis', labelKey: 'mustaqbali.nav.nafis', icon: 'shield-checkmark-outline', route: '/(app)/nafis' },
      { key: 'applications', labelKey: 'mustaqbali.nav.applications', icon: 'clipboard-outline', route: '/(app)/applications' },
    ],
  },
  {
    groupKey: 'mustaqbali.groups.engagement',
    items: [
      { key: 'careerPlay', labelKey: 'mustaqbali.nav.careerPlay', icon: 'game-controller-outline', route: '/(app)/career-play' },
      { key: 'rewards', labelKey: 'mustaqbali.nav.rewards', icon: 'trophy-outline', route: '/(app)/rewards' },
      { key: 'virtualWorkspace', labelKey: 'mustaqbali.nav.virtualWorkspace', icon: 'desktop-outline', route: '/(app)/virtual-workspace' },
      { key: 'skillsPassport', labelKey: 'mustaqbali.nav.skillsPassport', icon: 'id-card-outline', route: '/(app)/skills-passport' },
      { key: 'progress', labelKey: 'mustaqbali.nav.progress', icon: 'bar-chart-outline', route: '/(app)/progress' },
    ],
  },
  {
    groupKey: 'mustaqbali.groups.account',
    items: [
      { key: 'profile', labelKey: 'mustaqbali.nav.profile', icon: 'person-outline', tab: 'profile' },
      { key: 'settings', labelKey: 'mustaqbali.nav.settings', icon: 'settings-outline', route: '/(app)/settings' },
    ],
  },
];

export interface WorkspaceDrawerProps {
  readonly visible: boolean;
  readonly onClose: () => void;
}

export function WorkspaceDrawer({
  visible,
  onClose,
}: WorkspaceDrawerProps): React.JSX.Element {
  const { t } = useTranslation('common');
  const locale = useAppLocale();
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const drawerWidth = Math.min(316, Math.round(width * 0.84));

  const { signOut, isSigningOut } = useAuth();
  const activeTab = useStudentWorkspaceStore((s) => s.activeTab);
  const setActiveTab = useStudentWorkspaceStore((s) => s.setActiveTab);
  const profile = useStudentWorkspaceStore((s) => s.profile);

  const [slideAnim] = useState(
    () => new Animated.Value(locale.isRTL ? drawerWidth : -drawerWidth),
  );

  useEffect(() => {
    if (visible) {
      slideAnim.setValue(locale.isRTL ? drawerWidth : -drawerWidth);
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 210,
        useNativeDriver: true,
      }).start();
    }
  }, [drawerWidth, locale.isRTL, slideAnim, visible]);

  const fullName: string = profile?.full_name || 'Masari';
  const careerGoal =
    profile?.preferred_roles?.[0] || profile?.career_interests?.[0] || '';
  const initials =
    fullName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p: string) => p[0]?.toUpperCase() ?? '')
      .join('') || 'M';

  const isItemActive = (item: DrawerNavItem): boolean => {
    if (item.tab) {
      const onWorkspaceRoot = pathname === '/' || pathname === '/(app)' || pathname === '';
      return onWorkspaceRoot && activeTab === item.tab;
    }
    if (item.route) {
      const cleanRoute = item.route.replace('/(app)', '');
      return pathname === cleanRoute || pathname.startsWith(`${cleanRoute}/`);
    }
    return false;
  };

  const handleItemPress = (item: DrawerNavItem) => {
    if (item.planned) {
      Alert.alert(
        t(item.labelKey),
        `${t('mustaqbali.header.plannedTitle')}\n\n${t('mustaqbali.header.plannedBody')}`,
      );
      return;
    }
    onClose();
    if (item.tab) {
      setActiveTab(item.tab);
      if (pathname !== '/' && pathname !== '/(app)' && pathname !== '') {
        router.replace({ pathname: '/(app)', params: { tab: item.tab } });
      }
      return;
    }
    if (item.route) {
      router.push(item.route as never);
    }
  };

  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      onRequestClose={onClose}>
      <View
        style={[
          styles.overlay,
          { flexDirection: locale.rowDirection },
        ]}>
        <View
          style={{
            width: drawerWidth,
            height: '100%',
            overflow: 'hidden',
          }}>
          <Animated.View
            accessibilityViewIsModal
            style={[
              styles.drawer,
              {
                width: drawerWidth,
                paddingTop: Math.max(insets.top, 12),
                paddingBottom: Math.max(insets.bottom, 14),
                transform: [{ translateX: slideAnim }],
              },
            ]}>
            {/* Brand Header */}
            <View style={[styles.brandRow, { flexDirection: locale.rowDirection }]}>
              <View style={[styles.brandCluster, { flexDirection: locale.rowDirection }]}>
                <View style={styles.brandBadge}>
                  <Image
                    source={AppIconSource}
                    accessibilityLabel="Masari"
                    resizeMode="contain"
                    style={styles.brandIcon}
                  />
                </View>
                <View>
                  <AppText variant="subtitle" weight="700" style={{ color: masariColors.primary }}>
                    {locale.isRTL ? 'مساري' : 'Masari'}
                  </AppText>
                  <AppText variant="caption" muted>
                    {t('mustaqbali.dashboard.heroBadge')}
                  </AppText>
                </View>
              </View>
              <IconButton
                icon="close"
                accessibilityLabel={t('mustaqbali.header.closeMenuLabel')}
                onPress={onClose}
              />
            </View>

            {/* Student Mini Profile Card */}
            <TouchTarget
              accessibilityRole="button"
              accessibilityLabel={fullName}
              onPress={() => {
                onClose();
                setActiveTab('profile');
              }}
              style={[styles.studentCard, { flexDirection: locale.rowDirection }]}>
              <View style={styles.avatarCircle}>
                {profile?.has_approved_profile_photo && profile.profile_photo_url ? (
                  <Image
                    source={{ uri: profile.profile_photo_url }}
                    style={styles.avatarImg}
                  />
                ) : (
                  <AppText variant="bodySmall" weight="700" style={styles.avatarText}>
                    {initials}
                  </AppText>
                )}
              </View>
              <View style={styles.flexOne}>
                <AppText
                  variant="bodySmall"
                  weight="700"
                  numberOfLines={1}
                  style={{ textAlign: locale.textAlignStart }}>
                  {fullName}
                </AppText>
                <AppText
                  variant="caption"
                  muted
                  numberOfLines={1}
                  style={{ textAlign: locale.textAlignStart }}>
                  {careerGoal || profile?.email || ''}
                </AppText>
              </View>
              <Ionicons
                name={locale.isRTL ? 'chevron-back' : 'chevron-forward'}
                size={16}
                color={masariColors.textSecondary}
              />
            </TouchTarget>

            {/* Categorized Navigation */}
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.navScroll}>
              {MUSTAQBALI_NAV_GROUPS.map((group) => (
                <View key={group.groupKey} style={styles.groupBlock}>
                  <AppText
                    variant="caption"
                    weight="700"
                    style={[styles.groupTitle, { textAlign: locale.textAlignStart }]}>
                    {t(group.groupKey)}
                  </AppText>
                  <View style={styles.groupItems}>
                    {group.items.map((item) => {
                      const active = isItemActive(item);
                      return (
                        <TouchTarget
                          key={item.key}
                          accessibilityRole="button"
                          accessibilityState={{ selected: active }}
                          accessibilityLabel={t(item.labelKey)}
                          onPress={() => handleItemPress(item)}
                          style={[
                            styles.navItem,
                            { flexDirection: locale.rowDirection },
                            active ? styles.navItemActive : null,
                          ]}>
                          <Ionicons
                            name={item.icon}
                            size={18}
                            color={
                              active
                                ? masariColors.white
                                : item.planned
                                  ? masariColors.textSecondary
                                  : masariColors.primary
                            }
                          />
                          <AppText
                            variant="bodySmall"
                            weight={active ? '700' : '600'}
                            style={[
                              styles.flexOne,
                              {
                                textAlign: locale.textAlignStart,
                                color: active
                                  ? masariColors.white
                                  : item.planned
                                    ? masariColors.textSecondary
                                    : masariColors.textPrimary,
                              },
                            ]}>
                            {t(item.labelKey)}
                          </AppText>
                          {item.planned ? (
                            <StatusBadge
                              tone="neutral"
                              label={t('mustaqbali.header.plannedBadge')}
                            />
                          ) : null}
                        </TouchTarget>
                      );
                    })}
                  </View>
                </View>
              ))}
            </ScrollView>

            {/* Footer Sign Out */}
            <View style={styles.footer}>
              <TouchTarget
                accessibilityRole="button"
                accessibilityLabel={t('auth.signOut')}
                disabled={isSigningOut}
                onPress={() => {
                  onClose();
                  void signOut();
                }}
                style={[styles.signOutBtn, { flexDirection: locale.rowDirection }]}>
                <Ionicons name="log-out-outline" size={18} color={masariColors.error} />
                <AppText variant="bodySmall" weight="700" style={{ color: masariColors.error }}>
                  {isSigningOut ? t('auth.signingOut') : t('auth.signOut')}
                </AppText>
              </TouchTarget>
            </View>
          </Animated.View>
        </View>
        <Pressable accessible={false} style={styles.backdropTap} onPress={onClose} />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(16, 42, 67, 0.45)',
  },
  backdropTap: {
    flex: 1,
  },
  drawer: {
    flex: 1,
    backgroundColor: masariColors.surface,
    borderEndWidth: 1,
    borderColor: masariColors.border,
  },
  brandRow: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: masariColors.border,
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  brandCluster: {
    alignItems: 'center',
    gap: 10,
    flex: 1,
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
  },
  brandIcon: {
    width: 22,
    height: 22,
  },
  studentCard: {
    marginHorizontal: 14,
    marginTop: 12,
    marginBottom: 4,
    padding: 10,
    borderRadius: masariRadii.md,
    backgroundColor: masariColors.background,
    borderWidth: 1,
    borderColor: masariColors.border,
    alignItems: 'center',
    gap: 10,
  },
  avatarCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: masariColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: {
    width: '100%',
    height: '100%',
  },
  avatarText: {
    color: masariColors.white,
  },
  flexOne: {
    flex: 1,
    minWidth: 0,
  },
  navScroll: {
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 16,
  },
  groupBlock: {
    gap: 6,
  },
  groupTitle: {
    paddingHorizontal: 10,
    color: masariColors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    fontSize: 11,
  },
  groupItems: {
    gap: 3,
  },
  navItem: {
    minHeight: 42,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: masariRadii.md,
    alignItems: 'center',
    gap: 10,
  },
  navItemActive: {
    backgroundColor: masariColors.primary,
  },
  footer: {
    borderTopWidth: 1,
    borderTopColor: masariColors.border,
    paddingHorizontal: 14,
    paddingTop: 10,
  },
  signOutBtn: {
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: masariRadii.md,
    alignItems: 'center',
    gap: 10,
    backgroundColor: masariColors.errorBg,
  },
});
