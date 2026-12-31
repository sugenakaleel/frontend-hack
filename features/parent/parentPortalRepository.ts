import type {
  OtpChannel,
  ParentAccount,
  ParentInvitation,
  ParentPortalState,
  ParentRelationship,
  StudentAgeGroup,
  StudentProgressSnapshot,
} from './parentTypes';

export const PARENT_PORTAL_STORAGE_KEY = 'masari.parent.portal.v1';

export const initialParentPortalState = (): ParentPortalState => ({
  invitations: [],
  activeParent: null,
  snapshotsByStudentUid: {},
});

export function generateInviteCode(seed?: string): string {
  const raw = (seed ?? `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`)
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase();
  const suffix = (raw + '749281').slice(0, 6);
  return `MSR-${suffix}`;
}

export function generateDemoOtp(): string {
  return '482910';
}

export function buildDemoStudentSnapshot(params: {
  readonly studentUid: string;
  readonly studentName: string;
  readonly educationLevelLabel?: string;
  readonly careerGoal?: string;
  readonly profileCompletionPct?: number;
  readonly learningPathsCount?: number;
  readonly applicationsCount?: number;
  readonly savedOpportunitiesCount?: number;
  readonly tasks?: readonly { id: string; title: string; done: boolean; category?: string }[];
  readonly deadlines?: readonly { id: string; title: string; organization: string; deadline: string }[];
}): StudentProgressSnapshot {
  const hasTasks = params.tasks && params.tasks.length > 0;
  const tasks = hasTasks
    ? params.tasks!.map((t) => ({
        id: t.id,
        title: t.title,
        done: t.done,
        categoryLabel: t.category ?? 'workplace',
      }))
    : [
        {
          id: 'demo-task-1',
          title: 'Complete Career Interests & Profile Goals',
          done: true,
          categoryLabel: 'learning',
        },
        {
          id: 'demo-task-2',
          title: 'Review UAE Internship Shortlist',
          done: false,
          categoryLabel: 'practice',
        },
        {
          id: 'demo-task-3',
          title: 'Complete 1 Mock Interview Practice Session',
          done: false,
          categoryLabel: 'interview',
        },
      ];

  const upcomingDeadlines =
    params.deadlines && params.deadlines.length > 0
      ? params.deadlines
      : [
          {
            id: 'demo-dl-1',
            title: 'UAE Youth Tech Internship Cohort',
            organization: 'Nafis Partner Programme',
            deadline: '2027-01-18',
          },
          {
            id: 'demo-dl-2',
            title: 'Graduate Future Leaders Track',
            organization: 'Abu Dhabi Talent Initiative',
            deadline: '2027-02-02',
          },
        ];

  return {
    studentUid: params.studentUid,
    studentName: params.studentName || 'TawteenPro Student',
    educationLevelLabel: params.educationLevelLabel || 'Higher Secondary / Undergraduate',
    careerGoal: params.careerGoal || 'Technology & Digital Innovation',
    profileCompletionPct: params.profileCompletionPct ?? 75,
    learningPathsCount: params.learningPathsCount ?? 2,
    applicationsCount: params.applicationsCount ?? 1,
    savedOpportunitiesCount: params.savedOpportunitiesCount ?? 3,
    tasks,
    upcomingDeadlines,
    notifications: [
      {
        id: 'notif-consent',
        title: 'Guardian Monitoring Active (Read-Only)',
        body: 'You can view task completion, deadlines, and exploration milestones.',
        dateLabel: 'Today',
        kind: 'consent',
      },
      {
        id: 'notif-deadline',
        title: 'Upcoming Application Deadline',
        body: `${upcomingDeadlines[0]?.title ?? 'Programme'} closes on ${upcomingDeadlines[0]?.deadline ?? 'soon'}.`,
        dateLabel: 'Upcoming',
        kind: 'deadline',
      },
    ],
    updatedAt: new Date().toISOString(),
  };
}

