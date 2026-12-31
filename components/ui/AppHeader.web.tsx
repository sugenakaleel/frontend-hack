import React from 'react';
import { usePathname } from 'expo-router';
import { useAppLocale } from '@/hooks/useAppLocale';
import { IconButton } from './Buttons';
import type { AppHeaderProps } from './AppHeader';
export type { AppHeaderProps } from './AppHeader';

export function AppHeader(p: AppHeaderProps) {
  const { isRTL: ar } = useAppLocale();
  const sample = usePathname() === '/sample-lesson';
  const Heading = sample ? 'h2' : 'h1';
  return <header className="desk-page-head"><div className="desk-head-leading">
    {p.onBack && !sample && <IconButton icon={ar ? 'arrow-forward' : 'arrow-back'} accessibilityLabel={p.backLabel ?? (ar ? 'رجوع' : 'Back')} onPress={p.onBack} />}
    <div>{!sample && <small>{p.subtitle ?? (ar ? 'TawteenPro / مساحة الطالب' : 'TawteenPro / Student workspace')}</small>}<Heading>{p.title}</Heading></div>
  </div><div className="desk-head-actions">{p.rightAction}
    {p.onNotificationsPress && <IconButton icon="notifications-outline" accessibilityLabel={p.notificationsLabel ?? (ar ? 'الإشعارات' : 'Notifications')} onPress={p.onNotificationsPress} badgeDot={p.hasUnreadNotifications} />}
    {p.onAvatarPress && <button type="button" className="desk-icon" aria-label={p.avatarLabel ?? (ar ? 'الملف الشخصي' : 'Profile')} onClick={p.onAvatarPress}>{p.avatarUrl ? <img alt="" src={p.avatarUrl} /> : p.avatarInitials ?? 'M'}</button>}
  </div></header>;
}
