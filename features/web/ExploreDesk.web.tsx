import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useAuth } from '@/features';
import { forEducation } from '@/features/home/educationFit';
import { useNavigatorMatches } from './useNavigatorMatches.web';
import { mergeMatches } from './navigatorMatches';
import { applicationLinkFor, exploreKind, diverseExplore, extraExploreFilters } from '@/features/home/opportunityFeed';
import { useAppLocale } from '@/hooks/useAppLocale';
import { isOpportunityVerified, type VerifiedOpportunityItem } from '@/services/homepageApi';
import { useStudentWorkspaceStore } from '@/store/useStudentWorkspaceStore';

import './explore.css';

type Filter = typeof extraExploreFilters[number][0] | 'all' | 'saved' | 'specialist' | 'competition' | 'internship' | 'scholarship' | 'graduate' | 'job';
type Selection = { item: VerifiedOpportunityItem; specialist: boolean };

export function ExploreDesk(): React.JSX.Element {
  const { session } = useAuth();
  const ownerUid = useStudentWorkspaceStore((s) => s.ownerUid);
  const locale = useAppLocale();
  if (!session?.uid || ownerUid !== session.uid) {
    return <div className="explore-desk" dir={locale.direction} lang={locale.language} role="status">{locale.isRTL ? 'جارٍ تحميل الفرص…' : 'Loading opportunities…'}</div>;
  }
  // Remount local search, selections and errors when the authenticated owner changes.
  return <OwnedExploreDesk key={session.uid} uid={session.uid} />;
}

