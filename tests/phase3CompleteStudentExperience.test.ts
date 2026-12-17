import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

import { resolveRouteRedirect } from '../features/auth/navigationGuard.ts';
import {
  computeAppLocaleMetadata,
  computeRtlSyncPlan,
  resolveDirectionalTextAlign,
  resolveRowDirection,
} from '../lib/rtlCore.ts';
import { MasariAuthController } from '../services/authController.ts';
import {
  GeminiLiveCallController,
  type LiveAgentUiActionEvent,
  type MinimalWebSocketLike,
} from '../services/geminiLiveCallClient.ts';
import { classifyPhotoWorkflowError } from '../services/photoErrorClassifier.ts';
import { masariColors } from '../styles/tokens.ts';
import type { BackendGoogleSessionResponse } from '../types/auth.ts';
import type { MasariStudentProfile } from '../types/onboarding.ts';

const FRONTEND_ROOT = path.resolve(import.meta.dirname, '..');

function collectTranslationKeys(
  obj: Record<string, unknown>,
  prefix = '',
): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const next = prefix ? `${prefix}.${k}` : k;
    if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...collectTranslationKeys(v as Record<string, unknown>, next));
    } else {
      keys.push(next);
    }
  }
  return keys.sort();
}

describe('Masari Phase 3 Complete Student Experience — Language, RTL/LTR, Routing, Photo Consent & Profile Tests', () => {
  it('routes first-launch users to startup language selection before login and skips it once language is saved', () => {
    // First launch: no saved language preference yet -> must route to /(auth)/language
    assert.equal(
      resolveRouteRedirect({
        authStatus: 'unauthenticated',
        zone: 'root_index',
        hasExplicitLanguageChoice: false,
      }),
      '/(auth)/language',
    );
    assert.equal(
      resolveRouteRedirect({
        authStatus: 'unauthenticated',
        zone: 'auth_group',
        hasExplicitLanguageChoice: false,
      }),
      '/(auth)/language',
    );
    assert.equal(
      resolveRouteRedirect({
        authStatus: 'unauthenticated',
        zone: 'language_screen',
        hasExplicitLanguageChoice: false,
      }),
      null,
    );

    // After pressing Continue on language screen -> opens /(auth)/login and never re-prompts language screen
    assert.equal(
      resolveRouteRedirect({
        authStatus: 'unauthenticated',
        zone: 'language_screen',
        hasExplicitLanguageChoice: true,
      }),
      '/(auth)/login',
    );
    assert.equal(
      resolveRouteRedirect({
        authStatus: 'unauthenticated',
        zone: 'auth_group',
        hasExplicitLanguageChoice: true,
      }),
      null,
    );
  });

  it('enforces 5-stage authenticated routing across voice onboarding, post-onboarding photo setup, and returning completed homepage', () => {
    // Stage 3: Incomplete profile -> automatic voice onboarding (blocks photo & homepage)
    assert.equal(
      resolveRouteRedirect({
        authStatus: 'authenticated',
        zone: 'root_index',
        hasExplicitLanguageChoice: true,
        onboardingCompleted: false,
        photoStepCompleted: false,
      }),
      '/(onboarding)/setup',
    );
    assert.equal(
      resolveRouteRedirect({
        authStatus: 'authenticated',
        zone: 'photo_screen',
        hasExplicitLanguageChoice: true,
        onboardingCompleted: false,
        photoStepCompleted: false,
      }),
      '/(onboarding)/setup',
    );
    assert.equal(
      resolveRouteRedirect({
        authStatus: 'authenticated',
        zone: 'app_group',
        hasExplicitLanguageChoice: true,
        onboardingCompleted: false,
        photoStepCompleted: false,
      }),
      '/(onboarding)/setup',
    );

    // Stage 4: Mandatory profile completed, photo choice still pending -> /(onboarding)/photo (blocks homepage)
    assert.equal(
      resolveRouteRedirect({
        authStatus: 'authenticated',
        zone: 'onboarding_group',
        hasExplicitLanguageChoice: true,
        onboardingCompleted: true,
        photoStepCompleted: false,
      }),
      '/(onboarding)/photo',
    );
    assert.equal(
      resolveRouteRedirect({
        authStatus: 'authenticated',
        zone: 'app_group',
        hasExplicitLanguageChoice: true,
        onboardingCompleted: true,
        photoStepCompleted: false,
      }),
      '/(onboarding)/photo',
    );
    assert.equal(
      resolveRouteRedirect({
        authStatus: 'authenticated',
        zone: 'photo_screen',
        hasExplicitLanguageChoice: true,
        onboardingCompleted: true,
        photoStepCompleted: false,
      }),
      null,
    );

    // Stage 5: Returning completed user (photo approved or skipped) -> opens /(app) directly
    assert.equal(
      resolveRouteRedirect({
        authStatus: 'authenticated',
        zone: 'root_index',
        hasExplicitLanguageChoice: true,
        onboardingCompleted: true,
        photoStepCompleted: true,
      }),
      '/(app)',
    );
    assert.equal(
      resolveRouteRedirect({
        authStatus: 'authenticated',
        zone: 'photo_screen',
        hasExplicitLanguageChoice: true,
        onboardingCompleted: true,
        photoStepCompleted: true,
      }),
      '/(app)',
    );
    assert.equal(
      resolveRouteRedirect({
        authStatus: 'authenticated',
        zone: 'app_group',
        hasExplicitLanguageChoice: true,
        onboardingCompleted: true,
        photoStepCompleted: true,
      }),
      null,
    );
  });

  it('computes authoritative RTL/LTR layout direction without double-reversal or stuck-in-RTL regression', () => {
    // 1. English with native LTR -> row, left, no reload
    const enNativeLtr = computeAppLocaleMetadata('en', false, true);
    assert.equal(enNativeLtr.isRTL, false);
    assert.equal(enNativeLtr.direction, 'ltr');
    assert.equal(enNativeLtr.rowDirection, 'row');
    assert.equal(enNativeLtr.textAlignStart, 'left');
    assert.equal(computeRtlSyncPlan('en', false).reloadRequiredForNativeFlip, false);

    // 2. Arabic with native RTL (post-reload steady state) -> MUST be 'row' (never 'row-reverse' double-flip!)
    const arNativeRtl = computeAppLocaleMetadata('ar', true, true);
    assert.equal(arNativeRtl.isRTL, true);
    assert.equal(arNativeRtl.direction, 'rtl');
    assert.equal(arNativeRtl.rowDirection, 'row');
    assert.equal(arNativeRtl.textAlignStart, 'left'); // Native swapLeftAndRightInRTL flips 'left' -> visual right
    assert.equal(computeRtlSyncPlan('ar', true).reloadRequiredForNativeFlip, false);

    // 3. Transitional Arabic before native reload (native still LTR) -> compensates & flags reloadRequired
    assert.equal(resolveRowDirection(true, false), 'row-reverse');
    assert.equal(resolveDirectionalTextAlign(true, false, true).start, 'right');
    assert.equal(computeRtlSyncPlan('ar', false).reloadRequiredForNativeFlip, true);

    // 4. Transitional English before native reload (native still RTL) -> compensates back to visual LTR & flags reloadRequired
    assert.equal(resolveRowDirection(false, true), 'row-reverse');
    assert.equal(resolveDirectionalTextAlign(false, true, true).start, 'right');
    assert.equal(computeRtlSyncPlan('en', true).reloadRequiredForNativeFlip, true);
  });

  it('verifies zero language selector controls remain on Login, Voice Onboarding, Manual Form, Homepage, or Profile', () => {
    const restrictedScreens = [
      'app/(auth)/login.tsx',
      'app/(onboarding)/setup.tsx',
      'app/(onboarding)/manual.tsx',
      'app/(onboarding)/photo.tsx',
      'app/(app)/index.tsx',
      'app/(app)/profile.tsx',
      'features/onboarding/components/GeminiLiveCallView.tsx',
      'features/onboarding/components/StudentProfileForm.tsx',
    ];

    for (const relPath of restrictedScreens) {
      const source = fs.readFileSync(path.join(FRONTEND_ROOT, relPath), 'utf-8');
      assert.equal(
        source.includes('setAppLanguage'),
        false,
        `Expected no setAppLanguage control in ${relPath}`,
      );
      assert.equal(
        source.includes('switchLanguage'),
        false,
        `Expected no switchLanguage control in ${relPath}`,
      );
    }

    // Only startup language screen exposes language choice UI
    const startupLangSource = fs.readFileSync(
      path.join(FRONTEND_ROOT, 'app/(auth)/language.tsx'),
      'utf-8',
    );
    assert.equal(startupLangSource.includes('setAppLanguage'), true);
    assert.equal(startupLangSource.includes('العربية'), true);
    assert.equal(startupLangSource.includes('English'), true);
  });

  it('tracks server photo_step_completed & profile_photo_status in MasariAuthController session lifecycle', async () => {
    const mockBackendResponse: BackendGoogleSessionResponse = {
      user_id: 'firebase-uid-p3',
      is_new_user: true,
      auth_mode: 'firebase',
      sign_in_provider: 'google.com',
      email_verified: true,
      sign_in_count: 1,
      has_student_profile: false,
      onboarding_status: 'not_started',
      onboarding_completed: false,
      missing_mandatory_fields: [
        'phone_number',
        'country_of_residence',
        'education_level',
        'career_interests',
      ],
      profile_photo_status: 'pending',
      photo_step_completed: false,
      has_approved_profile_photo: false,
      completion_percentage: 28,
      app_language: 'ar',
      content_language: 'ar',
      app_locale: {
        app_language: 'ar',
        locale: 'ar-AE',
        text_direction: 'rtl',
        is_rtl: true,
        label: 'العربية',
      },
      content_locale: {
        language: 'ar',
        text_direction: 'rtl',
        is_rtl: true,
      },
    };

    const controller = new MasariAuthController({
      authAdapter: {
        initialize: () => ({ status: 'ready' }),
        subscribeAuthState: (onUser) => {
          onUser(null);
          return () => undefined;
        },
        signInWithGoogleTokens: async () => ({
          uid: 'firebase-uid-p3',
          emailVerified: true,
          getIdToken: async () => 'valid-fb-id-token',
        }),
        signOut: async () => undefined,
        getCurrentUser: () => null,
      },
      backendAdapter: {
        isConfigured: () => true,
        bootstrapGoogleSession: async () => mockBackendResponse,
        revokeSession: async () => ({}),
      },
      tokenStorage: {
        getAuthToken: async () => null,
        setAuthToken: async () => undefined,
        clearAuthSession: async () => undefined,
      },
      getAppLanguage: () => 'ar',
      getHasExplicitLanguageChoice: () => true,
    });

    await controller.startInitialization();
    const signedIn = await controller.completeGoogleSignIn({
      idToken: 'native-google-id-token',
    });
    assert.equal(signedIn, true);
    assert.equal(controller.getSnapshot().session?.profilePhotoStatus, 'pending');
    assert.equal(controller.getSnapshot().session?.photoStepCompleted, false);

    // Mandatory onboarding finishes -> photo step still pending
    controller.syncOnboardingProgress({
      onboardingStatus: 'completed',
      onboardingCompleted: true,
      missingMandatoryFields: [],
      profilePhotoStatus: 'pending',
      photoStepCompleted: false,
    });
    assert.equal(controller.getSnapshot().session?.onboardingCompleted, true);
    assert.equal(controller.getSnapshot().session?.photoStepCompleted, false);

    // Photo approved -> photoStepCompleted transitions to true
    controller.syncOnboardingProgress({
      onboardingStatus: 'completed',
      onboardingCompleted: true,
      missingMandatoryFields: [],
      profilePhotoStatus: 'enhanced_approved',
      photoStepCompleted: true,
    });
    assert.equal(
      controller.getSnapshot().session?.profilePhotoStatus,
      'enhanced_approved',
    );
    assert.equal(controller.getSnapshot().session?.photoStepCompleted, true);
  });

  it('maintains 100% EN/AR translation key parity and enforces separate camera vs AI enhancement consent in Photo Flow', () => {
    const enJson = JSON.parse(
      fs.readFileSync(
        path.join(FRONTEND_ROOT, 'locales/en/common.json'),
        'utf-8',
      ),
    ) as Record<string, unknown>;
    const arJson = JSON.parse(
      fs.readFileSync(
        path.join(FRONTEND_ROOT, 'locales/ar/common.json'),
        'utf-8',
      ),
    ) as Record<string, unknown>;

    const enKeys = collectTranslationKeys(enJson);
    const arKeys = collectTranslationKeys(arJson);
    assert.deepEqual(enKeys, arKeys);

    const photoFlowSource = fs.readFileSync(
      path.join(
        FRONTEND_ROOT,
        'features/onboarding/components/ProfilePhotoCaptureFlow.tsx',
      ),
      'utf-8',
    );
    assert.equal(photoFlowSource.includes('MasariCustomCamera'), true);
    assert.equal(
      photoFlowSource.includes('requestCameraPermissionsAsync'),
      true,
    );
    assert.equal(photoFlowSource.includes('aiEnhancementConsent: true'), true);
    assert.equal(photoFlowSource.includes('approveOriginalPhoto'), true);
    assert.equal(photoFlowSource.includes('approveEnhancedPhoto'), true);
    assert.equal(photoFlowSource.includes('skipProfilePhoto'), true);
    assert.equal(photoFlowSource.includes('compareTab'), true);

    const customCamSource = fs.readFileSync(
      path.join(
        FRONTEND_ROOT,
        'features/onboarding/components/MasariCustomCamera.tsx',
      ),
      'utf-8',
    );
    assert.equal(customCamSource.includes('CameraView'), true);
    assert.equal(customCamSource.includes('mirror={false}'), true);
    assert.equal(customCamSource.includes('skipProcessing: false'), true);
    assert.equal(customCamSource.includes('exif: false'), true);
    assert.equal(customCamSource.includes('ImageManipulator.manipulate(photo.uri)'), true);

    const canonicalPhotoRoute = fs.readFileSync(
      path.join(FRONTEND_ROOT, 'app/(app)/photo.tsx'),
      'utf-8',
    );
    assert.equal(
      canonicalPhotoRoute.includes('ProfilePhotoCaptureFlow'),
      true,
    );

    const appLayoutSource = fs.readFileSync(
      path.join(FRONTEND_ROOT, 'app/(app)/_layout.tsx'),
      'utf-8',
    );
    assert.equal(
      appLayoutSource.includes('<Stack') &&
        appLayoutSource.includes('useStudentWorkspaceStore'),
      true,
      'App group layout must preserve Stack shell while workspace store keeps all 4 tabs live',
    );

    const profileRouteSource = fs.readFileSync(
      path.join(FRONTEND_ROOT, 'app/(app)/profile.tsx'),
      'utf-8',
    );
    assert.equal(
      profileRouteSource.includes('/(app)/photo'),
      true,
      'Profile must route all photo actions to canonical /(app)/photo screen',
    );
    assert.equal(
      profileRouteSource.includes('useFocusEffect'),
      false,
      'Profile must not reload automatically on tab/page switches',
    );
    assert.equal(
      profileRouteSource.includes('RefreshControl'),
      true,
      'Profile must reload strictly on explicit pull-to-refresh',
    );
    assert.equal(
      profileRouteSource.includes('photoControlsSlot'),
      false,
      'Profile Hero must not render inline Change/Remove photo buttons on the page',
    );
    assert.equal(
      profileRouteSource.includes('aiEnhancedBadge'),
      false,
      'Profile must not display an AI enhanced badge',
    );
    assert.equal(
      profileRouteSource.includes('enhanceCurrentAction'),
      false,
      'Profile must not show Enhance with AI button outside photo setup',
    );
    assert.equal(
      profileRouteSource.includes('addPhotoPill'),
      false,
      'Profile must not render a duplicate Add photo button below avatar',
    );
    assert.equal(
      profileRouteSource.includes('photoModalOpen') &&
        profileRouteSource.includes('changePhotoAction') &&
        profileRouteSource.includes('removePhotoAction'),
      true,
      'Tapping an existing profile photo must open the modal with Change photo and Remove photo options',
    );
    assert.equal(
      profileRouteSource.includes('<Redirect'),
      false,
      'Profile deep-link screen must never return <Redirect /> (causes blank white card in Stack)',
    );

    const apiClientSource = fs.readFileSync(
      path.join(FRONTEND_ROOT, 'services/apiClient.ts'),
      'utf-8',
    );
    assert.equal(apiClientSource.includes('uploadAsync'), true);
    assert.equal(apiClientSource.includes('FileSystemUploadType.MULTIPART'), true);

    // Verify centralized Masari Design System tokens & photo error classifier
    assert.notEqual(masariColors.primary, masariColors.surface);
    assert.equal(masariColors.violet, '#7656B5');
    assert.equal(masariColors.softLavender, '#F0EAFE');
    assert.equal(masariColors.blushPink, '#FCEBF2');
    assert.equal(
      classifyPhotoWorkflowError({ status: 401, code: 'unauthorized' }, 'upload')
        .code,
      'session_expired',
    );
    assert.equal(
      classifyPhotoWorkflowError(
        { status: 502, code: 'photo_enhancement_failed' },
        'enhance',
      ).code,
      'ai_unavailable',
    );
    assert.equal(
      classifyPhotoWorkflowError(new Error('Network request failed'), 'upload')
        .code,
      'network_error',
    );

    const profileSource = fs.readFileSync(
      path.join(FRONTEND_ROOT, 'app/(app)/profile.tsx'),
      'utf-8',
    );
    for (const sectionKey of [
      'profileView.secPersonal',
      'profileView.secEducation',
      'profileView.secCareerInterests',
      'profileView.secWorkExperience',
      'profileView.secInternshipExperience',
      'profileView.secSkills',
      'profileView.secProjects',
      'profileView.secCertifications',
      'profileView.secLanguages',
      'profileView.secAchievements',
      'profileView.secLinks',
      'profileView.secAboutMe',
    ]) {
      assert.equal(
        profileSource.includes(sectionKey),
        true,
        `Expected Profile screen to render organized section ${sectionKey}`,
      );
    }

    const homeSource = fs.readFileSync(
      path.join(FRONTEND_ROOT, 'features/home/AuthenticatedHomeExperience.tsx'),
      'utf-8',
    );
    assert.equal(
      homeSource.includes('?? 70'),
      false,
      'Homepage must not hardcode a 70% completion fallback',
    );
    assert.equal(
      homeSource.includes('useFocusEffect'),
      false,
      'Homepage must stay live and not refetch automatically when switching tabs/pages',
    );
    const tabSource = fs.readFileSync(path.join(FRONTEND_ROOT, 'components/ui/WorkspaceTab.tsx'), 'utf-8');
    const headerSource = fs.readFileSync(path.join(FRONTEND_ROOT, 'features/home/WorkspaceNavigation.tsx'), 'utf-8');
    assert.equal(
      tabSource.includes("display: 'none'"),
      false,
      'Workspace must never use display:none on ScrollView panes (prevents Android Fabric 0x0 blank screen)',
    );
    assert.equal(
      homeSource.includes('StudentProfilePane') &&
        homeSource.includes('workspaceStage'),
      true,
      'Workspace must keep Home, Explore, Learning, and Profile all mounted in full-bounds layers',
    );
    assert.equal(
      homeSource.includes('RefreshControl'),
      true,
      'Homepage tabs must support explicit pull-to-refresh',
    );
    assert.equal(
      homeSource.includes('onAvatarPress'),
      false,
      'Workspace header must not show a profile avatar icon',
    );
    assert.equal(
      headerSource.includes(
        "activeTab === 'home' ? onNotificationsPress : undefined",
      ),
      true,
      'Notification icon must appear in the header only on the Home page',
    );
    assert.equal(
      homeSource.includes('CompletionIndicator') ||
        homeSource.includes('profile.completion_percentage') ||
        homeSource.includes('profile_strength'),
      false,
      'Home screen must NEVER display any profile-completion or profile-strength widget',
    );
    for (const requiredHomeSection of [
      'home.welcomeBackTitle',
      'home.guidanceAction',
      'home.interviewAction',
      'home.recommendedOppsTitle',
      'home.yourNextStepsTitle',
      'home.growSkillsTitle',
      'home.savedOppsTitle',
      'home.recentActivityTitle',
      '/(app)/guidance',
    ]) {
      assert.equal(
        homeSource.includes(requiredHomeSection) || headerSource.includes(requiredHomeSection),
        true,
        `Expected Homepage to wire ${requiredHomeSection}`,
      );
    }

    assert.equal(homeSource.includes('home.aiGuideTitle'), false, 'Guidance belongs in the + menu, not in the Home feed');

    const assistantRouteSource = fs.readFileSync(
      path.join(FRONTEND_ROOT, 'app/(app)/guidance.tsx'),
      'utf-8',
    );
    assert.equal(
      assistantRouteSource.includes('useGuidanceThread') &&
        assistantRouteSource.includes('<GuidanceVoice threadId={id}') &&
        assistantRouteSource.includes('aiSourcesLabel'),
      true,
      'Text and voice must use the same persistent guidance thread and retain cited links',
    );
    assert.equal(
      assistantRouteSource.includes('GeminiLiveCallController'),
      false,
      'Career Assistant screen must remain strictly separate from the Profile/Onboarding voice agent',
    );

    const homepageApiSource = fs.readFileSync(
      path.join(FRONTEND_ROOT, 'services/homepageApi.ts'),
      'utf-8',
    );
    for (const endpointPath of [
      '/api/v1/explore/feed',
      '/api/v1/opportunities/saved',
      '/api/v1/learning/recommendations',
      '/api/v1/opportunities/applications',
      '/api/v1/chat',
    ]) {
      assert.equal(
        homepageApiSource.includes(endpointPath),
        true,
        `Expected homepageApi to integrate real backend endpoint ${endpointPath}`,
      );
    }

    assert.equal(
      profileSource.includes('profileView.strengthTitle') &&
        profileSource.includes('profileView.strengthReadyNote') &&
        profileSource.includes('profile.profile_strength'),
      true,
      'Profile page must remain the exclusive place displaying authoritative backend profile_strength',
    );
  });

  it('dispatches Onboarding Agent live WebSocket photo ui_action events (open_photo_capture & enhance_existing_photo)', async () => {
    const sampleProf: MasariStudentProfile = {
      full_name: 'Ayla Al Mansoori',
      email: 'ayla@uaeu.ac.ae',
      email_read_only: true,
      phone_number: '+971 50 111 2233',
      country_of_residence: 'United Arab Emirates',
      preferred_language: 'en',
      education_level: 'undergraduate',
      career_interests: ['AI Engineering'],
      institution: 'UAEU',
      major_or_course: 'Computer Science',
      graduation_year: 2027,
      academic_achievements: [],
      internship_experience: [],
      has_no_internship_experience: true,
      employment_experience: [],
      has_no_employment_experience: true,
      skills: ['Python'],
      projects: [],
      certifications: [],
      languages_spoken: ['English', 'Arabic'],
      linkedin_url: '',
      portfolio_or_github_url: '',
      career_goals: [],
      preferred_job_location: 'Abu Dhabi',
      preferred_job_type: 'internship',
      cv_document_ids: [],
      additional_information: '',
      additional_information_updated_at: null,
      onboarding_status: 'completed',
      onboarding_completed: true,
      missing_mandatory_fields: [],
      missing_field_details: [],
      profile_photo_status: 'pending',
      photo_step_completed: false,
      has_approved_profile_photo: false,
      completion_percentage: 72,
      last_onboarding_topic: 'career_interests',
      created_at: '2026-12-13T00:00:00Z',
      updated_at: '2026-12-13T00:00:00Z',
      completed_at: '2026-12-13T00:00:00Z',
    };

    let activeWs: MinimalWebSocketLike | null = null;
    const receivedActions: LiveAgentUiActionEvent[] = [];

    const controller = new GeminiLiveCallController({
      apiBaseUrl: 'https://career-compass-uae-api-vz6ypnlarq-ue.a.run.app',
      issueSessionTicket: async ({ mode, preferredLanguage }) => ({
        session_ticket: 'ticket-p3-photo',
        expires_in_seconds: 180,
        websocket_path: '/api/v1/onboarding/live',
        model: 'gemini-live-2.5-flash-native-audio',
        mode,
        language: preferredLanguage,
        onboarding_status: 'in_progress',
        onboarding_completed: false,
        missing_mandatory_fields: [],
        missing_field_details: [],
        profile: { ...sampleProf, onboarding_completed: false },
      }),
      getBearerToken: async () => 'fb-token',
      audioEngine: {
        isAvailable: () => true,
        requestMicrophonePermission: async () => true,
        startDuplexSessionAsync: async () => true,
        stopDuplexSessionAsync: async () => true,
        setMuted: () => true,
        setSpeakerMuted: () => true,
        flushPlayback: () => true,
        enqueuePcmPlayback: () => true,
        onMicPcmChunk: () => ({ remove: () => undefined }),
        onPlaybackState: () => ({ remove: () => undefined }),
        onAudioError: () => ({ remove: () => undefined }),
      },
      createWebSocket: () => {
        const fakeSocket: MinimalWebSocketLike = {
          readyState: 1,
          onopen: null,
          onmessage: null,
          onerror: null,
          onclose: null,
          send: () => undefined,
          close: () => undefined,
        };
        activeWs = fakeSocket;
        setTimeout(() => {
          fakeSocket.onmessage?.({
            data: JSON.stringify({
              type: 'session_ready',
              model: 'gemini-live-2.5-flash-native-audio',
              profile: { ...sampleProf, onboarding_completed: false },
            }),
          });
        }, 5);
        return fakeSocket;
      },
      onUiAction: (evt) => {
        receivedActions.push(evt);
      },
    });

    const started = await controller.startCall({
      mode: 'onboarding',
      preferredLanguage: 'en',
    });
    assert.equal(started, true);
    assert.ok(activeWs);

    (activeWs as MinimalWebSocketLike).onmessage?.({
      data: JSON.stringify({
        type: 'ui_action',
        action: 'open_photo_capture',
        prefer_ai_enhancement: true,
        profile: sampleProf,
      }),
    });

    assert.equal(receivedActions.length, 1);
    assert.equal(receivedActions[0]?.action, 'open_photo_capture');
    assert.equal(receivedActions[0]?.preferAiEnhancement, true);
    assert.equal(receivedActions[0]?.profile?.onboarding_completed, true);

    await controller.endCall();
  });
});
