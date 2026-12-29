import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/features';
import { useAppLocale } from '@/hooks/useAppLocale';
import { learningApi, type Summary } from '@/services/learningApi';
import { useStudentWorkspaceStore } from '@/store/useStudentWorkspaceStore';
import { suggestedPlans } from './suggestedPlans';
import { useLearningCopy } from './learningCopy';
import { taskProgress } from './learningProgress';
import { lessonRoute, overviewRoute, nextLesson, primaryJourney } from './lessonNavigation';
import { useLessonVisit } from './lessonVisit';
import '../web/learning.css';

function LearningLink({ href, children, className = '', label }: {
  href: Href; children: React.ReactNode; className?: string; label?: string;
}) {
  return <Link href={href} asChild><a className={`web-learning-link ${className}`} aria-label={label}>{children}</a></Link>;
}

function LearningIcon({ kind = 'book' }: { kind?: 'book' | 'path' | 'video' | 'library' | 'award' | 'arrow' }) {
  const paths = {
    book: 'M12 5v15M3 4h5a4 4 0 0 1 4 2 4 4 0 0 1 4-2h5v15h-5a5 5 0 0 0-4 1 5 5 0 0 0-4-1H3Z',
    path: 'M5 5h10a4 4 0 0 1 0 8H9a4 4 0 0 0 0 8h10M3 3l4 4m0-4L3 7m14 12 2 2 2-2',
    video: 'M3 5h12v14H3ZM15 10l6-4v12l-6-4',
    library: 'M4 4h4v16H4ZM11 4v16M15 5l4-1 3 15-4 1Z',
    award: 'M8 14 6 22l6-3 6 3-2-8M19 8a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z',
    arrow: 'M4 12h16m-6-6 6 6-6 6',
  };
  return <svg className={`web-learning-icon web-learning-icon--${kind}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[kind]} /></svg>;
}

function LearningProgress({ completed, total, label }: { completed: number; total: number; label: string }) {
  return <div className="web-learning-progress">
    <span>{label}</span>
    {total > 0 && <progress value={completed} max={total} aria-label={label} />}
  </div>;
}

export function LearningTabExperience(): React.JSX.Element {
  const { session } = useAuth();
  const owner = session?.uid ?? '';
  const { t } = useTranslation();
  const locale = useAppLocale();
  const ar = locale.isRTL;
  const text = (en: string, arabic: string) => ar ? arabic : en;
  const copy = useLearningCopy();
  const profile = useStudentWorkspaceStore((s) => s.ownerUid === owner ? s.profile : null);
  const plans = suggestedPlans(profile, ar);
  const query = useQuery({ queryKey: ['study-journeys', owner], queryFn: learningApi.list, enabled: !!owner });
  const journeys = query.data?.journeys ?? [];
  const visit = useLessonVisit(owner).data;
  const activeJourneys = journeys.filter((j) => !j.course_progress?.is_complete);
  const completedJourneys = journeys.filter((j) => j.course_progress?.is_complete);
  const current = primaryJourney(activeJourneys, visit);
  const detail = useQuery({
    queryKey: ['study', owner, current?.journey_id],
    queryFn: () => learningApi.get(current!.journey_id),
    enabled: !!owner && !!current,
  });
  const next = detail.data && nextLesson(detail.data, visit);
  const week = detail.data?.current_week;
  const weeklyStats = week ? taskProgress([week]) : null;
  const refreshableTopics = React.useMemo(() => {
    if (!detail.data) return [];
    const weeks = [...detail.data.history, ...(detail.data.current_week ? [detail.data.current_week] : [])];
    const completedIds = new Set(weeks.flatMap((w) => w.tasks).filter((task) => task.status === 'completed' && task.topic_id).map((task) => task.topic_id!));
    const materialIds = new Set(detail.data.materials.filter((m) => ['notes', 'flashcards', 'quiz', 'mind_map'].includes(m.kind)).map((m) => m.topic));
    return (detail.data.curriculum?.modules.flatMap((m) => m.topics) ?? []).filter((topic) => completedIds.has(topic.id) || materialIds.has(topic.id)).slice(0, 3);
  }, [detail.data]);
  const refreshing = query.isFetching || (!!current && detail.isFetching);
  const refresh = () => {
    void query.refetch();
    if (current) void detail.refetch();
  };
  const status = (value: string) => t(`study.${value}`, { defaultValue: value });
  const journeyCard = (journey: Summary, completed: boolean) => <li key={journey.journey_id}>
    <LearningLink href={overviewRoute(journey.journey_id)} className="web-learning-journey" label={`${t('study.openJourney')}: ${journey.career_goal}`}>
      <div className="web-learning-row">
        <span className={`web-learning-symbol${completed ? ' web-learning-symbol--gold' : ''}`}><LearningIcon kind={completed ? 'award' : 'book'} /></span>
        <span className="web-learning-badge">{completed ? status('completed') : status(journey.status)}</span>
      </div>
      <h3>{journey.career_goal}</h3>
      {completed && <p>{t('study.courseComplete')}</p>}
      {journey.course_progress ? <LearningProgress completed={journey.course_progress.completed_lessons} total={journey.course_progress.total_lessons} label={t('study.lessonCount', journey.course_progress)} /> : <p>{text('Open your journey to view its learning plan.', 'افتح رحلتك للاطلاع على خطة التعلم.')}</p>}
      <span className="web-learning-inline-action">{copy.overview}<LearningIcon kind="arrow" /></span>
    </LearningLink>
  </li>;

  return <div className="web-learning" dir={ar ? 'rtl' : 'ltr'} lang={locale.language}>
    <div className="web-learning-toolbar">
      <p>{text('Your next lesson, your own pace.', 'درسك التالي، بالوتيرة التي تناسبك.')}</p>
      <div className="web-learning-actions">
        <button className="web-learning-button web-learning-button--quiet" type="button" onClick={refresh} disabled={!owner || refreshing}>{refreshing ? t('study.loading') : text('Refresh', 'تحديث')}</button>
        <LearningLink href="/(app)/learning-journey" className="web-learning-button web-learning-button--primary"><span aria-hidden="true">＋</span>{t('study.createCourse')}</LearningLink>
      </div>
    </div>

    <div className="web-learning-layout">
      <div className="web-learning-main">
        {!owner ? <section className="web-learning-panel web-learning-state" role="status"><h2>{text('Sign in to see your learning', 'سجّل الدخول لعرض تعلّمك')}</h2><p>{text('Your journeys and saved progress will appear here after you sign in.', 'ستظهر رحلاتك وتقدمك المحفوظ هنا بعد تسجيل الدخول.')}</p></section> : <>
          {query.isPending && <section className="web-learning-panel web-learning-state" role="status" aria-busy="true"><h2>{t('study.loading')}</h2><p>{text('Getting your learning journeys ready.', 'جارٍ تحميل رحلاتك التعليمية.')}</p><div className="web-learning-skeleton" aria-hidden="true" /></section>}
          {query.isError && <section className="web-learning-panel web-learning-error" role="alert"><h2>{t('study.loadFailedTitle')}</h2><p>{t('study.loadFailedBody')}</p><button className="web-learning-button" type="button" disabled={query.isFetching} onClick={() => void query.refetch()}>{t('study.retry')}</button></section>}
          {query.data && journeys.length === 0 && <section className="web-learning-panel web-learning-state web-learning-empty"><span className="web-learning-symbol"><LearningIcon /></span><h2>{t('study.startTitle')}</h2><p>{t('study.startBody')}</p><LearningLink href="/(app)/learning-journey" className="web-learning-button web-learning-button--primary">{t('study.createCourse')}<LearningIcon kind="arrow" /></LearningLink></section>}
          {current && <section className="web-learning-panel web-learning-focus" aria-label={copy.continue}>
            <div className="web-learning-row"><p className="web-learning-eyebrow">{copy.continue}</p><span className="web-learning-badge">{status(current.status)}</span></div>
            <h2>{next?.topic.title ?? current.career_goal}</h2>
            {next && <p className="web-learning-focus-meta">{current.career_goal}<span aria-hidden="true"> · </span>{t('study.minutes', { n: next.topic.estimated_minutes })}</p>}
            {next?.topic.outcome && <p className="web-learning-focus-outcome">{next.topic.outcome}</p>}
            {current.course_progress && <LearningProgress completed={current.course_progress.completed_lessons} total={current.course_progress.total_lessons} label={t('study.lessonCount', current.course_progress)} />}
            <div className="web-learning-actions">
              <LearningLink href={next ? lessonRoute(current.journey_id, next.topic.id) : overviewRoute(current.journey_id)} className="web-learning-button web-learning-button--primary">{next ? copy[next.action] : copy.overview}<LearningIcon kind="arrow" /></LearningLink>
              {next && <LearningLink href={overviewRoute(current.journey_id)} className="web-learning-button web-learning-button--quiet">{copy.overview}</LearningLink>}
            </div>
          </section>}
          {current && detail.isPending && <div className="web-learning-panel web-learning-state" role="status" aria-busy="true">{text('Loading your next lesson and weekly tasks…', 'جارٍ تحميل درسك التالي ومهامك الأسبوعية…')}</div>}
          {current && detail.isError && <section className="web-learning-panel web-learning-error" role="alert"><h2>{text('Lesson details could not be loaded', 'تعذّر تحميل تفاصيل الدرس')}</h2><p>{text('You can still open your journeys. Retry to load your weekly tasks and review topics.', 'لا يزال بإمكانك فتح رحلاتك. أعد المحاولة لتحميل المهام الأسبوعية وموضوعات المراجعة.')}</p><button className="web-learning-button" type="button" disabled={detail.isFetching} onClick={() => void detail.refetch()}>{t('study.retry')}</button></section>}
          {detail.data && <section className="web-learning-panel web-learning-week">
            <div className="web-learning-section-heading"><h2>{t('study.weeklyProgressTitle')}</h2><LearningLink href={overviewRoute(detail.data.journey_id, 'week')} className="web-learning-text-action">{copy.overview}<LearningIcon kind="arrow" /></LearningLink></div>
            {week && weeklyStats ? <>
              <h3>{t('study.week', { n: week.week_number })} · {week.theme}</h3>
              {weeklyStats.total > 0 ? <>
                <LearningProgress completed={weeklyStats.completed} total={weeklyStats.total} label={t('study.progressSummary', weeklyStats)} />
                <details className="web-learning-tasks" open><summary>{copy.details}<span className="web-learning-count">{weeklyStats.total}</span></summary><ul>{week.tasks.map((task) => <li key={task.task_id}>
                  <LearningLink href={task.topic_id ? lessonRoute(detail.data!.journey_id, task.topic_id, 'week') : overviewRoute(detail.data!.journey_id, 'week')} className="web-learning-task">
                    <span className={`web-learning-task-marker${task.status === 'completed' ? ' web-learning-task-marker--done' : ''}`} aria-hidden="true">{task.status === 'completed' ? '✓' : '•'}</span>
                    <span className="web-learning-task-copy"><strong>{task.title}</strong><span>{t('study.minutes', { n: task.estimated_minutes })}{task.date ? <> · <time dateTime={task.date}>{task.date}</time></> : null}</span></span>
                    <span className="web-learning-badge">{status(task.status)}</span>
                  </LearningLink>
                </li>)}</ul></details>
              </> : <p className="web-learning-muted">{text('No tasks scheduled for this week yet.', 'لا توجد مهام مجدولة لهذا الأسبوع بعد.')}</p>}
            </> : <p className="web-learning-muted">{text('Your weekly plan will appear here when it is available.', 'ستظهر خطتك الأسبوعية هنا عندما تصبح متاحة.')}</p>}
          </section>}
          {activeJourneys.length > 0 && <section className="web-learning-section"><div className="web-learning-section-heading"><h2>{t('study.activeJourneys')}</h2><span className="web-learning-count">{activeJourneys.length}</span></div><ul className="web-learning-journeys">{activeJourneys.map((journey) => journeyCard(journey, false))}</ul></section>}
          {completedJourneys.length > 0 && <section className="web-learning-section"><div className="web-learning-section-heading"><h2>{t('study.completedJourneys')}</h2><span className="web-learning-count">{completedJourneys.length}</span></div><ul className="web-learning-journeys">{completedJourneys.map((journey) => journeyCard(journey, true))}</ul></section>}
        </>}

        {plans.length > 0 && <section className="web-learning-section">
          <div className="web-learning-section-heading"><h2>{text('Course plans for you', 'خطط مقترحة لك')}</h2><span className="web-learning-eyebrow">{text('Made for your goals', 'لأهدافك')}</span></div>
          <p className="web-learning-muted">{text('Based on your education and choices. Review a plan before creating the course.', 'بناءً على تعليمك واختياراتك. راجع الخطة قبل إنشاء الدورة.')}</p>
          <div className="web-learning-plans">{plans.map((plan) => <article className="web-learning-panel web-learning-plan" key={plan.key}><span className="web-learning-symbol web-learning-symbol--gold"><LearningIcon kind="path" /></span><h3>{plan.goal}</h3><ol>{plan.steps.map((step) => <li key={step}>{step}</li>)}</ol><LearningLink href={{ pathname: '/(app)/learning-journey', params: { goal: plan.goal, outline: plan.steps.join('; ') } }} className="web-learning-text-action">{text('Review plan', 'راجع الخطة')}<LearningIcon kind="arrow" /></LearningLink></article>)}</div>
        </section>}
      </div>

      <aside className="web-learning-sidebar" aria-label={text('Learning resources', 'موارد التعلم')}>
        <section className="web-learning-panel web-learning-tools"><h2>{text('Learning tools', 'أدوات التعلم')}</h2><p className="web-learning-muted">{text('A little support for every step.', 'دعم في كل خطوة.')}</p><ul>
          {([
            { href: '/(app)/learning-path', icon: 'path', title: text('Learning paths', 'مسارات التعلم'), body: text('Explore a direction for your future.', 'اكتشف اتجاهًا لمستقبلك.') },
            { href: '/(app)/free-lesson', icon: 'book', title: text('Free lesson', 'درس مجاني'), body: text('Try something new, at your pace.', 'جرّب شيئًا جديدًا بوتيرتك.') },
            { href: '/(app)/lecture-studio', icon: 'video', title: text('Lecture Studio', 'استوديو المحاضرات'), body: text('Turn a topic into a video lesson.', 'حوّل موضوعًا إلى درس فيديو.') },
          ] as const).map((tool) => <li key={tool.href}><LearningLink href={tool.href} className="web-learning-tool"><span className="web-learning-symbol"><LearningIcon kind={tool.icon} /></span><span><strong>{tool.title}</strong><small>{tool.body}</small></span><LearningIcon kind="arrow" /></LearningLink></li>)}
        </ul></section>
        <LearningLink href="/(app)/learning-library" className="web-learning-panel web-learning-resource"><span className="web-learning-symbol"><LearningIcon kind="library" /></span><h2>{copy.library}</h2><p>{copy.libraryBody}</p><span className="web-learning-inline-action">{text('Browse materials', 'تصفح المواد')}<LearningIcon kind="arrow" /></span></LearningLink>
        <LearningLink href="/(app)/skills-passport" className="web-learning-panel web-learning-resource web-learning-passport"><span className="web-learning-symbol web-learning-symbol--gold"><LearningIcon kind="award" /></span><h2>{t('study.passport')}</h2><p>{copy.passportHint}</p><span className="web-learning-inline-action">{t('study.currentSkills')}<LearningIcon kind="arrow" /></span></LearningLink>
        {detail.data && <section className="web-learning-panel web-learning-review"><h2>{t('study.refreshConceptTitle')}</h2><p className="web-learning-muted">{t('study.refreshConceptBody')}</p>{refreshableTopics.length > 0 ? <ul>{refreshableTopics.map((topic) => <li key={topic.id}><LearningLink href={lessonRoute(detail.data!.journey_id, topic.id)} label={`${t('study.refreshConceptAction')}: ${topic.title}`}><strong>{topic.title}</strong><p>{topic.outcome}</p><span className="web-learning-inline-action">{copy.review}<LearningIcon kind="arrow" /></span></LearningLink></li>)}</ul> : <p className="web-learning-review-empty">{text('Complete a lesson or save study materials to build your review list.', 'أكمل درسًا أو احفظ مواد دراسية لإعداد قائمة المراجعة.')}</p>}<LearningLink href={{ pathname: '/(app)/learning-library', params: { jid: detail.data.journey_id } }} className="web-learning-text-action">{copy.library}<LearningIcon kind="arrow" /></LearningLink></section>}
      </aside>
    </div>
  </div>;
}
