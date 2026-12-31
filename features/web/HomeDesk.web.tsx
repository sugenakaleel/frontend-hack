import React from 'react';
import { Link } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/features';
import { useAppLocale } from '@/hooks/useAppLocale';
import { useStudentWorkspaceStore } from '@/store/useStudentWorkspaceStore';
import { learningApi } from '@/services/learningApi';
import { forEducation } from '@/features/home/educationFit';
import { overviewRoute } from '@/features/learning/lessonNavigation';

import { useNavigatorMatches } from './useNavigatorMatches.web';
import { mergeMatches } from './navigatorMatches';

export function HomeDesk() {
  const { isRTL: ar } = useAppLocale();
  const { session } = useAuth();
  const state = useStudentWorkspaceStore();
  const owned = state.ownerUid === session?.uid;
  const profile = owned ? state.profile : null;
  const navigator = useNavigatorMatches(owned ? session?.uid : undefined, profile);
  const feed = owned ? forEducation(state.recommendedOpportunities, profile?.education_level) : [];
  const opportunities = mergeMatches(feed.slice(0,1), navigator.items.filter(i=>i.nafis).slice(0,1), navigator.items.slice(0,1), feed, navigator.items).slice(0,3);
  const journeys = useQuery({ queryKey: ['study-journeys', session?.uid ?? ''], queryFn: learningApi.list, enabled: !!session?.uid });
  const current = journeys.data?.journeys.find(item => !item.course_progress?.is_complete);
  const c = (en: string, arabic: string) => ar ? arabic : en;
  const goal = profile?.preferred_roles?.[0] || profile?.career_interests?.[0];
  const refresh = () => { void navigator.query.refetch(); if (session?.uid) void state.refreshDashboard(session.uid, c('Unable to refresh. Try again.', 'تعذّر التحديث. حاول مجددًا.')); };
  const count = current?.course_progress;
  const progress = count?.total_lessons ? Math.round(count.completed_lessons / count.total_lessons * 100) : 0;
  return <div className="atlas-dashboard">
    <section className="atlas-welcome"><div><p>{c('Your next chapter', 'فصلك القادم')}</p><h2>{c('Good to see you', 'سعداء بعودتك')}{profile?.full_name ? `, ${profile.full_name.split(/\s+/)[0]}` : ''}.</h2><p>{goal ? c(`Let’s make room for your future in ${goal}.`, `لنخطّط لمستقبلك في ${goal}.`) : c('Discover what fits you. Build the skills to get there.', 'اكتشف ما يناسبك. وطوّر المهارات للوصول إليه.')}</p><div className="atlas-inline-actions"><Link href="/(app)/roadmap" asChild><a className="desk-action solid">{c('Open my roadmap', 'افتح خارطة مساري')}</a></Link><Link href="/(app)/guidance" asChild><a className="desk-action">{c('Talk to my advisor', 'تحدّث مع مستشاري')}</a></Link></div></div><figure className="atlas-welcome-art"><img src="/masari-horizon.svg" width={920} height={700} alt={c('A dhow sailing toward the UAE skyline', 'مركب شراعي يتجه نحو أفق الإمارات')} /><figcaption>{c('Your future, on the horizon.', 'مستقبلك يلوح في الأفق.')}</figcaption></figure></section>
    <div className="atlas-dashboard-grid"><div className="atlas-main-column">
      <section className="atlas-learning-next"><div className="atlas-section-heading"><h2>{c('Keep your momentum', 'واصل تقدّمك')}</h2><Link href={{ pathname: '/(app)', params: { tab: 'learning' } }} asChild><a>{c('My learning', 'تعلّمي')}</a></Link></div>
        {journeys.isPending ? <p role="status">{c('Loading your learning plan…', 'جارٍ تحميل خطتك…')}</p> : journeys.isError ? <div role="alert"><p>{c('Your learning plan could not be loaded.', 'تعذّر تحميل خطتك.')}</p><button className="desk-action" onClick={() => void journeys.refetch()}>{c('Try again', 'حاول مجددًا')}</button></div> : current ? <div className="atlas-course-next"><span className="atlas-course-icon"><Ionicons name="book-outline" size={32} aria-hidden color="currentColor" /></span><div><h3>{current.career_goal}</h3><p>{c(`${count?.completed_lessons ?? 0} of ${count?.total_lessons ?? 0} lessons completed`, `${count?.completed_lessons ?? 0} من ${count?.total_lessons ?? 0} دروس مكتملة`)}</p><progress max={100} value={progress} aria-label={c('Course progress', 'تقدّم الدورة')} /></div><Link href={overviewRoute(current.journey_id)} asChild><a className="desk-action solid">{c('Continue learning', 'تابع التعلّم')}</a></Link></div> : <div className="atlas-empty"><h3>{c('A little learning, every week.', 'قليل من التعلّم، كل أسبوع.')}</h3><p>{c('Build a plan around a skill you want to develop.', 'أنشئ خطة حول مهارة ترغب في تطويرها.')}</p><Link href="/(app)/learning-journey" asChild><a className="desk-action">{c('Create my first plan', 'أنشئ خطتي الأولى')}</a></Link></div>}
      </section>
      <section className="atlas-opportunities"><div className="atlas-section-heading"><h2>{c('Opportunities for you', 'فرص تناسبك')}</h2><Link href={{ pathname: '/(app)', params: { tab: 'explore' } }} asChild><a>{c('Explore all', 'استكشف الكل')}</a></Link></div>
        {(state.loadingRecommendations || navigator.query.isFetching) && !opportunities.length ? <p role="status">{c('Finding your matches…', 'جارٍ تحميل الفرص…')}</p> : !opportunities.length && (state.recError || navigator.query.error) ? <div role="alert"><p>{state.recError || navigator.query.error?.message}</p><button className="desk-action" onClick={refresh}>{c('Try again', 'حاول مجددًا')}</button></div> : !opportunities.length ? <p className="atlas-empty">{c('Your personalised matches will appear here. Explore opportunities to find your next move.', 'ستظهر الفرص المخصّصة هنا. استكشف الفرص لتحديد خطوتك القادمة.')}</p> : opportunities.map(item => <Link key={item.id} href={{ pathname: '/(app)', params: { tab: 'explore' } }} asChild><a className="atlas-opportunity-row"><span className="atlas-company-mark" aria-hidden="true">{(item.organization || item.provider || 'M').slice(0, 1)}</span><div><h3>{item.title}</h3><p>{item.organization || item.provider || item.employer} <span>{item.location || item.emirate || 'UAE'}</span></p></div><span className="desk-badge">{item.category || item.record_type || c('Opportunity', 'فرصة')}</span></a></Link>)}
      </section>
      <section className="atlas-practice"><img className="atlas-practice-mascot" src="/masari-companion.png" width={112} height={112} alt="" loading="lazy" /><div><h2>{c('Be ready for the conversation.', 'استعد للمحادثة القادمة.')}</h2><p>{c('Practise an interview or work through a real workplace scenario.', 'تدرّب على مقابلة أو تعامل مع موقف من بيئة العمل.')}</p></div><div className="atlas-inline-actions"><Link href="/(app)/interviews" asChild><a className="desk-action">{c('Interview studio', 'استوديو المقابلات')}</a></Link><Link href="/(app)/workplace-lab" asChild><a className="desk-action">{c('Workplace lab', 'مختبر بيئة العمل')}</a></Link></div></section>
    </div><aside className="atlas-context-column" aria-label={c('Your workspace activity', 'نشاط مساحتك')}>
      <section className="atlas-snapshot"><h2>{c('At a glance', 'لمحة سريعة')}</h2><Link href={{ pathname: '/(app)', params: { tab: 'explore' } }} asChild><a onClick={() => state.setExploreSavedOnly(true)}><span>{c('Saved opportunities', 'الفرص المحفوظة')}</span><strong>{owned ? state.savedIds.length : '—'}</strong></a></Link><Link href="/(app)/applications" asChild><a><span>{c('Applications', 'طلبات التقديم')}</span><strong>{owned ? state.applications.length : '—'}</strong></a></Link><Link href="/(app)/skills-passport" asChild><a><span>{c('Skills passport', 'جواز المهارات')}</span><Ionicons name="open-outline" size={18} aria-hidden color="currentColor" /></a></Link></section>
      <section className="atlas-activity"><h2>{c('Latest activity', 'آخر النشاطات')}</h2>{owned && state.applications.length ? <ul>{state.applications.slice(0, 3).map(item => <li key={item.application_id}><strong>{item.opportunity_title || item.organization}</strong><span>{item.status.replaceAll('_', ' ')}</span></li>)}</ul> : <p>{c('Your applications and career activity will appear here as you get started.', 'ستظهر طلباتك ونشاطاتك المهنية هنا عندما تبدأ.')}</p>}<Link href="/(app)/progress" asChild><a>{c('View my progress', 'عرض تقدّمي')}</a></Link></section>
      <button className="desk-action atlas-refresh" type="button" disabled={state.refreshingDashboard} onClick={refresh}>{state.refreshingDashboard ? c('Refreshing…', 'جارٍ التحديث…') : c('Refresh workspace', 'تحديث المساحة')}</button>
    </aside></div>
  </div>;
}
