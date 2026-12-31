import React, { useRef, useState } from 'react';
import { Link, usePathname } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/features';
import { usePreferencesStore } from '@/store/usePreferencesStore';
import { screenLayout } from './screenDirectory';
import { AtlasMenu } from './AtlasMenu.web';
import { useDailyFeedRefresh } from './useDailyFeedRefresh.web';
import { useStudentWorkspaceStore } from '@/store/useStudentWorkspaceStore';
import './site.css';
import './workbench.css';
import './atlas.css';

export function SiteFrame({ children }: React.PropsWithChildren) {
  const { status, session, isSigningOut } = useAuth();
  const language = usePreferencesStore(s => s.appLanguage);
  const setLanguage = usePreferencesStore(s => s.setAppLanguage);
  const tab = useStudentWorkspaceStore(s => s.activeTab);
  const ar = language === 'ar', path = usePathname();
  const publicPage = ['/language', '/login', '/sample-lesson'].includes(path);
  const ready = !publicPage && status === 'authenticated' && session?.onboardingCompleted && session.photoStepCompleted;
  const lastRefreshedAt = useDailyFeedRefresh(
    status === 'authenticated' && !isSigningOut && session?.onboardingCompleted && session.photoStepCompleted ? session.uid : null,
    ar ? 'تعذّر تحديث التوصيات. سنحاول مجددًا.' : 'Could not refresh recommendations. We will retry.',
  );
  const [expanded, setExpanded] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const routeKey = `${path}:${tab}`;
  const [previousRoute, setPreviousRoute] = useState(routeKey);
  if (previousRoute !== routeKey) { setPreviousRoute(routeKey); setExpanded(false); }
  return <div data-layout={screenLayout(path, tab)} data-workspace={ready ? 'true' : undefined} className="ms-site atlas-site" dir={ar ? 'rtl' : 'ltr'} lang={language}>
    <a className="ms-skip" href="#ms-content">{ar ? 'انتقل إلى المحتوى' : 'Skip to content'}</a>
    <header className="atlas-topbar">
      <Link href="/" asChild><a className="ms-brand" aria-label={ar ? 'TawteenPro الرئيسية' : 'TawteenPro home'}><img className="atlas-brand-logo" src="/masari-logo.png" width={48} height={48} alt="" /><span>TawteenPro<small>{ar ? 'دليلك المهني' : 'Career Compass'}</small></span></a></Link>
      <span className="atlas-topbar-note">{ready && lastRefreshedAt !== null ? <>{ar ? 'آخر تحديث للتوصيات: ' : 'Recommendations refreshed: '}<time dateTime={new Date(lastRefreshedAt).toISOString()}>{new Date(lastRefreshedAt).toLocaleString(ar ? 'ar-AE' : 'en-AE', { dateStyle: 'medium', timeStyle: 'short' })}</time></> : ar ? 'مستقبلك يبدأ بخطوة.' : 'A direction. A skill. A next step.'}</span>
      <div className="atlas-topbar-actions">
        {session?.providerId === 'anonymous' && <span className="desk-badge">{ar ? 'ملف تجريبي' : 'Demo profile'}</span>}
        {ready ? <button ref={toggle} type="button" className="atlas-menu-toggle desk-action" aria-expanded={expanded} aria-controls="atlas-navigation" aria-label={ar ? 'التنقل' : 'Navigation'} onClick={() => setExpanded(!expanded)}><Ionicons aria-hidden name={expanded ? 'close-outline' : 'menu-outline'} size={22} color="currentColor" /><span className="atlas-action-label">{ar ? 'التنقل' : 'Navigation'}</span></button> : <Link href={path === '/sample-lesson' ? '/' : '../sample-lesson'} asChild><a>{ar ? 'استكشف TawteenPro' : 'Explore TawteenPro'}</a></Link>}
        <button className="ms-lang" type="button" lang={ar ? 'en' : 'ar'} onClick={() => void setLanguage(ar ? 'en' : 'ar', { syncBackend: status === 'authenticated' })}>{ar ? 'English' : 'العربية'}</button>
      </div>
    </header>
    <div className="ms-body">
      {ready && <aside id="atlas-navigation" className="atlas-sidebar" data-expanded={expanded} onKeyDown={event => { if (event.key === 'Escape') { setExpanded(false); toggle.current?.focus(); } }}><AtlasMenu ar={ar} onNavigate={() => setExpanded(false)} /></aside>}
      <main id="ms-content" tabIndex={-1} className={'ms-content ' + (!publicPage ? 'ms-work' : '')}>{children}</main>
    </div>
  </div>;
}
