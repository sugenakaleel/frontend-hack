import React from 'react';
import { Link, usePathname } from 'expo-router';
import { useAuth } from '@/features';
import { usePreferencesStore } from '@/store/usePreferencesStore';
import { ToolDirectory } from './ToolDirectory.web';
import { screenLayout } from './screenDirectory';
import { useStudentWorkspaceStore } from '@/store/useStudentWorkspaceStore';
import './site.css';
import './workbench.css';

export function SiteFrame({ children }: React.PropsWithChildren) {
  const { status, session } = useAuth();
  const language = usePreferencesStore(s => s.appLanguage);
  const setLanguage = usePreferencesStore(s => s.setAppLanguage);
  const ar = language === 'ar', path = usePathname();
  const publicPage = ['/language','/login','/sample-lesson'].includes(path);
  const tab=useStudentWorkspaceStore(s=>s.activeTab);
  const ready=!publicPage && status==='authenticated' && session?.onboardingCompleted && session.photoStepCompleted;
  return <div data-layout={screenLayout(path,tab)} className="ms-site" dir={ar ? 'rtl' : 'ltr'} lang={language}>
    <a className="ms-skip" href="#ms-content">{ar ? 'انتقل إلى المحتوى' : 'Skip to content'}</a>
    <header className="ms-mast"><div className="ms-mast-inner">
      <Link href="/" asChild><a className="ms-brand" aria-label={ar ? 'مساري الرئيسية' : 'Masari home'}><svg aria-hidden="true" viewBox="0 0 48 48"><rect width="48" height="48" rx="13" fill="#104c43"/><path d="m8 31 10-17 6 12 6-15 10 19M8 36q15-8 32-3" fill="none" stroke="#efd3a1" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round"/></svg><span>{ar?'مساري':'Masari'}<small>{ar?'دليلك المهني':'Career Compass'}</small></span></a></Link>
      <nav aria-label={ar?'روابط الموقع':'Site links'}>{status==='authenticated' && !publicPage ? <Link href="/(app)" asChild><a>{ar?'مساحة الطالب':'Student workspace'}</a></Link> : path!=='/sample-lesson' ? <Link href="../sample-lesson" asChild><a>{ar?'درس تجريبي':'Sample lesson'}</a></Link> : <Link href="/" asChild><a>{ar?'الرئيسية':'Home'}</a></Link>}
        {ready && <ToolDirectory ar={ar} compact/>}<button className="ms-lang" type="button" lang={ar?'en':'ar'} onClick={()=>void setLanguage(ar?'en':'ar',{syncBackend:status==='authenticated'})}>{ar?'English':'العربية'}</button>
      </nav></div><div id="ms-workspace-nav" /></header>
    <div className="ms-body">{ready && <ToolDirectory ar={ar} />}<main id="ms-content" tabIndex={-1} className={'ms-content '+(!publicPage?'ms-work':'')}>{children}</main></div>
  </div>;
}