function OwnedExploreDesk({ uid }: { uid: string }): React.JSX.Element {
  const { t } = useTranslation('common');
  const locale = useAppLocale();
  const { syncOnboardingProgress } = useAuth();
  const workspace = useStudentWorkspaceStore();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [selection, setSelection] = useState<Selection | null>(null);
  const [dismissingId, setDismissingId] = useState<string | null>(null);
  const [dismissError, setDismissError] = useState<string | null>(null);
  const dismissRequest = useRef<object | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const searchId = useId();
  const resultsId = useId();
  const researchId = useId();
  const active = workspace.activeTab === 'explore';
  const level = workspace.profile?.education_level;
  const recommendations = useMemo(() => forEducation(workspace.recommendedOpportunities, level), [workspace.recommendedOpportunities, level]);
  const researchItems = useMemo(() => forEducation(workspace.research.items, level), [workspace.research.items, level]);
  const navigator = useNavigatorMatches(uid, workspace.profile);
  const nafis = navigator.items.filter(item=>item.nafis);
  const combined = mergeMatches(recommendations, researchItems, navigator.items);
  const researchAvailable = researchItems.length > 0;
  const currentFilter = workspace.exploreSavedOnly ? 'saved' : filter === 'saved' || (filter === 'specialist' && !researchAvailable) ? 'all' : filter;
  const selected = active && selection && (!selection.specialist || researchItems.includes(selection.item)) ? selection.item : null;
  const number = (value: number) => value.toLocaleString(locale.localeTag);
  const copy = (en: string, ar: string) => locale.isRTL ? ar : en;
  const selectFilter = (next: Filter) => {
    setFilter(next);
    workspace.setExploreSavedOnly(next === 'saved');
    if (next === 'specialist') setQuery('');
  };
  const source = currentFilter === 'saved' ? workspace.savedOpportunities.map((record) => record.opportunity) : currentFilter === 'specialist' ? researchItems : currentFilter === 'nafis' ? nafis : currentFilter === 'all' ? diverseExplore(combined) : combined;
  const results = source.filter((item) => {
    if (!['all', 'saved', 'specialist', 'nafis'].includes(currentFilter)) {
      if (exploreKind(item) !== currentFilter) return false;
    }
    const search = query.trim().toLowerCase();
    return !search || [item.title, item.organization, item.employer, item.provider, item.location, item.emirate, item.category, item.summary, item.description].filter(Boolean).join(' ').toLowerCase().includes(search);
  });
  const loading = currentFilter === 'saved' ? workspace.loadingSaved : currentFilter === 'specialist' ? workspace.research.status === 'loading' : workspace.loadingRecommendations || navigator.query.isFetching;
  const feedError = currentFilter === 'saved' ? workspace.savedError : currentFilter === 'specialist' ? null : currentFilter === 'nafis' ? navigator.query.error?.message : workspace.recError || navigator.query.error?.message;
  const canAct = () => useStudentWorkspaceStore.getState().ownerUid === uid;
  const closeDetails = useCallback(() => setSelection(null), []);

  const [wasActive, setWasActive] = useState(active);
  if (wasActive !== active) { setWasActive(active); if (!active) setSelection(null); }
  useEffect(() => () => { dismissRequest.current = null; }, []);

  const refresh = () => {
    if (!canAct() || workspace.refreshingDashboard) return;
    void navigator.query.refetch();
    void workspace.refreshDashboard(uid, t('errors.unexpected'), (profile) => {
      if (!canAct()) return;
      syncOnboardingProgress({
        onboardingStatus: profile.onboarding_status,
        onboardingCompleted: profile.onboarding_completed,
        missingMandatoryFields: profile.missing_mandatory_fields,
        profilePhotoStatus: profile.profile_photo_status,
        photoStepCompleted: profile.photo_step_completed,
      });
    });
  };
  const bookmark = (item: VerifiedOpportunityItem) => {
    if (canAct()) void workspace.toggleBookmark(item, t('errors.unexpected'));
  };
  const dismiss = async () => {
    if (!selected || !canAct() || dismissRequest.current) return;
    const item = selected;
    const request = {};
    dismissRequest.current = request;
    setDismissingId(item.id);
    setDismissError(null);
    try {
      await workspace.dismissRecommendation(item.id);
      if (dismissRequest.current !== request || !canAct()) return;
      setSelection((current) => current?.item.id === item.id ? null : current);
    } catch (error) {
      if (dismissRequest.current === request && canAct()) setDismissError(error instanceof Error ? error.message : t('errors.unexpected'));
    } finally {
      if (dismissRequest.current === request) {
        dismissRequest.current = null;
        setDismissingId(null);
      }
    }
  };
  const filters: { key: Filter; label: string }[] = [
    { key: 'all', label: t('home.filterAll') },
    { key: 'saved', label: `${t('home.filterSaved')} (${number(workspace.savedOpportunities.length)})` },
    ...(researchAvailable ? [{ key: 'specialist' as const, label: t('home.specialistMatches', { count: researchItems.length }) }] : []),
    ...extraExploreFilters.map(([key,en,ar])=>({key,label:copy(en,ar)})),
    { key: 'competition', label: t('home.competitionFilter') },
    { key: 'internship', label: t('home.filterInternship') },
    { key: 'scholarship', label: t('home.filterScholarship') },
    { key: 'graduate', label: t('home.filterGraduate') },
    { key: 'job', label: t('home.filterJob') },
  ];
  const provider = (item: VerifiedOpportunityItem) => item.organization || item.employer || item.provider || copy('UAE partner', 'جهة شريكة في الإمارات');
  const location = (item: VerifiedOpportunityItem) => item.location || item.emirate || copy('UAE', 'الإمارات العربية المتحدة');
  const matchReason = (item: VerifiedOpportunityItem) => locale.isRTL ? item.match_reason_ar || item.match_reason_en : item.match_reason_en || item.match_reason_ar;
  const bookmarkButton = (item: VerifiedOpportunityItem) => {
    if ('navigator' in item) return null;
    const saved = workspace.savedIds.includes(item.id);
    const busy = workspace.pendingBookmarkIds.includes(item.id);
    return <button type="button" className="explore-button explore-bookmark" aria-pressed={saved} aria-label={`${t(saved ? 'home.bookmarkRemoveLabel' : 'home.bookmarkSaveLabel')}: ${item.title}`} disabled={busy || dismissingId === item.id} aria-busy={busy} onClick={() => bookmark(item)}>
      <span aria-hidden="true">{busy ? '…' : saved ? '▣' : '☆'}</span>
      {busy ? copy('Saving…', 'جارٍ الحفظ…') : t(saved ? 'home.savedBadge' : 'home.bookmarkSaveLabel')}
    </button>;
  };
  const errorNotice = (message: string, clear: () => void) => <div className="explore-error" role="alert"><p>{message}</p><button className="explore-button" type="button" onClick={clear}>{t('home.closeModal')}</button></div>;
  const applicationLink = applicationLinkFor(selected);
  const officialLink = [applicationLink, selected?.official_url, selected?.source_url, selected?.url].find((url) => {
    if (!url || !/^https:\/\//i.test(url)) return false;
    try { return new URL(url).protocol === 'https:'; } catch { return false; }
  });

  return <section className="explore-desk" dir={locale.direction} lang={locale.language} aria-label={t('home.opportunitiesTitle')}>
    <div className="explore-toolbar">
      <div className="explore-search">
        <label htmlFor={searchId}>{copy('Search opportunities', 'البحث عن الفرص')}</label>
        <div className="explore-search-field">
          <span aria-hidden="true">⌕</span>
          <input ref={searchRef} id={searchId} type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('home.searchPlaceholder')} aria-controls={resultsId} />
          {query && <button type="button" className="explore-clear" aria-label={copy('Clear search', 'مسح البحث')} onClick={() => { setQuery(''); searchRef.current?.focus(); }}>×</button>}
        </div>
      </div>
      <button type="button" className="explore-button" onClick={refresh} disabled={workspace.refreshingDashboard} aria-busy={workspace.refreshingDashboard}>{workspace.refreshingDashboard ? copy('Refreshing…', 'جارٍ التحديث…') : t('home.refreshAction')}</button>
    </div>

    <div className="explore-layout">
      <aside className="explore-sidebar" aria-label={copy('Discovery controls', 'أدوات استكشاف الفرص')}>
        <fieldset className="explore-filters">
          <legend>{copy('Browse by', 'تصفّح حسب')}</legend>
          <div className="explore-filter-options">{filters.map(({ key, label }) => <button className="explore-filter" type="button" key={key} aria-pressed={currentFilter === key} aria-controls={resultsId} onClick={() => selectFilter(key)}>{label}</button>)}</div>
        </fieldset>
        <section className="explore-research" aria-labelledby={researchId}>
          <span className="explore-research-symbol" aria-hidden="true">✧</span>
          <h2 id={researchId}>{t('home.researchTitle')}</h2>
          <p>{t('home.researchDescription')}</p>
          <button className="explore-button explore-primary" type="button" disabled={workspace.research.status === 'loading' || workspace.refreshingDashboard} aria-busy={workspace.research.status === 'loading'} onClick={() => {
            if (!canAct()) return;
            selectFilter('specialist');
            void workspace.runResearch(uid);
          }}>{workspace.research.status === 'loading' ? copy('Finding matches…', 'جارٍ البحث عن فرص…') : t('home.researchAction')}</button>
          <div className="explore-research-status" role="status" aria-live="polite">
            {workspace.research.status !== 'idle' && <p>{t(`home.researchStatus.${workspace.research.status}`, { count: researchItems.length })}</p>}
            {researchAvailable && Boolean(workspace.research.specialistCount) && <p>{t('home.researchTeam', { count: workspace.research.specialistCount })}</p>}
          </div>
        </section>
      </aside>

      <section id={resultsId} className="explore-results" aria-label={t('home.opportunitiesTitle')}>
        <header className="explore-results-header">
          <div><h2>{t('home.opportunitiesTitle')}</h2><p>{t('home.exploreSubtitle')}</p></div>
          <span className="explore-count" role="status" aria-live="polite">{copy(`${number(results.length)} results`, `${number(results.length)} نتيجة`)}</span>
        </header>
        {workspace.bookmarkError && !selected && errorNotice(workspace.bookmarkError, workspace.clearBookmarkError)}
        {dismissError && !selected && errorNotice(dismissError, () => setDismissError(null))}
        {feedError && <div className="explore-error" role="alert"><div><h3>{t('home.opportunitiesErrorTitle')}</h3><p>{feedError}</p></div><button className="explore-button" type="button" disabled={workspace.refreshingDashboard} onClick={refresh}>{t('home.refreshAction')}</button></div>}
        {loading && source.length === 0 ? <div className="explore-empty" role="status">{copy('Loading opportunities…', 'جارٍ تحميل الفرص…')}</div> : results.length ? <ul className="explore-result-list">
          {results.map((item) => <li className="explore-result" key={item.id}>
            <div className="explore-result-main">
              <div className="explore-meta"><span>{'nafis' in item && item.nafis ? 'Nafis · ' : ''}{item.category || item.record_type || copy('Opportunity', 'فرصة')}</span>{isOpportunityVerified(item) && <span className="explore-verified">{t(currentFilter === 'specialist' && !applicationLinkFor(item) ? 'home.officialInfoLabel' : 'home.verifiedLabel')}</span>}</div>
              <h3><button type="button" className="explore-title-button" onClick={() => { setDismissError(null); setSelection({ item, specialist: currentFilter === 'specialist' }); }}>{item.title}</button></h3>
              <p className="explore-provider"><bdi>{provider(item)}</bdi><span aria-hidden="true"> · </span><bdi>{location(item)}</bdi></p>
              {(item.summary || item.description) && <p className="explore-summary">{item.summary || item.description}</p>}
              {matchReason(item) && <p className="explore-match">{matchReason(item)}</p>}
              {item.verified_compensation && <p className="explore-compensation">{item.verified_compensation}</p>}
            </div>
            <div className="explore-result-actions">
              {(item.deadline || item.application_deadline) && <p className="explore-deadline">{t('home.deadlineLabel', { date: item.deadline || item.application_deadline })}</p>}
              {bookmarkButton(item)}
              <button className="explore-button explore-detail-button" type="button" aria-label={`${t('home.viewDetailsAction')}: ${item.title}`} onClick={() => { setDismissError(null); setSelection({ item, specialist: currentFilter === 'specialist' }); }}>{t('home.viewDetailsAction')}<span aria-hidden="true">{locale.isRTL ? '←' : '→'}</span></button>
            </div>
          </li>)}
        </ul> : !feedError && <div className="explore-empty"><span aria-hidden="true">⌕</span><h3>{t(currentFilter === 'saved' ? 'home.savedEmptyTitle' : 'home.opportunitiesEmptyTitle')}</h3><p>{t(currentFilter === 'saved' ? 'home.savedEmptyDesc' : 'home.opportunitiesEmptyDesc')}</p>
          {query || currentFilter !== 'all' ? <button className="explore-button" type="button" onClick={() => { setQuery(''); selectFilter('all'); }}>{copy('Clear filters', 'مسح عوامل التصفية')}</button> : <button className="explore-button" type="button" onClick={refresh} disabled={workspace.refreshingDashboard}>{t('home.refreshAction')}</button>}
        </div>}
      </section>
    </div>

    {selected && <OpportunityDialog title={selected.title} onClose={closeDetails} fallbackFocus={searchRef}>
      <p className="explore-provider"><bdi>{provider(selected)}</bdi><span aria-hidden="true"> · </span><bdi>{location(selected)}</bdi></p>
      {(selected.deadline || selected.application_deadline) && <p className="explore-deadline">{t('home.deadlineLabel', { date: selected.deadline || selected.application_deadline })}</p>}
      <p className="explore-source-notice">{t(applicationLink ? 'home.applicationNotice' : 'home.officialInfoNotice')}</p>
      {matchReason(selected) && <p className="explore-match">{matchReason(selected)}</p>}
      {(selected.summary || selected.description) && <p className="explore-detail-description">{selected.description || selected.summary}</p>}
      {selected.verified_compensation && <p className="explore-compensation">{selected.verified_compensation}</p>}
      <section className="explore-eligibility"><h3>{t('home.eligibilityLabel')}</h3><p>{selected.eligibility || t(selected.eligibility_status === 'ELIGIBLE_BASED_ON_AVAILABLE_EVIDENCE' ? 'home.eligibilityEvidence' : 'home.eligibilityUnknown')}</p></section>
      {workspace.bookmarkError && errorNotice(workspace.bookmarkError, workspace.clearBookmarkError)}
      {dismissError && errorNotice(dismissError, () => setDismissError(null))}
      <div className="explore-dialog-actions">{bookmarkButton(selected)}{officialLink && <a className="explore-button explore-primary" href={officialLink} target="_blank" rel="noopener noreferrer">{t(applicationLink && officialLink === applicationLink ? 'home.applyOfficialAction' : 'home.viewOfficialSource')}<span className="explore-sr-only">{copy(' (opens in a new tab)', ' (يفتح في علامة تبويب جديدة)')}</span><span aria-hidden="true">↗</span></a>}</div>
      {!('navigator' in selected) && <button type="button" className="explore-button explore-dismiss" disabled={dismissingId !== null || workspace.pendingBookmarkIds.includes(selected.id)} aria-busy={dismissingId === selected.id} onClick={() => void dismiss()}>{dismissingId === selected.id ? copy('Dismissing…', 'جارٍ إخفاء التوصية…') : t('home.dismissRecommendation')}</button>}
    </OpportunityDialog>}
  </section>;
}

