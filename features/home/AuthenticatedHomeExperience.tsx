import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import {
  Alert,
  FlatList,
  Linking,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { StudentProfilePane } from '@/app/(app)/profile';
import { WorkspaceTab } from '@/components/ui/WorkspaceTab';
import { applicationLinkFor, selectHomeOpportunityFeed } from '@/features/home/opportunityFeed';
import { LearningTabExperience } from '@/features/learning/LearningTabExperience';
import { WorkspaceHeader, WorkspaceNavigation } from '@/features/home/WorkspaceNavigation';
import {
  AppText,
  CourseCard,
  EmptyState,
  ErrorState,
  FeatureCard,
  FilterChip,
  IconButton,
  LoadingSkeleton,
  OpportunityCard,
  PrimaryButton,
  SearchBar,
  SecondaryButton,
  SectionHeader,
  StatCard,
  StatusBadge,
  TouchTarget,
  type BottomNavDestination,
} from '@/components/ui';
import { useAuth } from '@/features';
import { useAppLocale } from '@/hooks/useAppLocale';
import {
  type StudentLearningPathItem,
  type VerifiedCourseRecommendationItem,
  type VerifiedOpportunityItem,
} from '@/services/homepageApi';
import { learningApi } from '@/services/learningApi';
import { useStudentWorkspaceStore } from '@/store/useStudentWorkspaceStore';
import {
  masariColors,
  masariLayout,
  masariRadii,
  masariShadows,
} from '@/styles/tokens';
import type { MasariStudentProfile } from '@/types/onboarding';

type ExploreCategoryKey =
  | 'all'
  | 'saved'
  | 'specialist'
  | 'internship'
  | 'scholarship'
  | 'graduate'
  | 'competition'
  | 'job';

interface CareerNextStepItem {
  readonly id: string;
  readonly icon: keyof typeof Ionicons.glyphMap;
  readonly title: string;
  readonly subtitle: string;
  readonly actionLabel: string;
  readonly dueDate?: string | null;
  readonly onPress: () => void;
}

interface RecentActivityRow {
  readonly id: string;
  readonly icon: keyof typeof Ionicons.glyphMap;
  readonly title: string;
  readonly subtitle: string;
  readonly statusLabel: string;
  readonly onPress: () => void;
}

export function AuthenticatedHomeExperience(): React.JSX.Element {
  const { t } = useTranslation('common');
  const locale = useAppLocale();
  const router = useRouter();
  const params = useLocalSearchParams<{ tab?: string }>();
  const { session, syncOnboardingProgress } = useAuth();
  const userUid = session?.uid ?? null;

  const setActiveTab = useStudentWorkspaceStore((s) => s.setActiveTab);
  const exploreSavedOnly = useStudentWorkspaceStore((s) => s.exploreSavedOnly);
  const setExploreSavedOnly = useStudentWorkspaceStore(
    (s) => s.setExploreSavedOnly,
  );
  const openExploreDestination = useStudentWorkspaceStore(
    (s) => s.openExploreDestination,
  );
  const openProfileDestination = useStudentWorkspaceStore(
    (s) => s.openProfileDestination,
  );

  const profile = useStudentWorkspaceStore((s) => s.profile);
  const cvDocuments = useStudentWorkspaceStore((s) => s.cvDocuments);
  const recommendedOpportunities = useStudentWorkspaceStore(
    (s) => s.recommendedOpportunities,
  );
  const liveOpportunities = useStudentWorkspaceStore((s) => s.opportunities);
  const savedOpportunities = useStudentWorkspaceStore(
    (s) => s.savedOpportunities,
  );
  const savedIds = useStudentWorkspaceStore((s) => s.savedIds);
  const pendingBookmarkIds = useStudentWorkspaceStore(
    (s) => s.pendingBookmarkIds,
  );
  const bookmarkError = useStudentWorkspaceStore((s) => s.bookmarkError);
  const clearBookmarkError = useStudentWorkspaceStore(
    (s) => s.clearBookmarkError,
  );
  const toggleBookmark = useStudentWorkspaceStore((s) => s.toggleBookmark);

  const liveLearningPaths = useStudentWorkspaceStore((s) => s.learningPaths);
  const recommendedCourses = useStudentWorkspaceStore(
    (s) => s.recommendedCourses,
  );
  const applications = useStudentWorkspaceStore((s) => s.applications);
  const notifications = useStudentWorkspaceStore((s) => s.notifications);

  const loadingRecommendations = useStudentWorkspaceStore(
    (s) => s.loadingRecommendations,
  );
  const loadingSaved = useStudentWorkspaceStore((s) => s.loadingSaved);
  const loadingLearning = useStudentWorkspaceStore((s) => s.loadingLearning);
  const refreshing = useStudentWorkspaceStore((s) => s.refreshingDashboard);

  const recError = useStudentWorkspaceStore((s) => s.recError);
  const savedError = useStudentWorkspaceStore((s) => s.savedError);
  const learnError = useStudentWorkspaceStore((s) => s.learnError);

  const loadInitialDashboard = useStudentWorkspaceStore(
    (s) => s.loadInitialDashboard,
  );
  const refreshDashboard = useStudentWorkspaceStore((s) => s.refreshDashboard);

  const journeysQuery = useQuery({
    queryKey: ['study-journeys', userUid ?? ''],
    queryFn: learningApi.list,
    enabled: !!userUid,
  });
  const passportQuery = useQuery({
    queryKey: ['skills-passport', userUid ?? ''],
    queryFn: learningApi.passport,
    enabled: !!userUid,
  });
  const journeysList = journeysQuery.data?.journeys ?? [];
  const totalLessonsCount = journeysList.reduce(
    (acc, j) => acc + (j.course_progress?.total_lessons ?? 0),
    0,
  );
  const completedLessonsCount = journeysList.reduce(
    (acc, j) => acc + (j.course_progress?.completed_lessons ?? 0),
    0,
  );
  const overallLessonPct =
    totalLessonsCount > 0
      ? Math.round((completedLessonsCount / totalLessonsCount) * 100)
      : 0;
  const passportSkillsCount = passportQuery.data?.skills.length ?? 0;

  const switchTab = useCallback(
    (nextTab: BottomNavDestination) => {
      setActiveTab(nextTab);
      if (params.tab) {
        router.setParams({ tab: undefined });
      }
    },
    [params.tab, router, setActiveTab],
  );

  useEffect(() => {
    if (
      params.tab === 'home' ||
      params.tab === 'explore' ||
      params.tab === 'learning' ||
      params.tab === 'profile'
    ) {
      setActiveTab(params.tab);
      router.setParams({ tab: undefined });
    }
  }, [params.tab, router, setActiveTab]);

  const handleProfileSyncedToAuth = useCallback(
    (prof: MasariStudentProfile) => {
      syncOnboardingProgress({
        onboardingStatus: prof.onboarding_status,
        onboardingCompleted: prof.onboarding_completed,
        missingMandatoryFields: prof.missing_mandatory_fields,
        profilePhotoStatus: prof.profile_photo_status,
        photoStepCompleted: prof.photo_step_completed,
      });
    },
    [syncOnboardingProgress],
  );

  // Load initial workspace data once per authenticated user — never on tab/page switches
  useEffect(() => {
    if (!userUid) {
      return;
    }
    void loadInitialDashboard(
      userUid,
      t('errors.unexpected'),
      handleProfileSyncedToAuth,
    );
  }, [handleProfileSyncedToAuth, loadInitialDashboard, t, userUid]);

  // Explicit full reload triggered strictly by user pull-to-refresh or retry CTA
  const handleManualRefresh = useCallback(() => {
    if (!userUid) {
      return;
    }
    void refreshDashboard(
      userUid,
      t('errors.unexpected'),
      handleProfileSyncedToAuth,
    );
  }, [handleProfileSyncedToAuth, refreshDashboard, t, userUid]);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setCategoryFilter] =
    useState<ExploreCategoryKey>('all');
  const research = useStudentWorkspaceStore((s) => s.research);
  const ownerUid = useStudentWorkspaceStore((s) => s.ownerUid);
  const researchAvailable = Boolean(userUid && ownerUid === userUid && research.items.length);
  const categoryFilter = exploreSavedOnly ? 'saved' : selectedCategory === 'saved' || (selectedCategory === 'specialist' && !researchAvailable) ? 'all' : selectedCategory;

  const handleSelectExploreFilter = useCallback(
    (key: ExploreCategoryKey) => {
      setCategoryFilter(key);
      setExploreSavedOnly(key === 'saved');
    },
    [setExploreSavedOnly],
  );

  const [notifModalOpen, setNotifModalOpen] = useState(false);
  const [regularSelection, setSelectedOpportunity] = useState<VerifiedOpportunityItem | null>(null);
  const [researchSelection, setResearchSelection] = useState<VerifiedOpportunityItem | null>(null);
  const selectedOpportunity = regularSelection || (researchAvailable && researchSelection && research.items.includes(researchSelection) ? researchSelection : null);
  const closeOpportunity = () => { setSelectedOpportunity(null); setResearchSelection(null); };
  const [selectedLearningTrack, setSelectedLearningTrack] =
    useState<StudentLearningPathItem | null>(null);
  const [selectedVerifiedCourse, setSelectedVerifiedCourse] =
    useState<VerifiedCourseRecommendationItem | null>(null);

  const rowDir = locale.rowDirection;
  const savedFullName = profile?.full_name.trim() || '';
  const firstName =
    savedFullName.split(/\s+/)[0] ||
    (locale.language === 'ar' ? 'طالب' : 'Student');

  const unreadNotifCount = useMemo(
    () => notifications.filter((n) => n.is_read === false).length,
    [notifications],
  );

  const savedIdSet = useMemo(() => new Set(savedIds), [savedIds]);

  const homeOpportunityFeed = useMemo(
    () => selectHomeOpportunityFeed(recommendedOpportunities),
    [recommendedOpportunities],
  );
  const homeOpportunityItems = homeOpportunityFeed.items;
  const homeOpportunityError =
    homeOpportunityItems.length === 0 ? recError : null;

  const filteredOpportunities = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const sourceList: readonly VerifiedOpportunityItem[] =
      categoryFilter === 'saved'
        ? savedOpportunities.map((rec) => rec.opportunity)
        : categoryFilter === 'specialist' ? research.items : recommendedOpportunities;

    if (!userUid || ownerUid !== userUid) return [];
    return sourceList.filter((item) => {
      if (categoryFilter !== 'all' && categoryFilter !== 'saved' && categoryFilter !== 'specialist') {
        const cat = `${item.category || ''} ${item.record_type || ''}`.toLowerCase();
        if (categoryFilter === 'competition' ? !/hackathon|mlh_event|competition/.test(cat) : !cat.includes(categoryFilter)) {
          return false;
        }
      }
      if (!q) return true;
      const haystack = [
        item.title,
        item.organization,
        item.employer,
        item.provider,
        item.location,
        item.emirate,
        item.category,
        item.summary,
        item.description,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [categoryFilter, recommendedOpportunities, research.items, savedOpportunities, searchQuery, userUid, ownerUid]);

  const nextCareerSteps = useMemo<readonly CareerNextStepItem[]>(() => {
    const steps: CareerNextStepItem[] = [];

    const upcomingSaved = savedOpportunities.find(
      (rec) =>
        Boolean(
          rec.opportunity.application_deadline || rec.opportunity.deadline,
        ),
    );
    if (upcomingSaved) {
      const due =
        upcomingSaved.opportunity.application_deadline ||
        upcomingSaved.opportunity.deadline ||
        '';
      steps.push({
        id: `step-deadline-${upcomingSaved.opportunity_id}`,
        icon: 'calendar-outline',
        title: t('home.stepDeadlineTitle'),
        subtitle: t('home.stepDeadlineSub', {
          title: upcomingSaved.opportunity.title,
          date: due,
        }),
        actionLabel: t('home.stepDeadlineAction'),
        dueDate: due,
        onPress: () => setSelectedOpportunity(upcomingSaved.opportunity),
      });
    }

    if (profile && cvDocuments.length === 0) {
      steps.push({
        id: 'step-cv',
        icon: 'document-text-outline',
        title: t('home.stepCvTitle'),
        subtitle: t('home.stepCvSub'),
        actionLabel: t('home.stepCvAction'),
        onPress: () => openProfileDestination({ section: 'documents', edit: false }),
      });
    }

    if (profile && profile.skills.length === 0) {
      steps.push({
        id: 'step-skills',
        icon: 'construct-outline',
        title: t('home.stepSkillsTitle'),
        subtitle: t('home.stepSkillsSub'),
        actionLabel: t('home.stepSkillsAction'),
        onPress: () => openProfileDestination({ edit: true }),
      });
    }

    if (
      profile &&
      (!profile.institution ||
        !(profile.field_of_study || profile.major_or_course))
    ) {
      steps.push({
        id: 'step-education',
        icon: 'school-outline',
        title: t('home.stepEducationTitle'),
        subtitle: t('home.stepEducationSub'),
        actionLabel: t('home.stepEducationAction'),
        onPress: () => openProfileDestination({ edit: true }),
      });
    }

    if (savedOpportunities.length > 0 && !upcomingSaved) {
      steps.push({
        id: 'step-saved',
        icon: 'bookmark-outline',
        title: t('home.stepSavedTitle'),
        subtitle: t('home.stepSavedSub', {
          count: savedOpportunities.length,
        }),
        actionLabel: t('home.stepSavedAction'),
        onPress: () => openExploreDestination({ savedOnly: true }),
      });
    }

    if (recommendedCourses.length > 0 || liveLearningPaths.length > 0) {
      steps.push({
        id: 'step-learning',
        icon: 'ribbon-outline',
        title: t('home.stepLearningTitle'),
        subtitle: t('home.stepLearningSub'),
        actionLabel: t('home.stepLearningAction'),
        onPress: () => switchTab('learning'),
      });
    }

    const totalOppCount =
      liveOpportunities.length || recommendedOpportunities.length;
    if (totalOppCount > 0) {
      steps.push({
        id: 'step-explore',
        icon: 'compass-outline',
        title: t('home.stepInternshipsTitle'),
        subtitle: t('home.stepInternshipsSub', { count: totalOppCount }),
        actionLabel: t('home.stepInternshipsAction'),
        onPress: () => openExploreDestination({ savedOnly: false }),
      });
    }

    return steps.slice(0, 3);
  }, [
    cvDocuments.length,
    liveLearningPaths.length,
    liveOpportunities.length,
    openExploreDestination,
    openProfileDestination,
    profile,
    recommendedCourses.length,
    recommendedOpportunities.length,
    savedOpportunities,
    switchTab,
    t,
  ]);

  const recentActivityItems = useMemo<readonly RecentActivityRow[]>(() => {
    const items: RecentActivityRow[] = [];

    for (const app of applications.slice(0, 2)) {
      const linkedOpp = liveOpportunities.find(
        (o) => o.id === app.opportunity_id,
      );
      items.push({
        id: `act-app-${app.application_id}`,
        icon: 'briefcase-outline',
        title:
          app.opportunity_title ||
          linkedOpp?.title ||
          app.opportunity_id,
        subtitle:
          app.organization ||
          linkedOpp?.organization ||
          linkedOpp?.provider ||
          'UAE Partner',
        statusLabel: t('home.activityApplicationStatus', {
          status: app.status,
        }),
        onPress: () => {
          if (linkedOpp) {
            setSelectedOpportunity(linkedOpp);
          } else {
            openExploreDestination({ savedOnly: false });
          }
        },
      });
    }

    for (const saved of savedOpportunities.slice(0, 2)) {
      if (items.length >= 3) break;
      items.push({
        id: `act-saved-${saved.opportunity_id}`,
        icon: 'bookmark',
        title: saved.opportunity.title,
        subtitle:
          saved.opportunity.organization ||
          saved.opportunity.employer ||
          saved.opportunity.provider ||
          'UAE Partner',
        statusLabel: t('home.activitySavedStatus'),
        onPress: () => setSelectedOpportunity(saved.opportunity),
      });
    }

    for (const lp of liveLearningPaths.slice(0, 2)) {
      if (items.length >= 3) break;
      const pct = Math.round(lp.completion_percentage ?? 0);
      items.push({
        id: `act-lp-${lp.path_id || lp.id || lp.career_id}`,
        icon: 'school-outline',
        title: lp.title || lp.career_title || lp.career_id || 'Learning Track',
        subtitle: lp.category || t('home.learningTitle'),
        statusLabel: t('home.activityLearningStatus', { percent: pct }),
        onPress: () => switchTab('learning'),
      });
    }

    return items.slice(0, 3);
  }, [
    applications,
    liveLearningPaths,
    liveOpportunities,
    openExploreDestination,
    savedOpportunities,
    switchTab,
    t,
  ]);

  const handleToggleBookmark = useCallback(
    (opp: VerifiedOpportunityItem) => {
      void toggleBookmark(opp, t('errors.unexpected'));
    },
    [t, toggleBookmark],
  );

  const handleBottomNavSelect = useCallback(
    (dest: BottomNavDestination) => {
      switchTab(dest);
    },
    [switchTab],
  );

  const [dismissing, setDismissing] = useState(false);
  const selectedOppSaved = selectedOpportunity
    ? savedIdSet.has(selectedOpportunity.id)
    : false;
  const applicationLink = applicationLinkFor(selectedOpportunity);
  const selectedOppTargetUrl = [applicationLink, selectedOpportunity?.official_url, selectedOpportunity?.source_url, selectedOpportunity?.url]
    .find((url) => url && /^https:\/\//i.test(url));

  return (
    <SafeAreaView
      edges={['top', 'bottom', 'left', 'right']}
      style={styles.safeArea}>
      <WorkspaceHeader firstName={firstName} onNotificationsPress={() => setNotifModalOpen(true)} hasUnreadNotifications={unreadNotifCount > 0} />

      <View style={styles.workspaceStage}>
        {/* 1. HOME TAB — Personal Career Command Centre (ZERO profile completion widgets) */}
        <WorkspaceTab tab="home">
          <ScrollView
            style={styles.flexOne}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={handleManualRefresh}
                tintColor={masariColors.primary}
                colors={[masariColors.primary]}
              />
            }
            contentContainerStyle={styles.scrollContent}>
            {bookmarkError ? (
              <TouchTarget
                accessibilityRole="button"
                accessibilityLabel={bookmarkError}
                onPress={clearBookmarkError}
                style={[styles.bookmarkErrorBar, { flexDirection: rowDir }]}>
                <Ionicons
                  name="alert-circle-outline"
                  size={16}
                  color={masariColors.error}
                />
                <AppText
                  variant="caption"
                  style={[
                    styles.bookmarkErrorText,
                    { textAlign: locale.textAlignStart },
                  ]}>
                  {bookmarkError}
                </AppText>
              </TouchTarget>
            ) : null}

            {/* SECTION 1: MUSTAQBALI-INSPIRED HERO COMMAND BANNER */}
            <View style={[styles.mustaqbaliHero, masariShadows.elevated]}>
              <View style={[styles.commandHeader, { flexDirection: rowDir }]}>
                <View style={styles.heroPill}>
                  <AppText variant="caption" weight="700" style={styles.heroPillText}>
                    {t('mustaqbali.dashboard.heroBadge')}
                  </AppText>
                </View>
              </View>

              <AppText
                variant="title"
                weight="700"
                style={[styles.heroBannerTitle, { textAlign: locale.textAlignStart }]}>
                {t('home.welcomeBackTitle', { name: firstName })}
              </AppText>
              <AppText
                variant="bodySmall"
                style={[styles.heroBannerSub, { textAlign: locale.textAlignStart }]}>
                {t('home.careerGoalLabel')}:{' '}
                {profile?.preferred_roles?.[0] ||
                  profile?.career_interests?.[0] ||
                  t('home.careerGoalFallback')}
              </AppText>

              <View style={[styles.heroCtaRow, { flexDirection: rowDir }]}>
                <TouchTarget
                  accessibilityRole="button"
                  accessibilityLabel={t('mustaqbali.dashboard.askCoach')}
                  onPress={() => router.push({ pathname: '/(app)/guidance', params: { mode: 'text' } })}
                  style={[styles.heroGoldBtn, { flexDirection: rowDir }]}>
                  <Ionicons name="sparkles" size={16} color="#102A43" />
                  <AppText variant="bodySmall" weight="700" style={{ color: '#102A43' }}>
                    {t('mustaqbali.dashboard.askCoach')}
                  </AppText>
                </TouchTarget>
                <TouchTarget
                  accessibilityRole="button"
                  accessibilityLabel={t('mustaqbali.dashboard.openRoadmap')}
                  onPress={() => router.push('/(app)/roadmap')}
                  style={[styles.heroGhostBtn, { flexDirection: rowDir }]}>
                  <Ionicons name="map-outline" size={16} color={masariColors.white} />
                  <AppText variant="bodySmall" weight="700" style={{ color: masariColors.white }}>
                    {t('mustaqbali.dashboard.openRoadmap')}
                  </AppText>
                </TouchTarget>
              </View>
            </View>

            {/* SECTION 1B: REAL SUMMARY STATS GRID */}
            <View style={[styles.statsRow, { flexDirection: rowDir }]}>
              <StatCard
                icon="checkmark-circle-outline"
                tone="primary"
                value={totalLessonsCount > 0 ? `${overallLessonPct}%` : String(completedLessonsCount)}
                label={t('mustaqbali.dashboard.summaryProgress')}
                onPress={() => switchTab('learning')}
              />
              <StatCard
                icon="ribbon-outline"
                tone="violet"
                value={String(passportSkillsCount)}
                label={t('mustaqbali.dashboard.summarySkills')}
                onPress={() => router.push('/(app)/skills-passport')}
              />
              <StatCard
                icon="bookmark-outline"
                tone="success"
                value={String(savedOpportunities.length)}
                label={t('mustaqbali.dashboard.summarySaved')}
                onPress={() => openExploreDestination({ savedOnly: true })}
              />
            </View>

            {/* SECTION 2: CONTINUE LEARNING */}
            <View style={styles.learningHeroCard}>
              <View style={[styles.commandHeader, { flexDirection: rowDir }]}>
                <View style={styles.flexOne}>
                  <AppText variant="caption" weight="700" style={{ color: masariColors.primary, textAlign: locale.textAlignStart }}>
                    {locale.isRTL ? 'مساحة التعلم' : 'Learning workspace'}
                  </AppText>
                  <AppText accessibilityRole="header" variant="title" weight="700" style={{ textAlign: locale.textAlignStart }}>
                    {locale.isRTL ? 'خطوتك التعليمية التالية' : 'Your next learning step'}
                  </AppText>
                </View>
                <StatusBadge tone="primary" icon="school-outline" label={t('home.navLearning')} />
              </View>
              <AppText muted style={{ textAlign: locale.textAlignStart }}>
                {locale.isRTL
                  ? 'اعثر على درسك التالي وموادك المحفوظة أو ابدأ رحلة جديدة.'
                  : 'Find your next lesson and saved materials, or build a new plan.'}
              </AppText>
              <PrimaryButton
                icon="book-outline"
                label={locale.isRTL ? 'افتح مساحة التعلم' : 'Open Learning'}
                onPress={() => switchTab('learning')}
              />
            </View>

            {/* SECTION 2B: QUICK AI TOOLS */}
            <View style={styles.sectionBlock}>
              <SectionHeader title={t('home.quickToolsTitle')} />
              <View style={[styles.toolsGrid, { flexDirection: rowDir }]}>
                <View style={styles.toolCell}>
                  <FeatureCard
                    icon="chatbubbles-outline"
                    tone="primary"
                    title={t('home.guidanceAction')}
                    description={t('home.guidanceDesc')}
                    actionLabel={t('home.guidanceChat')}
                    onPress={() => router.push({ pathname: '/(app)/guidance', params: { mode: 'text' } })}
                  />
                </View>
                <View style={styles.toolCell}>
                  <FeatureCard
                    icon="school-outline"
                    tone="success"
                    title={t('home.learningPlanAction')}
                    description={t('home.learningPlanDesc')}
                    actionLabel={t('home.navLearning')}
                    onPress={() => router.push('/(app)/learning-journey')}
                  />
                </View>
                <View style={styles.toolCell}>
                  <FeatureCard
                    icon="mic-outline"
                    tone="violet"
                    title={t('home.interviewAction')}
                    description={t('home.interviewDesc')}
                    actionLabel={t('home.interviewAction')}
                    onPress={() => router.push('/(app)/interviews')}
                  />
                </View>
                <View style={styles.toolCell}>
                  <FeatureCard
                    icon="ribbon-outline"
                    tone="primary"
                    title={t('home.passportTitle')}
                    description={t('home.passportDesc')}
                    actionLabel={t('home.passportTitle')}
                    onPress={() => router.push('/(app)/skills-passport')}
                  />
                </View>
                <View style={styles.toolCell}>
                  <FeatureCard
                    icon="compass-outline"
                    tone="violet"
                    title={t('home.opportunitiesDiscoverTitle')}
                    description={t('home.opportunitiesDiscoverDesc')}
                    actionLabel={t('home.navExplore')}
                    onPress={() => openExploreDestination({ savedOnly: false })}
                  />
                </View>
                <View style={styles.toolCell}>
                  <FeatureCard
                    icon="person-outline"
                    tone="neutral"
                    title={t('home.resumeProfileTitle')}
                    description={t('home.resumeProfileDesc')}
                    actionLabel={t('home.navProfile')}
                    onPress={() => openProfileDestination({ section: 'overview' })}
                  />
                </View>
              </View>
            </View>

            {/* SECTION 3: RECOMMENDED OPPORTUNITIES */}
            <View style={styles.sectionBlock}>
              <SectionHeader
                title={t(
                  'home.recommendedOppsTitle',
                )}
                actionLabel={t('home.exploreAllAction')}
                onActionPress={() =>
                  openExploreDestination({ savedOnly: false })
                }
              />

              {loadingRecommendations && homeOpportunityItems.length === 0 ? (
                <LoadingSkeleton rows={2} />
              ) : homeOpportunityError ? (
                <ErrorState
                  title={t('home.opportunitiesErrorTitle')}
                  message={homeOpportunityError}
                  retryLabel={t('home.refreshAction')}
                  onRetry={handleManualRefresh}
                />
              ) : homeOpportunityItems.length === 0 ? (
                <EmptyState
                  icon="compass-outline"
                  title={t('home.recEmptyTitle')}
                  description={t('home.recEmptyDesc')}
                  actionLabel={t('home.navProfile')}
                  onAction={() =>
                    openProfileDestination({ section: 'career', edit: true })
                  }
                />
              ) : (
                homeOpportunityItems.map((opp) => {
                  const isBookmarked = savedIdSet.has(opp.id);
                  const matchReason =
                    locale.language === 'ar'
                      ? opp.match_reason_ar || opp.match_reason_en
                      : opp.match_reason_en;
                  return (
                    <OpportunityCard
                      key={opp.id}
                      title={opp.title}
                      provider={
                        opp.organization ||
                        opp.employer ||
                        opp.provider ||
                        'UAE Partner'
                      }
                      category={
                        opp.category ||
                        opp.record_type ||
                        opp.remote_status ||
                        'Opportunity'
                      }
                      location={opp.location || opp.emirate || 'UAE'}
                      deadline={
                        opp.deadline || opp.application_deadline
                          ? t('home.deadlineLabel', {
                              date: opp.deadline || opp.application_deadline,
                            })
                          : null
                      }
                      verifiedCompensation={opp.verified_compensation ?? null}
                      summary={opp.summary || opp.description}
                      matchReason={matchReason}
                      verified={Boolean(
                        opp.verified ||
                          opp.source_verified ||
                          opp.verification_status === 'verified' ||
                          opp.official_url ||
                          opp.application_url ||
                          opp.url,
                      )}
                      verifiedLabel={t('home.verifiedLabel')}
                      isSaved={isBookmarked}
                      bookmarkBusy={pendingBookmarkIds.includes(opp.id)}
                      bookmarkAccessibilityLabel={
                        isBookmarked
                          ? t('home.bookmarkRemoveLabel')
                          : t('home.bookmarkSaveLabel')
                      }
                      onBookmarkPress={() => handleToggleBookmark(opp)}
                      viewDetailsLabel={t('home.viewDetailsAction')}
                      onPress={() => setSelectedOpportunity(opp)}
                    />
                  );
                })
              )}
            </View>

            {/* SECTION 4: YOUR NEXT CAREER STEPS */}
            {nextCareerSteps.length > 0 ? (
              <View style={styles.sectionBlock}>
                <SectionHeader title={t('home.yourNextStepsTitle')} />
                <View style={styles.stepsListCard}>
                  {nextCareerSteps.map((step, index) => (
                    <TouchTarget
                      key={step.id}
                      accessibilityRole="button"
                      accessibilityLabel={step.title}
                      onPress={step.onPress}
                      style={[
                        styles.stepRow,
                        { flexDirection: rowDir },
                        index > 0 ? styles.stepRowDivider : null,
                      ]}>
                      <View style={styles.stepIconWrap}>
                        <Ionicons
                          name={step.icon}
                          size={18}
                          color={masariColors.primary}
                        />
                      </View>
                      <View style={styles.flexOne}>
                        <AppText
                          variant="bodySmall"
                          weight="600"
                          numberOfLines={1}
                          style={[
                            styles.stepTitle,
                            { textAlign: locale.textAlignStart },
                          ]}>
                          {step.title}
                        </AppText>
                        <AppText
                          variant="caption"
                          numberOfLines={1}
                          style={[
                            styles.stepSub,
                            { textAlign: locale.textAlignStart },
                          ]}>
                          {step.subtitle}
                        </AppText>
                      </View>
                      <View style={styles.stepActionBadge}>
                        <AppText
                          variant="caption"
                          weight="700"
                          style={styles.stepActionText}>
                          {step.actionLabel}
                        </AppText>
                      </View>
                    </TouchTarget>
                  ))}
                </View>
              </View>
            ) : null}

            {/* SECTION 5: LEARNING AND SKILL RECOMMENDATIONS ("Grow Your Skills") */}
            <View style={styles.sectionBlock}>
              <SectionHeader
                title={t('home.growSkillsTitle')}
                actionLabel={t('home.exploreLearningAction')}
                onActionPress={() => switchTab('learning')}
              />

              {loadingLearning &&
              liveLearningPaths.length === 0 &&
              recommendedCourses.length === 0 ? (
                <LoadingSkeleton rows={2} />
              ) : learnError &&
                liveLearningPaths.length === 0 &&
                recommendedCourses.length === 0 ? (
                <ErrorState
                  title={t('home.learningErrorTitle')}
                  message={learnError}
                  retryLabel={t('home.refreshAction')}
                  onRetry={handleManualRefresh}
                />
              ) : liveLearningPaths.length === 0 &&
                recommendedCourses.length === 0 ? (
                <EmptyState
                  icon="school-outline"
                  title={t('home.learningEmptyTitle')}
                  description={t('home.learningEmptyDesc')}
                  actionLabel={t('home.exploreLearningAction')}
                  onAction={() => switchTab('learning')}
                />
              ) : (
                <>
                  {liveLearningPaths.slice(0, 1).map((lp, idx) => (
                    <CourseCard
                      key={lp.path_id || lp.id || `home-lp-${idx}`}
                      title={
                        lp.title ||
                        lp.career_title ||
                        lp.career_id ||
                        'Learning Track'
                      }
                      category={lp.category || t('home.learningTitle')}
                      level={lp.level}
                      description={lp.description}
                      statusLabel={lp.status || t('home.liveTrackActive')}
                      progressPercent={lp.completion_percentage}
                      actionLabel={t('home.viewDetailsAction')}
                      onPress={() => setSelectedLearningTrack(lp)}
                    />
                  ))}
                  {recommendedCourses
                    .slice(0, liveLearningPaths.length > 0 ? 1 : 2)
                    .map((course) => (
                      <CourseCard
                        key={`home-course-${course.id}`}
                        title={course.title}
                        category={course.category}
                        provider={course.provider}
                        description={course.description}
                        reason={
                          locale.language === 'ar'
                            ? course.reason_ar
                            : course.reason_en
                        }
                        statusLabel={t('home.verifiedLabel')}
                        actionLabel={t('home.openCourseAction')}
                        onPress={() => setSelectedVerifiedCourse(course)}
                      />
                    ))}
                </>
              )}
            </View>

            {/* SECTION 6: SAVED OPPORTUNITIES */}
            <View style={styles.sectionBlock}>
              <SectionHeader
                title={t('home.savedOppsTitle')}
                actionLabel={
                  savedOpportunities.length > 0
                    ? t('home.viewSavedAction')
                    : undefined
                }
                onActionPress={
                  savedOpportunities.length > 0
                    ? () => openExploreDestination({ savedOnly: true })
                    : undefined
                }
              />

              {loadingSaved && savedOpportunities.length === 0 ? (
                <LoadingSkeleton rows={1} />
              ) : savedError && savedOpportunities.length === 0 ? (
                <ErrorState
                  title={t('home.savedOppsTitle')}
                  message={savedError}
                  retryLabel={t('home.refreshAction')}
                  onRetry={handleManualRefresh}
                />
              ) : savedOpportunities.length === 0 ? (
                <EmptyState
                  icon="bookmark-outline"
                  title={t('home.savedEmptyTitle')}
                  description={t('home.savedEmptyDesc')}
                  actionLabel={t('home.exploreAllAction')}
                  onAction={() => openExploreDestination({ savedOnly: false })}
                />
              ) : (
                savedOpportunities.slice(0, 2).map((rec) => {
                  const opp = rec.opportunity;
                  return (
                    <OpportunityCard
                      key={`saved-${rec.opportunity_id}`}
                      title={opp.title}
                      provider={
                        opp.organization ||
                        opp.employer ||
                        opp.provider ||
                        'UAE Partner'
                      }
                      category={
                        opp.category || opp.record_type || 'Opportunity'
                      }
                      location={opp.location || opp.emirate || 'UAE'}
                      deadline={
                        opp.deadline || opp.application_deadline
                          ? t('home.deadlineLabel', {
                              date: opp.deadline || opp.application_deadline,
                            })
                          : null
                      }
                      summary={opp.summary || opp.description}
                      verified
                      verifiedLabel={t('home.verifiedLabel')}
                      isSaved
                      bookmarkBusy={pendingBookmarkIds.includes(opp.id)}
                      bookmarkAccessibilityLabel={t('home.bookmarkRemoveLabel')}
                      onBookmarkPress={() => handleToggleBookmark(opp)}
                      viewDetailsLabel={t('home.viewDetailsAction')}
                      onPress={() => setSelectedOpportunity(opp)}
                    />
                  );
                })
              )}
            </View>

            {/* SECTION 7: RECENT CAREER ACTIVITY (rendered strictly when real backend records exist) */}
            {recentActivityItems.length > 0 ? (
              <View style={styles.sectionBlock}>
                <SectionHeader title={t('home.recentActivityTitle')} />
                <View style={styles.stepsListCard}>
                  {recentActivityItems.map((act, idx) => (
                    <TouchTarget
                      key={act.id}
                      accessibilityRole="button"
                      accessibilityLabel={act.title}
                      onPress={act.onPress}
                      style={[
                        styles.stepRow,
                        { flexDirection: rowDir },
                        idx > 0 ? styles.stepRowDivider : null,
                      ]}>
                      <View style={styles.activityIconWrap}>
                        <Ionicons
                          name={act.icon}
                          size={16}
                          color={masariColors.primary}
                        />
                      </View>
                      <View style={styles.flexOne}>
                        <AppText
                          variant="bodySmall"
                          weight="600"
                          numberOfLines={1}
                          style={[
                            styles.stepTitle,
                            { textAlign: locale.textAlignStart },
                          ]}>
                          {act.title}
                        </AppText>
                        <AppText
                          variant="caption"
                          numberOfLines={1}
                          style={[
                            styles.stepSub,
                            { textAlign: locale.textAlignStart },
                          ]}>
                          {act.subtitle}
                        </AppText>
                      </View>
                      <View style={styles.activityStatusBadge}>
                        <AppText
                          variant="caption"
                          weight="600"
                          style={styles.activityStatusText}>
                          {act.statusLabel}
                        </AppText>
                      </View>
                    </TouchTarget>
                  ))}
                </View>
              </View>
            ) : null}
          </ScrollView>
        </WorkspaceTab>

        {/* 2. EXPLORE TAB — full-bounds persistent layer with discovery & saved filter */}
        <WorkspaceTab tab="explore">
          <FlatList
            style={styles.flexOne}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            data={filteredOpportunities}
            keyExtractor={(item) => item.id}
            initialNumToRender={4}
            maxToRenderPerBatch={4}
            windowSize={5}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={handleManualRefresh}
                tintColor={masariColors.primary} colors={[masariColors.primary]} />
            }
            ListHeaderComponent={
              <View style={styles.surfaceCard}>
                <SearchBar
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  placeholder={t('home.searchPlaceholder')}
                  clearLabel={t('home.closeModal')}
                />

                <View style={[styles.pageHeroRow, { flexDirection: rowDir }]}>
                  <View style={styles.sageHeroIcon}>
                    <Ionicons
                      name="compass"
                      size={20}
                      color={masariColors.primary}
                    />
                  </View>
                  <View style={styles.flexOne}>
                    <View
                      style={[styles.pageHeroTitleRow, { flexDirection: rowDir }]}>
                      <AppText
                        variant="subtitle"
                        weight="700"
                        style={[
                          styles.stepTitle,
                          { textAlign: locale.textAlignStart },
                        ]}>
                        {t('home.opportunitiesTitle')}
                      </AppText>
                      <View style={styles.countBadge}>
                        <AppText
                          variant="caption"
                          weight="700"
                          style={styles.countBadgeText}>
                          {String(filteredOpportunities.length)}
                        </AppText>
                      </View>
                    </View>
                    <AppText
                      variant="caption"
                      style={[
                        styles.stepSub,
                        { textAlign: locale.textAlignStart },
                      ]}>
                      {t('home.exploreSubtitle')}
                    </AppText>
                  </View>
                </View>

                <View style={[styles.researchPanel, masariShadows.card]}>
                  <View style={[styles.commandHeader, { flexDirection: rowDir }]}>
                    <View style={styles.researchIconWrap}>
                      <Ionicons name="sparkles" size={18} color={masariColors.violet} />
                    </View>
                    <View style={styles.flexOne}>
                      <AppText variant="body" weight="700" accessibilityRole="header" style={{ textAlign: locale.textAlignStart }}>
                        {t('home.researchTitle')}
                      </AppText>
                    </View>
                    {researchAvailable ? (
                      <StatusBadge tone="violet" label={String(research.items.length)} />
                    ) : null}
                  </View>
                  <AppText variant="bodySmall" muted style={{ textAlign: locale.textAlignStart }}>
                    {t('home.researchDescription')}
                  </AppText>
                  <PrimaryButton compact icon="compass-outline" label={t('home.researchAction')}
                    loading={research.status === 'loading' && ownerUid === userUid}
                    disabled={!userUid || ownerUid !== userUid || refreshing}
                    onPress={() => {
                      if (!userUid) return;
                      handleSelectExploreFilter('specialist');
                      setSearchQuery('');
                      void useStudentWorkspaceStore.getState().runResearch(userUid);
                    }} />
                  {ownerUid === userUid && research.status !== 'idle' && (
                    <AppText variant="caption" accessibilityLiveRegion="polite" style={{ textAlign: locale.textAlignStart }}>
                      {t(`home.researchStatus.${research.status}`, { count: research.items.length })}
                    </AppText>
                  )}
                  {researchAvailable && Boolean(research.specialistCount) && (
                    <AppText variant="caption" muted style={{ textAlign: locale.textAlignStart }}>
                      {t('home.researchTeam', { count: research.specialistCount })}
                    </AppText>
                  )}
                </View>
                <ScrollView
                  horizontal
                  style={styles.filterScroll}
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={[
                    styles.filterRow,
                    { flexDirection: rowDir },
                  ]}>
                  {(
                    [
                      { key: 'all', label: t('home.filterAll') },
                      ...(researchAvailable ? [{ key: 'specialist' as const, label: t('home.specialistMatches', { count: research.items.length }) }] : []),
                      {
                        key: 'saved',
                        label: `${t('home.filterSaved')} (${savedOpportunities.length})`,
                      },
                      { key: 'competition', label: t('home.competitionFilter') },
                      { key: 'internship', label: t('home.filterInternship') },
                      { key: 'scholarship', label: t('home.filterScholarship') },
                      { key: 'graduate', label: t('home.filterGraduate') },
                      { key: 'job', label: t('home.filterJob') },
                    ] as const
                  ).map((chip) => (
                    <FilterChip
                      key={chip.key}
                      label={chip.label}
                      selected={categoryFilter === chip.key}
                      onPress={() => {
                        if (chip.key === 'specialist') setSearchQuery('');
                        handleSelectExploreFilter(chip.key);
                      }}
                    />
                  ))}
                </ScrollView>
              </View>
            }
            ListEmptyComponent={(categoryFilter === 'saved' ? loadingSaved && savedOpportunities.length === 0 : loadingRecommendations && recommendedOpportunities.length === 0) ? (
                <LoadingSkeleton rows={3} />
              ) : (categoryFilter === 'saved' ? savedError && savedOpportunities.length === 0 : recError && recommendedOpportunities.length === 0) ? (
                <ErrorState
                  title={t('home.opportunitiesErrorTitle')}
                  message={(categoryFilter === 'saved' ? savedError : recError) ?? t('errors.unexpected')}
                  retryLabel={t('home.refreshAction')}
                  onRetry={handleManualRefresh}
                />
              ) : (
                <EmptyState
                  icon={
                    categoryFilter === 'saved'
                      ? 'bookmark-outline'
                      : 'search-outline'
                  }
                  title={
                    categoryFilter === 'saved'
                      ? t('home.savedEmptyTitle')
                      : t('home.opportunitiesEmptyTitle')
                  }
                  description={
                    categoryFilter === 'saved'
                      ? t('home.savedEmptyDesc')
                      : t('home.opportunitiesEmptyDesc')
                  }
                  actionLabel={
                    categoryFilter === 'saved'
                      ? t('home.filterAll')
                      : t('home.refreshAction')
                  }
                  onAction={() => {
                    setSearchQuery('');
                    handleSelectExploreFilter('all');
                  }}
                />
              )}
            renderItem={({ item: opp }) => {
              const isBookmarked = savedIdSet.has(opp.id);
              return (
                <OpportunityCard
                  title={opp.title}
                  provider={
                    opp.organization ||
                    opp.employer ||
                    opp.provider ||
                    'UAE Partner'
                  }
                  category={
                    opp.category ||
                    opp.record_type ||
                    opp.remote_status ||
                    'Opportunity'
                  }
                  location={opp.location || opp.emirate || 'UAE'}
                  deadline={
                    opp.deadline || opp.application_deadline
                      ? t('home.deadlineLabel', {
                          date: opp.deadline || opp.application_deadline,
                        })
                      : null
                  }
                  matchReason={locale.language === 'ar' ? opp.match_reason_ar : opp.match_reason_en}
                  verifiedCompensation={opp.verified_compensation ?? null}
                  summary={opp.summary || opp.description}
                  verified={Boolean(opp.verified || opp.source_verified || opp.verification_status === 'verified' || opp.official_url || opp.application_url || opp.url)}
                  verifiedLabel={t(categoryFilter === 'specialist' && !applicationLinkFor(opp) ? 'home.officialInfoLabel' : 'home.verifiedLabel')}
                  isSaved={isBookmarked}
                  bookmarkBusy={pendingBookmarkIds.includes(opp.id)}
                  bookmarkAccessibilityLabel={t(isBookmarked ? 'home.bookmarkRemoveLabel' : 'home.bookmarkSaveLabel')}
                  onBookmarkPress={() => handleToggleBookmark(opp)}
                  viewDetailsLabel={t('home.viewDetailsAction')}
                  onPress={() => categoryFilter === 'specialist' ? setResearchSelection(opp) : setSelectedOpportunity(opp)}
                />
              );
            }}
          />
        </WorkspaceTab>

        <WorkspaceTab tab="learning">
          <LearningTabExperience />
        </WorkspaceTab>

        {/* 4. PROFILE TAB — full-bounds persistent layer (only place showing Profile Strength) */}
        <WorkspaceTab tab="profile">
          <StudentProfilePane embeddedInWorkspace />
        </WorkspaceTab>
      </View>

      <WorkspaceNavigation onSelect={handleBottomNavSelect} />

      {/* Notifications Modal */}
      <Modal
        visible={notifModalOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setNotifModalOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={[styles.modalHeader, { flexDirection: rowDir }]}>
              <AppText variant="subtitle" weight="700" style={styles.modalTitle}>
                {t('home.notificationsTitle')}
              </AppText>
              <IconButton
                icon="close"
                accessibilityLabel={t('home.closeModal')}
                onPress={() => setNotifModalOpen(false)}
              />
            </View>
            <ScrollView contentContainerStyle={styles.modalList}>
              {notifications.length === 0 ? (
                <EmptyState
                  icon="notifications-off-outline"
                  title={t('home.notificationsTitle')}
                  description={t('home.notificationsEmpty')}
                />
              ) : (
                notifications.map((n, idx) => (
                  <View
                    key={n.notification_id || n.id || `notif-${idx}`}
                    style={styles.notifCard}>
                    <AppText
                      variant="bodySmall"
                      weight="700"
                      style={[
                        styles.stepTitle,
                        { textAlign: locale.textAlignStart },
                      ]}>
                      {n.display_title || n.title || 'Masari'}
                    </AppText>
                    <AppText
                      variant="caption"
                      style={[
                        styles.stepSub,
                        { textAlign: locale.textAlignStart },
                      ]}>
                      {n.display_body || n.body || ''}
                    </AppText>
                  </View>
                ))
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Opportunity Detail Sheet (with Bookmark + Real Application Destination) */}
      <Modal
        visible={selectedOpportunity !== null}
        animationType="fade"
        transparent
        onRequestClose={closeOpportunity}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={[styles.modalHeader, { flexDirection: rowDir }]}>
              <AppText
                variant="subtitle"
                weight="700"
                style={[styles.modalTitle, styles.flexOne]}>
                {selectedOpportunity?.title ?? ''}
              </AppText>
              <IconButton
                icon="close"
                accessibilityLabel={t('home.closeModal')}
                onPress={closeOpportunity}
              />
            </View>

            {selectedOpportunity ? (
              <ScrollView contentContainerStyle={styles.modalList}>
                <AppText
                  variant="bodySmall"
                  weight="600"
                  style={[
                    styles.detailProvider,
                    { textAlign: locale.textAlignStart },
                  ]}>
                  {selectedOpportunity.organization ||
                    selectedOpportunity.employer ||
                    selectedOpportunity.provider ||
                    'UAE Partner'}{' '}
                  •{' '}
                  {selectedOpportunity.location ||
                    selectedOpportunity.emirate ||
                    'UAE'}
                </AppText>

                {selectedOpportunity.deadline ||
                selectedOpportunity.application_deadline ? (
                  <AppText
                    variant="caption"
                    weight="600"
                    style={[
                      styles.stepSub,
                      { textAlign: locale.textAlignStart },
                    ]}>
                    {t('home.deadlineLabel', {
                      date:
                        selectedOpportunity.deadline ||
                        selectedOpportunity.application_deadline,
                    })}
                  </AppText>
                ) : null}

                <AppText variant="bodySmall" muted style={{ textAlign: locale.textAlignStart }}>
                  {t(applicationLink ? 'home.applicationNotice' : 'home.officialInfoNotice')}
                </AppText>

                {selectedOpportunity.match_reason_en ||
                selectedOpportunity.match_reason_ar ? (
                  <View style={styles.detailMatchBox}>
                    <AppText
                      variant="caption"
                      weight="600"
                      style={[
                        styles.detailMatchText,
                        { textAlign: locale.textAlignStart },
                      ]}>
                      {locale.language === 'ar'
                        ? selectedOpportunity.match_reason_ar ||
                          selectedOpportunity.match_reason_en
                        : selectedOpportunity.match_reason_en}
                    </AppText>
                  </View>
                ) : null}

                {selectedOpportunity.summary ||
                selectedOpportunity.description ? (
                  <AppText
                    variant="bodySmall"
                    style={[
                      styles.detailBody,
                      { textAlign: locale.textAlignStart },
                    ]}>
                    {selectedOpportunity.summary ||
                      selectedOpportunity.description}
                  </AppText>
                ) : null}

                <View style={styles.eligibilityBox}>
                    <AppText
                      variant="caption"
                      weight="700"
                      style={[
                        styles.stepTitle,
                        { textAlign: locale.textAlignStart },
                      ]}>
                      {t('home.eligibilityLabel')}
                    </AppText>
                    <AppText
                      variant="caption"
                      style={[
                        styles.stepSub,
                        { textAlign: locale.textAlignStart },
                      ]}>
                      {selectedOpportunity.eligibility || t(selectedOpportunity.eligibility_status === 'ELIGIBLE_BASED_ON_AVAILABLE_EVIDENCE' ? 'home.eligibilityEvidence' : 'home.eligibilityUnknown')}
                    </AppText>
                </View>

                <View style={[styles.detailActionRow, { flexDirection: rowDir }]}>
                  <SecondaryButton
                    label={
                      selectedOppSaved
                        ? t('home.savedBadge')
                        : t('home.bookmarkSaveLabel')
                    }
                    icon={selectedOppSaved ? 'bookmark' : 'bookmark-outline'}
                    compact
                    onPress={() => handleToggleBookmark(selectedOpportunity)}
                    style={styles.flexOne}
                  />
                  {selectedOppTargetUrl ? (
                    <PrimaryButton
                      label={t(applicationLink ? 'home.applyOfficialAction' : 'home.viewOfficialSource')}
                      icon="open-outline"
                      compact
                      onPress={() => {
                        void Linking.openURL(selectedOppTargetUrl);
                      }}
                      style={styles.flexOne}
                    />
                  ) : null}
                </View>
                <SecondaryButton label={t('home.dismissRecommendation')} loading={dismissing} icon="eye-off-outline" onPress={async () => {
                  setDismissing(true);
                  try {
                    await useStudentWorkspaceStore.getState().dismissRecommendation(selectedOpportunity.id);
                    closeOpportunity();
                  } catch (error) {
                    Alert.alert(t('home.opportunitiesErrorTitle'), error instanceof Error ? error.message : t('errors.unexpected'));
                  } finally { setDismissing(false); }
                }} />
              </ScrollView>
            ) : null}
          </View>
        </View>
      </Modal>

      {/* Learning Track Detail Sheet */}
      <Modal
        visible={selectedLearningTrack !== null}
        animationType="fade"
        transparent
        onRequestClose={() => setSelectedLearningTrack(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={[styles.modalHeader, { flexDirection: rowDir }]}>
              <AppText
                variant="subtitle"
                weight="700"
                style={[styles.modalTitle, styles.flexOne]}>
                {selectedLearningTrack?.title ||
                  selectedLearningTrack?.career_title ||
                  t('home.courseDetailsTitle')}
              </AppText>
              <IconButton
                icon="close"
                accessibilityLabel={t('home.closeModal')}
                onPress={() => setSelectedLearningTrack(null)}
              />
            </View>
            {selectedLearningTrack ? (
              <View style={styles.modalList}>
                <AppText
                  variant="bodySmall"
                  style={[styles.detailBody, { textAlign: locale.textAlignStart }]}>
                  {selectedLearningTrack.description ||
                    t('home.learningLiveSubtitle')}
                </AppText>
                <AppText
                  variant="caption"
                  weight="600"
                  style={[styles.stepSub, { textAlign: locale.textAlignStart }]}>
                  {t('home.courseStatusLabel')}:{' '}
                  {selectedLearningTrack.status || t('home.liveTrackActive')}
                </AppText>
                {typeof selectedLearningTrack.completion_percentage ===
                'number' ? (
                  <AppText
                    variant="caption"
                    weight="600"
                    style={[styles.stepSub, { textAlign: locale.textAlignStart }]}>
                    {t('home.courseProgressLabel')}:{' '}
                    {Math.round(selectedLearningTrack.completion_percentage)}%
                  </AppText>
                ) : null}
              </View>
            ) : null}
          </View>
        </View>
      </Modal>

      {/* Verified Learning Course Detail Sheet */}
      <Modal
        visible={selectedVerifiedCourse !== null}
        animationType="fade"
        transparent
        onRequestClose={() => setSelectedVerifiedCourse(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={[styles.modalHeader, { flexDirection: rowDir }]}>
              <AppText
                variant="subtitle"
                weight="700"
                style={[styles.modalTitle, styles.flexOne]}>
                {selectedVerifiedCourse?.title ?? ''}
              </AppText>
              <IconButton
                icon="close"
                accessibilityLabel={t('home.closeModal')}
                onPress={() => setSelectedVerifiedCourse(null)}
              />
            </View>
            {selectedVerifiedCourse ? (
              <ScrollView contentContainerStyle={styles.modalList}>
                <AppText
                  variant="bodySmall"
                  weight="600"
                  style={[
                    styles.detailProvider,
                    { textAlign: locale.textAlignStart },
                  ]}>
                  {selectedVerifiedCourse.provider} •{' '}
                  {selectedVerifiedCourse.category}
                </AppText>

                <AppText
                  variant="bodySmall"
                  style={[
                    styles.detailBody,
                    { textAlign: locale.textAlignStart },
                  ]}>
                  {selectedVerifiedCourse.description}
                </AppText>

                <View style={styles.eligibilityBox}>
                  <AppText
                    variant="caption"
                    weight="600"
                    style={[
                      styles.stepTitle,
                      { textAlign: locale.textAlignStart },
                    ]}>
                    {locale.language === 'ar'
                      ? selectedVerifiedCourse.reason_ar
                      : selectedVerifiedCourse.reason_en}
                  </AppText>
                </View>

                {selectedVerifiedCourse.url ? (
                  <PrimaryButton
                    label={t('home.openOfficialSource')}
                    icon="open-outline"
                    onPress={() => {
                      void Linking.openURL(selectedVerifiedCourse.url);
                    }}
                  />
                ) : null}
              </ScrollView>
            ) : null}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: masariColors.background,
  },
  flexOne: {
    flex: 1,
  },
  workspaceStage: {
    flex: 1,
    position: 'relative',
  },
  scrollContent: {
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
    paddingHorizontal: masariLayout.screenPaddingX,
    paddingVertical: 20,
    gap: masariLayout.sectionGap,
  },
  mustaqbaliHero: {
    backgroundColor: '#0E4844',
    borderRadius: masariRadii.xl,
    padding: 20,
    gap: 10,
  },
  heroPill: {
    borderRadius: masariRadii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  heroPillText: {
    color: '#E7C882',
    fontSize: 11,
  },
  heroStrengthPill: {
    borderRadius: masariRadii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  heroStrengthText: {
    color: masariColors.white,
    fontSize: 11,
  },
  heroBannerTitle: {
    color: masariColors.white,
  },
  heroBannerSub: {
    color: 'rgba(255, 255, 255, 0.85)',
  },
  heroCtaRow: {
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 4,
  },
  heroGoldBtn: {
    borderRadius: masariRadii.md,
    backgroundColor: '#D4AF67',
    paddingHorizontal: 14,
    paddingVertical: 10,
    alignItems: 'center',
    gap: 6,
  },
  heroGhostBtn: {
    borderRadius: masariRadii.md,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.28)',
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    paddingHorizontal: 14,
    paddingVertical: 10,
    alignItems: 'center',
    gap: 6,
  },
  commandCard: {
    backgroundColor: masariColors.surface,
    borderRadius: masariRadii.lg,
    borderWidth: 1,
    borderColor: masariColors.border,
    padding: 16,
    gap: 14,
  },
  commandHeader: {
    alignItems: 'center',
    gap: 10,
  },
  commandIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: masariColors.softSage,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  commandEditBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: masariColors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsRow: {
    gap: 10,
  },
  toolsGrid: {
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
  },
  toolCell: {
    width: '48.5%',
  },
  researchIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: masariColors.softLavender,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  surfaceCard: {
    backgroundColor: masariColors.surface,
    borderRadius: masariRadii.lg,
    borderWidth: 1,
    borderColor: masariColors.border,
    padding: masariLayout.cardPadding,
    gap: 14,
  },
  learningHeroCard: {
    backgroundColor: masariColors.surface,
    borderRadius: masariRadii.lg,
    borderWidth: 1,
    borderColor: '#E5DCFA',
    padding: masariLayout.cardPadding,
    gap: 14,
  },
  pageHeroRow: {
    alignItems: 'flex-start',
    gap: 12,
  },
  pageHeroTitleRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sageHeroIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: masariColors.softSage,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  lavenderHeroIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: masariColors.softLavender,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  countBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: masariRadii.pill,
    backgroundColor: masariColors.softSage,
  },
  countBadgeText: {
    color: masariColors.primary,
  },
  lavenderCountBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: masariRadii.pill,
    backgroundColor: masariColors.softLavender,
  },
  lavenderCountText: {
    color: masariColors.violet,
  },
  filterScroll: {
    flexGrow: 0,
  },
  bookmarkErrorBar: {
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: masariRadii.md,
    backgroundColor: masariColors.errorBg,
  },
  bookmarkErrorText: {
    flex: 1,
    color: masariColors.error,
  },
  sectionBlock: {
    gap: 10,
  },
  filterRow: {
    gap: 8,
    paddingVertical: 2,
  },
  stepsListCard: {
    backgroundColor: masariColors.surface,
    borderRadius: masariRadii.lg,
    borderWidth: 1,
    borderColor: masariColors.border,
    overflow: 'hidden',
  },
  stepRow: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    alignItems: 'center',
    gap: 11,
  },
  stepRowDivider: {
    borderTopWidth: 1,
    borderTopColor: masariColors.border,
  },
  stepIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: masariColors.softSage,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  activityIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: masariColors.softSage,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  stepTitle: {
    color: masariColors.textPrimary,
  },
  stepSub: {
    color: masariColors.textSecondary,
    marginTop: 2,
    lineHeight: 17,
  },
  stepActionBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: masariRadii.pill,
    backgroundColor: masariColors.softSage,
    flexShrink: 0,
  },
  stepActionText: {
    color: masariColors.primary,
    fontSize: 11.5,
  },
  activityStatusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: masariRadii.pill,
    backgroundColor: masariColors.softLavender,
    flexShrink: 0,
  },
  activityStatusText: {
    color: masariColors.violet,
    fontSize: 11,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(24, 37, 29, 0.48)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    maxHeight: '84%',
    backgroundColor: masariColors.surface,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 20,
    gap: 14,
  },
  modalHeader: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  modalTitle: {
    color: masariColors.textPrimary,
    fontSize: 17,
  },
  modalList: {
    gap: 12,
    paddingBottom: 16,
  },
  notifCard: {
    padding: 14,
    borderRadius: masariRadii.md,
    backgroundColor: masariColors.background,
    borderWidth: 1,
    borderColor: masariColors.border,
    gap: 4,
  },
  detailProvider: {
    color: masariColors.primarySecondary,
  },
  detailBody: {
    color: masariColors.textSecondary,
    lineHeight: 21,
  },
  researchPanel: {
    backgroundColor: masariColors.softLavender,
    borderRadius: masariRadii.md,
    gap: 10,
    padding: masariLayout.cardPadding,
  },
  detailMatchBox: {
    padding: 11,
    borderRadius: masariRadii.md,
    backgroundColor: masariColors.softLavender,
  },
  detailMatchText: {
    color: masariColors.violet,
    lineHeight: 18,
  },
  eligibilityBox: {
    padding: 12,
    borderRadius: masariRadii.md,
    backgroundColor: masariColors.softSage,
    gap: 4,
  },
  detailActionRow: {
    gap: 10,
    paddingTop: 4,
  },
});
