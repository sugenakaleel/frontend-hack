import React from 'react';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAppLocale } from '@/hooks/useAppLocale';
import { useStudentWorkspaceStore } from '@/store/useStudentWorkspaceStore';
import type { BottomNavDestination } from '@/components/ui/BottomNavigation';

export function WorkspaceHeader({ onNotificationsPress, hasUnreadNotifications }: {
  readonly onNotificationsPress: () => void; readonly hasUnreadNotifications: boolean;
}) {
  const { isRTL: ar } = useAppLocale();
  const router = useRouter();
  const tab = useStudentWorkspaceStore(s => s.activeTab);
  const refreshing = useStudentWorkspaceStore(s => s.refreshingDashboard);
  const titles = { home: ['Your career workspace', 'مساحتك المهنية'], explore: ['Discover opportunities', 'اكتشف الفرص'], learning: ['My learning', 'تعلّمي'], profile: ['My profile', 'ملفي الشخصي'] };
  return <header className="atlas-page-header"><div><p>{ar ? 'TawteenPro / مساحة الطالب' : 'TawteenPro / Student workspace'}</p><h1>{titles[tab][ar ? 1 : 0]}</h1></div><div className="atlas-header-actions">
    {tab === 'home' && <button className="desk-action" type="button" aria-label={ar ? 'الإشعارات' : 'Notifications'} title={ar ? 'الإشعارات' : 'Notifications'} onClick={onNotificationsPress}><Ionicons aria-hidden name="notifications-outline" size={20} color="currentColor" /><span className="atlas-action-label">{ar ? 'الإشعارات' : 'Notifications'}</span>{hasUnreadNotifications && <span className="atlas-unread" aria-label={ar ? 'غير مقروءة' : 'Unread'} />}</button>}
    <button className="desk-action solid" type="button" disabled={refreshing} aria-label={ar ? 'إنشاء خطة تعلّم' : 'Create learning plan'} title={ar ? 'إنشاء خطة تعلّم' : 'Create learning plan'} onClick={() => router.push('/(app)/learning-journey')}><Ionicons aria-hidden name="add-circle-outline" size={20} color="currentColor" /><span className="atlas-action-label">{ar ? 'إنشاء خطة تعلّم' : 'Create learning plan'}</span></button>
  </div></header>;
}

// The web frame owns navigation on every route; native screens keep their bottom bar.
export function WorkspaceNavigation(_props: { readonly onSelect: (tab: BottomNavDestination) => void; readonly selectedTab?: BottomNavDestination }): null {
  return null;
}