export function normalizeParentPortalState(raw: unknown): ParentPortalState {
  const base = initialParentPortalState();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<ParentPortalState>;
  return {
    invitations: Array.isArray(r.invitations) ? r.invitations : [],
    activeParent: r.activeParent && typeof r.activeParent === 'object' ? r.activeParent : null,
    snapshotsByStudentUid:
      r.snapshotsByStudentUid && typeof r.snapshotsByStudentUid === 'object'
        ? r.snapshotsByStudentUid
        : {},
  };
}

export function findInvitationForParent(
  state: ParentPortalState,
  parent: ParentAccount | null = state.activeParent,
): ParentInvitation | null {
  if (!parent) return null;
  return (
    state.invitations.find(
      (inv) =>
        inv.inviteCode === parent.linkedInviteCode &&
        inv.studentUid === parent.linkedStudentUid,
    ) ?? null
  );
}

export function canAccessParentDashboard(
  state: ParentPortalState,
): { readonly allowed: boolean; readonly reason?: 'unauthenticated' | 'unverified_otp' | 'no_invite' | 'adult_disabled' | 'consent_required' | 'declined_or_revoked' } {
  const parent = state.activeParent;
  if (!parent) return { allowed: false, reason: 'unauthenticated' };
  if (!parent.otpVerified) return { allowed: false, reason: 'unverified_otp' };

  const invite = findInvitationForParent(state, parent);
  if (!invite) return { allowed: false, reason: 'no_invite' };

  if (invite.ageGroup === '18_plus' && !invite.adultMonitoringEnabled) {
    return { allowed: false, reason: 'adult_disabled' };
  }
  if (invite.consentStatus === 'declined' || invite.consentStatus === 'revoked') {
    return { allowed: false, reason: 'declined_or_revoked' };
  }
  if (invite.consentStatus !== 'approved') {
    return { allowed: false, reason: 'consent_required' };
  }
  return { allowed: true };
}

export type ParentPortalAction =
  | {
      type: 'upsertStudentInvitation';
      studentUid: string;
      studentName: string;
      ageGroup: StudentAgeGroup;
      adultMonitoringEnabled: boolean;
      parentName: string;
      relationship: ParentRelationship;
      parentEmail: string;
      parentMobile: string;
      inviteCode?: string;
      snapshot?: StudentProgressSnapshot;
      nowIso?: string;
    }
  | {
      type: 'setAdultMonitoringPermission';
      studentUid: string;
      enabled: boolean;
      nowIso?: string;
    }
  | {
      type: 'syncStudentSnapshot';
      snapshot: StudentProgressSnapshot;
    }
  | {
      type: 'registerParent';
      inviteCode: string;
      fullName: string;
      email: string;
      mobile: string;
      otpChannel: OtpChannel;
      nowIso?: string;
    }
  | {
      type: 'verifyDemoOtp';
      otpCode: string;
    }
  | {
      type: 'submitConsent';
      decision: 'approved' | 'declined';
      nowIso?: string;
    }
  | {
      type: 'signOutParent';
    };