function OpportunityDialog({ title, onClose, fallbackFocus, children }: {
  title: string;
  onClose: () => void;
  fallbackFocus: React.RefObject<HTMLInputElement | null>;
  children: React.ReactNode;
}): React.JSX.Element {
  const { t } = useTranslation('common');
  const locale = useAppLocale();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = dialogRef.current;
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const fallback = fallbackFocus.current;
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && dialog?.open) {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('keydown', escape, true);
    dialog?.showModal();
    titleRef.current?.focus();
    return () => {
      document.removeEventListener('keydown', escape, true);
      dialog?.close();
      if (trigger?.isConnected && trigger.getClientRects().length) trigger.focus();
      else if (fallback?.isConnected && fallback.getClientRects().length) fallback.focus();
    };
  }, [fallbackFocus, onClose]);
  return <dialog ref={dialogRef} className="explore-dialog" dir={locale.direction} lang={locale.language} aria-labelledby={titleId} onKeyDown={(event) => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); onClose(); } }} onCancel={(event) => { event.preventDefault(); onClose(); }}>
    <header className="explore-dialog-header"><h2 id={titleId} ref={titleRef} tabIndex={-1}>{title}</h2><button className="explore-button" type="button" onClick={onClose} aria-label={t('home.closeModal')}>×</button></header>
    <div className="explore-dialog-body">{children}</div>
  </dialog>;
}
