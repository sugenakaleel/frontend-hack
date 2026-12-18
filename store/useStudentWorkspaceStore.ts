import { create } from 'zustand';

import type { BottomNavDestination } from '@/components/ui';
import {
  homepageApi,
  normalizeOpportunitySnapshot,
  type CareerChatSource,
  type ExploreResearchStatus,
  type SavedOpportunityRecord,
  type StudentLearningPathItem,
  type StudentNotificationItem,
  type StudentOpportunityApplicationItem,
  type VerifiedCourseRecommendationItem,
  type VerifiedOpportunityItem,
} from '@/services/homepageApi';
import { onboardingApi } from '@/services/onboardingApi';
import { profileRecommendationKey } from '@/services/profileEditing';
import type {
  MasariStudentProfile,
  UploadedCvSummary,
} from '@/types/onboarding';

export type ActiveHomeTab = 'home' | 'explore' | 'learning';

export interface CareerAssistantTurn {
  readonly id: string;
  readonly role: 'user' | 'assistant';
  readonly content: string;
  readonly sources?: readonly CareerChatSource[];
  readonly createdAt: string;
}

interface ExploreResearch {
  readonly status: 'idle' | 'loading' | ExploreResearchStatus;
  readonly specialistCount?: number;
  readonly items: readonly VerifiedOpportunityItem[];
}
const idleResearch: ExploreResearch = { status: 'idle', items: [] };

interface StudentWorkspaceState {
  readonly research: ExploreResearch;
  runResearch: (uid: string) => Promise<void>;
  readonly ownerUid: string | null;
  readonly activeTab: BottomNavDestination;
  readonly exploreSavedOnly: boolean;
  readonly profileSection: 'overview' | 'career' | 'documents';
  setProfileSection: (section: StudentWorkspaceState['profileSection']) => void;
  readonly profileEditMode: boolean;
  readonly profileVoiceModalOpen: boolean;
  readonly profile: MasariStudentProfile | null;
  readonly cvDocuments: readonly UploadedCvSummary[];
  readonly recommendedOpportunities: readonly VerifiedOpportunityItem[];
  readonly opportunities: readonly VerifiedOpportunityItem[];
  readonly savedOpportunities: readonly SavedOpportunityRecord[];
  readonly savedIds: readonly string[];
  readonly pendingBookmarkIds: readonly string[];
  readonly bookmarkError: string | null;
  readonly learningPaths: readonly StudentLearningPathItem[];
  readonly recommendedCourses: readonly VerifiedCourseRecommendationItem[];
  readonly applications: readonly StudentOpportunityApplicationItem[];
  readonly notifications: readonly StudentNotificationItem[];
  readonly assistantTurns: readonly CareerAssistantTurn[];
  readonly assistantSending: boolean;
  readonly assistantError: string | null;
  readonly lastFailedAssistantPrompt: string | null;
  readonly hasLoadedDashboard: boolean;
  readonly hasLoadedProfile: boolean;
  readonly loadingDashboard: boolean;
  readonly loadingProfile: boolean;
  readonly loadingRecommendations: boolean;
  readonly loadingOpportunities: boolean;
  readonly loadingSaved: boolean;
  readonly loadingLearning: boolean;
  readonly refreshingDashboard: boolean;
  readonly refreshingProfile: boolean;
  readonly profileError: string | null;
  readonly recError: string | null;
  readonly oppError: string | null;
  readonly savedError: string | null;
  readonly learnError: string | null;