export function updateParentPortalState(
  state: ParentPortalState,
  action: ParentPortalAction,
): ParentPortalState {
  if (action.type === 'upsertStudentInvitation') {
    const parentName = action.parentName.trim();
    const parentEmail = action.parentEmail.trim();
    const parentMobile = action.parentMobile.trim();
    if (!action.studentUid || !parentName || (!parentEmail && !parentMobile)) {
      return state;
    }
    if (action.ageGroup === '18_plus' && !action.adultMonitoringEnabled) {
      return state;
    }

    const existing = state.invitations.find((i) => i.studentUid === action.studentUid);
    const inviteCode = existing?.inviteCode ?? action.inviteCode ?? generateInviteCode();
    const nextInvite: ParentInvitation = {
      inviteCode,
      studentUid: action.studentUid,
      studentName: action.studentName || 'TawteenPro Student',
      ageGroup: action.ageGroup,
      adultMonitoringEnabled:
        action.ageGroup === '15_17' ? true : action.adultMonitoringEnabled,
      parentName,
      relationship: action.relationship,
      parentEmail,
      parentMobile,
      consentStatus: existing?.consentStatus === 'approved' ? 'approved' : 'pending',
      createdAt: existing?.createdAt ?? action.nowIso ?? new Date().toISOString(),
      respondedAt: existing?.respondedAt ?? null,
    };

    const others = state.invitations.filter((i) => i.studentUid !== action.studentUid);
    const snapshots = action.snapshot
      ? { ...state.snapshotsByStudentUid, [action.studentUid]: action.snapshot }
      : state.snapshotsByStudentUid;

    return {
      ...state,
      invitations: [nextInvite, ...others],
      snapshotsByStudentUid: snapshots,
    };
  }

  if (action.type === 'setAdultMonitoringPermission') {
    const existing = state.invitations.find((i) => i.studentUid === action.studentUid);
    if (!existing || existing.ageGroup !== '18_plus') return state;
    const updated: ParentInvitation = {
      ...existing,
      adultMonitoringEnabled: action.enabled,
      consentStatus: action.enabled ? existing.consentStatus : 'revoked',
      respondedAt: action.enabled ? existing.respondedAt : action.nowIso ?? new Date().toISOString(),
    };
    return {
      ...state,
      invitations: state.invitations.map((i) =>
        i.studentUid === action.studentUid ? updated : i,
      ),
    };
  }

  if (action.type === 'syncStudentSnapshot') {
    return {
      ...state,
      snapshotsByStudentUid: {
        ...state.snapshotsByStudentUid,
        [action.snapshot.studentUid]: action.snapshot,
      },
    };
  }

  if (action.type === 'registerParent') {
    const code = action.inviteCode.trim().toUpperCase();
    const invite = state.invitations.find((i) => i.inviteCode.toUpperCase() === code);
    if (!invite) return state;
    if (invite.ageGroup === '18_plus' && !invite.adultMonitoringEnabled) {
      return state;
    }

    const account: ParentAccount = {
      id: `parent:${code}`,
      fullName: action.fullName.trim() || invite.parentName,
      email: action.email.trim() || invite.parentEmail,
      mobile: action.mobile.trim() || invite.parentMobile,
      otpChannel: action.otpChannel,
      demoOtpCode: generateDemoOtp(),
      otpVerified: false,
      linkedInviteCode: invite.inviteCode,
      linkedStudentUid: invite.studentUid,
      createdAt: action.nowIso ?? new Date().toISOString(),
    };
    return { ...state, activeParent: account };
  }

  if (action.type === 'verifyDemoOtp') {
    if (!state.activeParent) return state;
    if (action.otpCode.trim() !== state.activeParent.demoOtpCode) {
      return state;
    }
    return {
      ...state,
      activeParent: {
        ...state.activeParent,
        otpVerified: true,
      },
    };
  }

  if (action.type === 'submitConsent') {
    const parent = state.activeParent;
    if (!parent || !parent.otpVerified) return state;
    const invite = findInvitationForParent(state, parent);
    if (!invite) return state;
    if (
      action.decision === 'approved' &&
      invite.ageGroup === '18_plus' &&
      !invite.adultMonitoringEnabled
    ) {
      return state;
    }

    const updatedInvite: ParentInvitation = {
      ...invite,
      consentStatus: action.decision,
      respondedAt: action.nowIso ?? new Date().toISOString(),
    };
    return {
      ...state,
      invitations: state.invitations.map((i) =>
        i.inviteCode === invite.inviteCode ? updatedInvite : i,
      ),
    };
  }

  if (action.type === 'signOutParent') {
    return { ...state, activeParent: null };
  }

  return state;
}

export function parentPortalRepository(storage: {
  getItem(k: string): Promise<string | null>;
  setItem(k: string, v: string): Promise<void>;
}) {
  let pending: Promise<unknown> = Promise.resolve();

  async function load(): Promise<ParentPortalState> {
    const raw = await storage.getItem(PARENT_PORTAL_STORAGE_KEY);
    return raw ? normalizeParentPortalState(JSON.parse(raw)) : initialParentPortalState();
  }

  return {
    load,
    save(action: ParentPortalAction): Promise<ParentPortalState> {
      const write = pending
        .catch(() => {})
        .then(async () => {
          const next = updateParentPortalState(await load(), action);
          await storage.setItem(PARENT_PORTAL_STORAGE_KEY, JSON.stringify(next));
          return next;
        });
      pending = write;
      return write;
    },
  };
}
