export type AdminDashboardSection =
  | 'overview'
  | 'users'
  | 'courses'
  | 'analytics'
  | 'ai_agents';

export type AdminUserStatus = 'active' | 'onboarding' | 'inactive';

export type AdminCourseStatus = 'active' | 'draft' | 'archived';

export type AdminAgentStatus = 'healthy' | 'degraded' | 'offline';

export interface AdminOverviewStats {
  readonly totalRegisteredUsers: number;
  readonly activeUsers7d: number;
  readonly onboardingCompletionRate: number;
  readonly totalCourses: number;
  readonly activeEnrollments: number;
  readonly lessonsCompleted7d: number;
  readonly aiRequestsToday: number;
  readonly averageResponseTimeMs: number;
}

export interface AdminActivityEvent {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly timestampLabel: string;
  readonly category: 'user' | 'course' | 'ai' | 'system';
}

export interface AdminOverviewData {
  readonly stats: AdminOverviewStats;
  readonly recentActivity: readonly AdminActivityEvent[];
}

export interface AdminUserRecord {
  readonly id: string;
  readonly fullName: string;
  readonly email: string;
  readonly emirate: string;
  readonly educationLevel: string;
  readonly targetCareer: string;
  readonly status: AdminUserStatus;
  readonly enrolledCoursesCount: number;
  readonly completedLessonsCount: number;
  readonly skillsCount: number;
  readonly profileCompleteness: number;
  readonly joinedDate: string;
  readonly lastActiveLabel: string;
}

export interface AdminCourseRecord {
  readonly id: string;
  readonly title: string;
  readonly category: string;
  readonly level: 'beginner' | 'intermediate' | 'advanced';
  readonly status: AdminCourseStatus;
  readonly enrolledStudents: number;
  readonly activeThisWeek: number;
  readonly completionRate: number;
  readonly totalModules: number;
  readonly totalLessons: number;
  readonly averageStudyHoursPerWeek: number;
}

export interface AdminChartPoint {
  readonly label: string;
  readonly value: number;
  readonly secondaryLabel?: string;
}

export interface AdminCohortMetric {
  readonly id: string;
  readonly title: string;
  readonly valueLabel: string;
  readonly percentage: number;
  readonly tone: 'primary' | 'violet' | 'success' | 'warning';
}

export interface AdminAnalyticsData {
  readonly weeklyActiveLearners: readonly AdminChartPoint[];
  readonly careerTrackDistribution: readonly AdminChartPoint[];
  readonly engagementMetrics: readonly AdminCohortMetric[];
  readonly averageSessionMinutes: number;
  readonly weeklyRetentionRate: number;
  readonly interviewCompletionRate: number;
}

export interface AdminAiAgentRecord {
  readonly id: string;
  readonly name: string;
  readonly domain: string;
  readonly status: AdminAgentStatus;
  readonly requests24h: number;
  readonly successRate: number;
  readonly avgLatencyMs: number;
  readonly activeSessions: number;
}

export interface AdminAgentLogEntry {
  readonly id: string;
  readonly agentName: string;
  readonly summary: string;
  readonly status: 'success' | 'warning' | 'error';
  readonly latencyMs: number;
  readonly timestampLabel: string;
}

export interface AdminAiMonitoringData {
  readonly agents: readonly AdminAiAgentRecord[];
  readonly recentLogs: readonly AdminAgentLogEntry[];
}

export interface AdminDashboardPreviewBundle {
  readonly overview: AdminOverviewData;
  readonly users: readonly AdminUserRecord[];
  readonly courses: readonly AdminCourseRecord[];
  readonly analytics: AdminAnalyticsData;
  readonly aiMonitoring: AdminAiMonitoringData;
}