  bindUser: (uid: string | null) => void;
  setActiveTab: (tab: BottomNavDestination) => void;
  setExploreSavedOnly: (savedOnly: boolean) => void;
  openExploreDestination: (options?: { readonly savedOnly?: boolean }) => void;
  setProfileEditMode: (open: boolean) => void;
  setProfileVoiceModalOpen: (open: boolean) => void;
  openProfileDestination: (options?: {
    readonly section?: StudentWorkspaceState['profileSection'];
    readonly edit?: boolean;
    readonly voice?: boolean;
  }) => void;
  syncProfile: (
    profile: MasariStudentProfile,
    cvDocuments?: readonly UploadedCvSummary[],
  ) => void;
  toggleBookmark: (
    opportunity: VerifiedOpportunityItem,
    fallbackErrorMessage: string,
  ) => Promise<boolean>;
  dismissRecommendation: (id: string) => Promise<void>;
  clearBookmarkError: () => void;
  sendAssistantMessage: (
    message: string,
    fallbackErrorMessage: string,
  ) => Promise<void>;
  retryLastAssistantMessage: (fallbackErrorMessage: string) => Promise<void>;
  clearAssistantError: () => void;
  loadInitialDashboard: (
    uid: string,
    fallbackErrorMessage: string,
    onProfileFetched?: (profile: MasariStudentProfile) => void,
  ) => Promise<void>;
  refreshDashboard: (
    uid: string,
    fallbackErrorMessage: string,
    onProfileFetched?: (profile: MasariStudentProfile) => void,
  ) => Promise<void>;
  loadInitialProfile: (
    uid: string,
    onProfileFetched?: (profile: MasariStudentProfile) => void,
  ) => Promise<void>;
  refreshProfile: (
    uid: string,
    onProfileFetched?: (profile: MasariStudentProfile) => void,
  ) => Promise<void>;
}

const INITIAL_DATA_SLICE = {
  research: idleResearch,
  activeTab: 'home' as BottomNavDestination,
  exploreSavedOnly: false,
  profileSection: 'overview' as StudentWorkspaceState['profileSection'],
  profileEditMode: false,
  profileVoiceModalOpen: false,
  profile: null,
  cvDocuments: [] as readonly UploadedCvSummary[],
  recommendedOpportunities: [] as readonly VerifiedOpportunityItem[],
  opportunities: [] as readonly VerifiedOpportunityItem[],
  savedOpportunities: [] as readonly SavedOpportunityRecord[],
  savedIds: [] as readonly string[],
  pendingBookmarkIds: [] as readonly string[],
  bookmarkError: null as string | null,
  learningPaths: [] as readonly StudentLearningPathItem[],
  recommendedCourses: [] as readonly VerifiedCourseRecommendationItem[],
  applications: [] as readonly StudentOpportunityApplicationItem[],
  notifications: [] as readonly StudentNotificationItem[],
  assistantTurns: [] as readonly CareerAssistantTurn[],
  assistantSending: false,
  assistantError: null as string | null,
  lastFailedAssistantPrompt: null as string | null,
  hasLoadedDashboard: false,
  hasLoadedProfile: false,
  loadingDashboard: false,
  loadingProfile: false,
  loadingRecommendations: false,
  loadingOpportunities: false,
  loadingSaved: false,
  loadingLearning: false,
  refreshingDashboard: false,
  refreshingProfile: false,
  profileError: null as string | null,
  recError: null as string | null,
  oppError: null as string | null,
  savedError: null as string | null,
  learnError: null as string | null,
};

let feedGeneration = 0;
let learningGeneration = 0;
let profileRevision = 0;
let dashboardInFlightUid: string | null = null;
let profileInFlightUid: string | null = null;

