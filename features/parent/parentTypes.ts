export type StudentAgeGroup = '15_17' | '18_plus';

export type ParentRelationship = 'mother' | 'father' | 'guardian';

export type OtpChannel = 'email' | 'mobile';

export type ParentConsentStatus = 'pending' | 'approved' | 'declined' | 'revoked';

export interface ParentInvitation {
  readonly inviteCode: string;
  readonly studentUid: string;
  readonly studentName: string;
  readonly ageGroup: StudentAgeGroup;
  readonly adultMonitoringEnabled: boolean;
  readonly parentName: string;
  readonly relationship: ParentRelationship;
  readonly parentEmail: string;
  readonly parentMobile: string;
  readonly consentStatus: ParentConsentStatus;
  readonly createdAt: string;
  readonly respondedAt: string | null;
}

export interface ParentAccount {
  readonly id: string;
  readonly fullName: string;
  readonly email: string;
  readonly mobile: string;
  readonly otpChannel: OtpChannel;
  readonly demoOtpCode: string;
  readonly otpVerified: boolean;
  readonly linkedInviteCode: string;
  readonly linkedStudentUid: string;
  readonly createdAt: string;
}

export interface ParentVisibleTask {
  readonly id: string;
  readonly title: string;
  readonly done: boolean;
  readonly categoryLabel: string;
}

export interface ParentVisibleDeadline {
  readonly id: string;
  readonly title: string;
  readonly organization: string;
  readonly deadline: string;
}

export interface ParentVisibleNotification {
  readonly id: string;
  readonly title: string;
  readonly body: string;
  readonly dateLabel: string;
  readonly kind: 'consent' | 'deadline' | 'progress';
}

export interface StudentProgressSnapshot {
  readonly studentUid: string;
  readonly studentName: string;
  readonly educationLevelLabel: string;
  readonly careerGoal: string;
  readonly profileCompletionPct: number;
  readonly learningPathsCount: number;
  readonly applicationsCount: number;
  readonly savedOpportunitiesCount: number;
  readonly tasks: readonly ParentVisibleTask[];
  readonly upcomingDeadlines: readonly ParentVisibleDeadline[];
  readonly notifications: readonly ParentVisibleNotification[];
  readonly updatedAt: string;
}

export interface ParentPortalState {
  readonly invitations: readonly ParentInvitation[];
  readonly activeParent: ParentAccount | null;
  readonly snapshotsByStudentUid: Readonly<Record<string, StudentProgressSnapshot>>;
}