export const useStudentWorkspaceStore = create<StudentWorkspaceState>(
  (set, get) => ({
    ownerUid: null,
    ...INITIAL_DATA_SLICE,

    bindUser: (uid) => {
      if (get().ownerUid === uid) {
        return;
      }
      feedGeneration++;
      learningGeneration++;
      profileRevision++;
      dashboardInFlightUid = null;
      profileInFlightUid = null;
      set({
        ownerUid: uid,
        ...INITIAL_DATA_SLICE,
      });
    },

    runResearch: async (uid) => {
      if (!uid || get().ownerUid !== uid || get().research.status === 'loading') return;
      // Each request owns its loading object; a reset invalidates even an A → B → A session.
      const pending: ExploreResearch = { status: 'loading', items: [] };
      set({ research: pending });
      try {
        const response = await homepageApi.researchOpportunities();
        if (get().research !== pending) return;
        const { status } = response;
        if (status !== 'ready' && status !== 'partial') {
          set({ research: { items: [], status: status === 'no_matches' ? status : 'unavailable' } });
          return;
        }
        const items = response.items.filter((item) => item?.id && item.title && (
          item.verification_status ? item.verification_status === 'verified' : item.verified === true || item.source_verified === true
        ));
        set({ research: { items, specialistCount: new Set(response.agents_used).size,
          status: !items.length && status === 'ready' ? 'no_matches' : status } });
      } catch {
        if (get().research === pending) set({ research: { items: [], status: 'unavailable' } });
      }
    },

    setActiveTab: (tab) => {
      if (get().activeTab !== tab) {
        set({
          activeTab: tab,
          research: idleResearch,
          exploreSavedOnly: tab === 'explore' ? get().exploreSavedOnly : false,
        });
      }
    },

    setExploreSavedOnly: (savedOnly) => {
      if (get().exploreSavedOnly !== savedOnly) {
        set({ exploreSavedOnly: savedOnly });
      }
    },

    openExploreDestination: (options) => {
      set({
        activeTab: 'explore',
        exploreSavedOnly: Boolean(options?.savedOnly),
      });
    },

    setProfileSection: (profileSection) => set({ profileSection }),

    setProfileEditMode: (open) => {
      if (get().profileEditMode !== open) {
        set({ profileEditMode: open });
      }
    },

    setProfileVoiceModalOpen: (open) => {
      if (get().profileVoiceModalOpen !== open) {
        set({ profileVoiceModalOpen: open });
      }
    },

    openProfileDestination: (options) => {
      set((state) => ({
        activeTab: 'profile',
        research: idleResearch,
        profileSection: options?.section ?? state.profileSection,
        profileEditMode:
          typeof options?.edit === 'boolean'
            ? options.edit
            : state.profileEditMode,
        profileVoiceModalOpen:
          typeof options?.voice === 'boolean'
            ? options.voice
            : state.profileVoiceModalOpen,
      }));
    },

    syncProfile: (profile, cvDocuments) => {
      const uid = get().ownerUid;
      if (profile.user_id && profile.user_id !== uid) return;
      profileRevision++;
      const previous = get().profile;
      const recommendationKey = profileRecommendationKey({ ...profile });
      const recommendationsChanged = !previous || profileRecommendationKey({ ...previous }) !== recommendationKey;
      set((state) => ({
        profile,
        cvDocuments: cvDocuments ?? state.cvDocuments,
        research: recommendationsChanged ? idleResearch : state.research,
        hasLoadedProfile: true,
        loadingProfile: false,
        profileError: null,
      }));
      // Photo, contact and biography saves do not change recommendation inputs.
      if (uid && recommendationsChanged) {
        const generation = ++feedGeneration;
        set({
          recommendedOpportunities: [],
          opportunities: [],
          loadingRecommendations: true,
          loadingOpportunities: true,
          recError: null,
          oppError: null,
        });
        void homepageApi
          .listRecommendedOpportunities(100)
          .then((res) => {
            if (get().ownerUid === uid && generation === feedGeneration) {
              set({
                recommendedOpportunities: res.results ?? [],
                opportunities: res.results ?? [],
                loadingRecommendations: false,
                loadingOpportunities: false,
                savedIds: res.saved_ids ?? get().savedIds,
                recError: null,
                oppError: null,
              });
            }
          })
          .catch((err: Error) => { if (generation === feedGeneration && get().ownerUid === uid) set({ recError: err.message, oppError: err.message, loadingRecommendations: false, loadingOpportunities: false }); });
        const learningRequest = ++learningGeneration;
        set({ loadingLearning: true });
        void homepageApi
          .listLearningRecommendations(8)
          .then((res) => {
            if (get().ownerUid === uid && learningRequest === learningGeneration) {
              set({
                loadingLearning: false,
                learningPaths: res.paths ?? [],
                recommendedCourses: res.recommended_courses ?? [],
                learnError: null,
              });
            }
          })
          .catch((err: Error) => {
            if (get().ownerUid === uid && learningRequest === learningGeneration) {
              set({ loadingLearning: false, learnError: err.message });
            }
          });
      }
    },

    dismissRecommendation: async (id) => {
      const uid = get().ownerUid;
      if (!uid) return;
      await homepageApi.dismissRecommendation(id);
      if (get().ownerUid !== uid) return;
      feedGeneration++;
      set((state) => ({ research: state.research.status === 'loading' ? idleResearch : { ...state.research, items: state.research.items.filter((item) => item.id !== id) },
        recommendedOpportunities: state.recommendedOpportunities.filter((item) => item.id !== id),
        opportunities: state.opportunities.filter((item) => item.id !== id), loadingRecommendations: false, loadingOpportunities: false }));
    },

    clearBookmarkError: () => {
      if (get().bookmarkError !== null) {
        set({ bookmarkError: null });
      }
    },

    toggleBookmark: async (opportunity, fallbackErrorMessage) => {
      const oppId = opportunity.id;
      if (!oppId || get().pendingBookmarkIds.includes(oppId)) {
        return false;
      }
      const currentlySaved = get().savedIds.includes(oppId);
      const prevSavedIds = get().savedIds;
      const prevSavedRecords = get().savedOpportunities;
      const normalized = normalizeOpportunitySnapshot(opportunity);
      const nowIso = new Date().toISOString();

      const nextSavedIds = currentlySaved
        ? prevSavedIds.filter((id) => id !== oppId)
        : [oppId, ...prevSavedIds];
      const nextSavedRecords: readonly SavedOpportunityRecord[] = currentlySaved
        ? prevSavedRecords.filter((rec) => rec.opportunity_id !== oppId)
        : [
            {
              opportunity_id: oppId,
              saved_at: nowIso,
              opportunity: { ...normalized, is_saved: true },
              freshness_status: 'current',
            },
            ...prevSavedRecords.filter((rec) => rec.opportunity_id !== oppId),
          ];

      set((state) => ({
        bookmarkError: null,
        pendingBookmarkIds: [...state.pendingBookmarkIds, oppId],
        savedIds: nextSavedIds,
        savedOpportunities: nextSavedRecords,
        recommendedOpportunities: state.recommendedOpportunities.map((item) =>
          item.id === oppId ? { ...item, is_saved: !currentlySaved } : item,
        ),
        opportunities: state.opportunities.map((item) =>
          item.id === oppId ? { ...item, is_saved: !currentlySaved } : item,
        ),
      }));

      try {
        if (currentlySaved) {
          await homepageApi.unsaveOpportunity(oppId);
        } else {
          const saved = await homepageApi.saveOpportunity(oppId);
          set((state) => ({
            savedOpportunities: state.savedOpportunities.map((rec) =>
              rec.opportunity_id === oppId
                ? {
                    ...saved,
                    opportunity: {
                      ...normalizeOpportunitySnapshot(saved.opportunity),
                      is_saved: true,
                    },
                  }
                : rec,
            ),
          }));
        }
        return true;
      } catch (err: unknown) {
        set((state) => ({
          savedIds: prevSavedIds,
          savedOpportunities: prevSavedRecords,
          recommendedOpportunities: state.recommendedOpportunities.map((item) =>
            item.id === oppId ? { ...item, is_saved: currentlySaved } : item,
          ),
          opportunities: state.opportunities.map((item) =>
            item.id === oppId ? { ...item, is_saved: currentlySaved } : item,
          ),
          bookmarkError:
            err instanceof Error && err.message
              ? err.message
              : fallbackErrorMessage,
        }));
        return false;
      } finally {
        set((state) => ({
          pendingBookmarkIds: state.pendingBookmarkIds.filter(
            (id) => id !== oppId,
          ),
        }));
      }
    },

    clearAssistantError: () => {
      if (get().assistantError !== null) {
        set({ assistantError: null });
      }
    },

    sendAssistantMessage: async (message, fallbackErrorMessage) => {
      const trimmed = message.trim();
      if (!trimmed || get().assistantSending) {
        return;
      }
      const uid = get().ownerUid;
      const priorHistory = get().assistantTurns.map((turn) => ({
        role: turn.role,
        content: turn.content,
      }));
      const userTurn: CareerAssistantTurn = {
        id: `u-${Date.now()}`,
        role: 'user',
        content: trimmed,
        createdAt: new Date().toISOString(),
      };
      set((state) => ({
        assistantTurns: [...state.assistantTurns, userTurn],
        assistantSending: true,
        assistantError: null,
        lastFailedAssistantPrompt: null,
      }));

      try {
        const res = await homepageApi.askCareerAssistant({
          profile: get().profile,
          message: trimmed,
          history: priorHistory,
        });
        if (get().ownerUid !== uid) {
          return;
        }
        const assistantTurn: CareerAssistantTurn = {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: res.reply,
          sources: res.sources,
          createdAt: new Date().toISOString(),
        };
        set((state) => ({
          assistantTurns: [...state.assistantTurns, assistantTurn],
          assistantSending: false,
          assistantError: null,
        }));
      } catch (err: unknown) {
        if (get().ownerUid !== uid) {
          return;
        }
        set({
          assistantSending: false,
          lastFailedAssistantPrompt: trimmed,
          assistantError:
            err instanceof Error && err.message
              ? err.message
              : fallbackErrorMessage,
        });
      }
    },

    retryLastAssistantMessage: async (fallbackErrorMessage) => {
      const failedPrompt = get().lastFailedAssistantPrompt;
      if (!failedPrompt || get().assistantSending) {
        return;
      }
      // Remove the dangling last user turn before re-sending so history is not duplicated
      set((state) => {
        const turns = state.assistantTurns;
        const last = turns[turns.length - 1];
        const nextTurns =
          last && last.role === 'user' && last.content === failedPrompt
            ? turns.slice(0, -1)
            : turns;
        return {
          assistantTurns: nextTurns,
          assistantError: null,
          lastFailedAssistantPrompt: null,
        };
      });
      await get().sendAssistantMessage(failedPrompt, fallbackErrorMessage);
    },

    loadInitialDashboard: async (uid, fallbackErrorMessage, onProfileFetched) => {
      get().bindUser(uid);
      const current = get();
      if (current.hasLoadedDashboard || dashboardInFlightUid === uid) {
        return;
      }
      dashboardInFlightUid = uid;
      set({
        loadingDashboard:
          current.recommendedOpportunities.length === 0 && !current.profile,
        loadingProfile: !current.profile,
        loadingRecommendations: current.recommendedOpportunities.length === 0,
        loadingOpportunities: current.opportunities.length === 0,
        loadingSaved: current.savedOpportunities.length === 0,
        loadingLearning:
          current.learningPaths.length === 0 &&
          current.recommendedCourses.length === 0,
        recError: null,
        oppError: null,
        savedError: null,
        learnError: null,
      });

      try {
        const revision = profileRevision;
        const profileTask = onboardingApi
          .getProfile()
          .then((res) => {
            if (get().ownerUid !== uid || revision !== profileRevision) {
              return;
            }
            set({
              profile: res.profile,
              cvDocuments: res.cv_documents,
              hasLoadedProfile: true,
              loadingProfile: false,
              profileError: null,
              loadingDashboard: false,
            });
            onProfileFetched?.(res.profile);
          })
          .catch((err: unknown) => {
            if (get().ownerUid !== uid) {
              return;
            }
            set({
              loadingProfile: false,
              profileError:
                err instanceof Error ? err.message : fallbackErrorMessage,
            });
          });

        const generation = ++feedGeneration;
        const recTask = homepageApi
          .listRecommendedOpportunities(100)
          .then((res) => {
            if (get().ownerUid !== uid || generation !== feedGeneration) {
              return;
            }
            set((state) => ({
              recommendedOpportunities: res.results ?? [],
              opportunities: res.results ?? [],
              savedIds:
                state.savedOpportunities.length > 0
                  ? state.savedIds
                  : (res.saved_ids ?? state.savedIds),
              loadingRecommendations: false,
              loadingOpportunities: false,
              recError: null,
              oppError: null,
              loadingDashboard: false,
            }));
          })
          .catch((err: unknown) => {
            if (get().ownerUid !== uid || generation !== feedGeneration) {
              return;
            }
            set({
              loadingRecommendations: false,
              loadingOpportunities: false,
              oppError: err instanceof Error ? err.message : fallbackErrorMessage,
              recError:
                err instanceof Error ? err.message : fallbackErrorMessage,
            });
          });

        const savedTask = homepageApi
          .listSavedOpportunities()
          .then((res) => {
            if (get().ownerUid !== uid) {
              return;
            }
            const normalizedSaved = (res ?? []).map((item) => ({
              ...item,
              opportunity: {
                ...normalizeOpportunitySnapshot(item.opportunity),
                is_saved: true,
              },
            }));
            const ids = normalizedSaved.map((item) => item.opportunity_id);
            const idSet = new Set(ids);
            set((state) => ({
              savedOpportunities: normalizedSaved,
              savedIds: ids,
              loadingSaved: false,
              savedError: null,
              recommendedOpportunities: state.recommendedOpportunities.map(
                (item) => ({ ...item, is_saved: idSet.has(item.id) }),
              ),
              opportunities: state.opportunities.map((item) => ({
                ...item,
                is_saved: idSet.has(item.id),
              })),
            }));
          })
          .catch((err: unknown) => {
            if (get().ownerUid !== uid) {
              return;
            }
            set({
              loadingSaved: false,
              savedError:
                err instanceof Error ? err.message : fallbackErrorMessage,
            });
          });

        const learningRequest = ++learningGeneration;
        const learnTask = homepageApi
          .listLearningRecommendations(8)
          .then((res) => {
            if (get().ownerUid !== uid || learningRequest !== learningGeneration) {
              return;
            }
            set({
              learningPaths: res.paths ?? [],
              recommendedCourses: res.recommended_courses ?? [],
              loadingLearning: false,
              learnError: null,
            });
          })
          .catch((err: unknown) => {
            if (get().ownerUid !== uid || learningRequest !== learningGeneration) {
              return;
            }
            set({
              loadingLearning: false,
              learnError:
                err instanceof Error ? err.message : fallbackErrorMessage,
            });
          });

        const appsTask = homepageApi
          .listOpportunityApplications(10)
          .then((res) => {
            if (get().ownerUid !== uid) {
              return;
            }
            set({ applications: res ?? [] });
          })
          .catch(() => undefined);

        const notifTask = homepageApi
          .listNotifications(10)
          .then((res) => {
            if (get().ownerUid !== uid) {
              return;
            }
            set({
              notifications: res ?? [],
            });
          })
          .catch(() => undefined);

        await Promise.allSettled([
          profileTask,
          recTask,
          savedTask,
          learnTask,
          appsTask,
          notifTask,
        ]);

        if (get().ownerUid === uid) {
          set({
            hasLoadedDashboard: true,
            loadingDashboard: false,
            loadingProfile: false,
            ...(generation === feedGeneration ? { loadingRecommendations: false, loadingOpportunities: false } : {}),
            loadingSaved: false,
            ...(learningRequest === learningGeneration ? { loadingLearning: false } : {}),
          });
        }
      } finally {
        if (dashboardInFlightUid === uid) {
          dashboardInFlightUid = null;
        }
      }
    },

    refreshDashboard: async (uid, fallbackErrorMessage, onProfileFetched) => {
      get().bindUser(uid);
      if (dashboardInFlightUid === uid) {
        return;
      }
      dashboardInFlightUid = uid;
      set({ refreshingDashboard: true, research: idleResearch });

      try {
        const revision = profileRevision;
        const profileTask = onboardingApi
          .getProfile()
          .then((res) => {
            if (get().ownerUid !== uid || revision !== profileRevision) {
              return;
            }
            set({
              profile: res.profile,
              cvDocuments: res.cv_documents,
              hasLoadedProfile: true,
              profileError: null,
            });
            onProfileFetched?.(res.profile);
          })
          .catch(() => undefined);

        const generation = ++feedGeneration;
        const recTask = homepageApi
          .listRecommendedOpportunities(100)
          .then((res) => {
            if (get().ownerUid !== uid || generation !== feedGeneration) {
              return;
            }
            set({
              recommendedOpportunities: res.results ?? [],
              opportunities: res.results ?? [],
              recError: null,
              oppError: null,
            });
          })
          .catch((err: unknown) => {
            if (get().ownerUid !== uid || generation !== feedGeneration) {
              return;
            }
            set({
              oppError:
                err instanceof Error ? err.message : fallbackErrorMessage,
              recError:
                err instanceof Error ? err.message : fallbackErrorMessage,
            });
          });

        const savedTask = homepageApi
          .listSavedOpportunities()
          .then((res) => {
            if (get().ownerUid !== uid) {
              return;
            }
            const normalizedSaved = (res ?? []).map((item) => ({
              ...item,
              opportunity: {
                ...normalizeOpportunitySnapshot(item.opportunity),
                is_saved: true,
              },
            }));
            const ids = normalizedSaved.map((item) => item.opportunity_id);
            const idSet = new Set(ids);
            set((state) => ({
              savedOpportunities: normalizedSaved,
              savedIds: ids,
              savedError: null,
              recommendedOpportunities: state.recommendedOpportunities.map(
                (item) => ({ ...item, is_saved: idSet.has(item.id) }),
              ),
              opportunities: state.opportunities.map((item) => ({
                ...item,
                is_saved: idSet.has(item.id),
              })),
            }));
          })
          .catch((err: unknown) => {
            if (get().ownerUid !== uid) {
              return;
            }
            set({
              savedError:
                err instanceof Error ? err.message : fallbackErrorMessage,
            });
          });

        const learningRequest = ++learningGeneration;
        const learnTask = homepageApi
          .listLearningRecommendations(8)
          .then((res) => {
            if (get().ownerUid !== uid || learningRequest !== learningGeneration) {
              return;
            }
            set({
              learningPaths: res.paths ?? [],
              recommendedCourses: res.recommended_courses ?? [],
              learnError: null,
            });
          })
          .catch((err: unknown) => {
            if (get().ownerUid !== uid || learningRequest !== learningGeneration) {
              return;
            }
            set({
              learnError:
                err instanceof Error ? err.message : fallbackErrorMessage,
            });
          });

        const appsTask = homepageApi
          .listOpportunityApplications(10)
          .then((res) => {
            if (get().ownerUid !== uid) {
              return;
            }
            set({ applications: res ?? [] });
          })
          .catch(() => undefined);

        const notifTask = homepageApi
          .listNotifications(10)
          .then((res) => {
            if (get().ownerUid !== uid) {
              return;
            }
            set({
              notifications: res ?? [],
            });
          })
          .catch(() => undefined);

        await Promise.allSettled([
          profileTask,
          recTask,
          savedTask,
          learnTask,
          appsTask,
          notifTask,
        ]);

        if (get().ownerUid === uid) {
          set({
            hasLoadedDashboard: true,
            loadingDashboard: false,
            refreshingDashboard: false,
          });
        }
      } finally {
        if (dashboardInFlightUid === uid) {
          dashboardInFlightUid = null;
        }
        if (get().ownerUid === uid && get().refreshingDashboard) {
          set({ refreshingDashboard: false });
        }
      }
    },

    loadInitialProfile: async (uid, onProfileFetched) => {
      get().bindUser(uid);
      const current = get();
      if (
        current.hasLoadedProfile ||
        profileInFlightUid === uid ||
        dashboardInFlightUid === uid
      ) {
        return;
      }
      profileInFlightUid = uid;
      set({
        loadingProfile: current.profile === null,
        profileError: null,
      });

      try {
        const revision = profileRevision;
        const res = await onboardingApi.getProfile();
        if (get().ownerUid !== uid || revision !== profileRevision) {
          return;
        }
        set({
          profile: res.profile,
          cvDocuments: res.cv_documents,
          hasLoadedProfile: true,
          loadingProfile: false,
          profileError: null,
        });
        onProfileFetched?.(res.profile);
      } catch (error) {
        if (get().ownerUid !== uid) {
          return;
        }
        set({
          loadingProfile: false,
          profileError:
            error instanceof Error && error.message
              ? error.message
              : '__UNEXPECTED__',
        });
      } finally {
        if (profileInFlightUid === uid) {
          profileInFlightUid = null;
        }
      }
    },

    refreshProfile: async (uid, onProfileFetched) => {
      get().bindUser(uid);
      if (profileInFlightUid === uid) {
        return;
      }
      profileInFlightUid = uid;
      set({ refreshingProfile: true, profileError: null });

      try {
        const revision = profileRevision;
        const res = await onboardingApi.getProfile();
        if (get().ownerUid !== uid || revision !== profileRevision) {
          return;
        }
        set({
          profile: res.profile,
          cvDocuments: res.cv_documents,
          hasLoadedProfile: true,
          loadingProfile: false,
          refreshingProfile: false,
          profileError: null,
        });
        onProfileFetched?.(res.profile);
      } catch (error) {
        if (get().ownerUid !== uid) {
          return;
        }
        set({
          loadingProfile: false,
          refreshingProfile: false,
          profileError:
            get().profile === null
              ? error instanceof Error && error.message
                ? error.message
                : '__UNEXPECTED__'
              : null,
        });
      } finally {
        if (profileInFlightUid === uid) {
          profileInFlightUid = null;
        }
        if (get().ownerUid === uid && get().refreshingProfile) {
          set({ refreshingProfile: false });
        }
      }
    },
  }),
);
