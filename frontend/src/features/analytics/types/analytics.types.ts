export interface DashboardFilterState {
  academicYearId?: string;
  semesterId?: string;
  facultyId?: string;
  departmentId?: string;
  programmeId?: string;
  courseId?: string;
  batch?: string;
  examType?: string;
  dateFrom?: string;
  dateTo?: string;
  gradeCategory?: string;
  registrationStatus?: string;
  appealStatus?: string;
  roleView?: string;
}

export interface DashboardFilterOptions {
  academicYears: Array<{ id: string; yearLabel: string }>;
  semesters: Array<{
    id: string;
    label: string;
    academicYearId: string;
    semesterNumber: number;
  }>;
  faculties: Array<{ id: string; name: string; code: string }>;
  departments: Array<{ id: string; name: string; code: string; facultyId: string }>;
  programmes: Array<{
    id: string;
    name: string;
    code: string;
    degreeType: string;
    departmentId: string;
  }>;
  courses: Array<{ id: string; code: string; title: string; departmentId: string }>;
  examTypes: string[];
  gradeCategories: string[];
  registrationStatuses: string[];
  appealStatuses: string[];
}

export interface DashboardKpis {
  totalStudents: number;
  registeredStudents: number;
  eligibleStudents: number;
  ineligibleStudents: number;
  upcomingExams: number;
  completedExams: number;
  pendingRegistrations: number;
  papersPendingApproval: number;
  pendingGradeSheets: number;
  approvedGrades: number;
  publishedResults: number;
  pendingAppeals: number;
  avgGpa: number;
  avgCgpa: number;
  passRate: number;
  attendanceRate: number;
  hallUtilizationRate: number;
}

export type DrillDownMetric =
  | 'students'
  | 'registrations'
  | 'exams'
  | 'papers'
  | 'grades'
  | 'appeals'
  | 'halls';

export interface DashboardAnalyticsResponse {
  activeRole: string;
  kpis: DashboardKpis;
  gradeDistribution: Array<{
    grade: string;
    count: number;
    percentage: number;
    gpaPoints: number;
  }>;
  facultyPerformance: Array<{
    facultyId: string;
    facultyName: string;
    code: string;
    resultsCount: number;
    avgGpa: number;
    passRate: number;
    attendanceRate: number;
  }>;
  departmentPerformance: Array<{
    departmentId: string;
    departmentName: string;
    facultyId: string;
    rowsCount: number;
    avgMark: number;
    passRate: number;
  }>;
  semesterTrends: Array<{
    semester: string;
    avgGpa: number;
    exams: number;
    records: number;
  }>;
  registrationFunnel: Array<{ stage: string; count: number }>;
  paperPipeline: Array<{ status: string; count: number }>;
  gradePipeline: Array<{ status: string; count: number }>;
  hallUtilization: Array<{
    hallId: string;
    hallName: string;
    building: string;
    capacity: number;
    allocated: number;
    utilizationPercent: number;
  }>;
  attendanceVsMarks: Array<{
    courseCode: string;
    attendanceRate: number;
    avgMark: number;
    passRate: number;
    students: number;
  }>;
  appealsSummary: Array<{ status: string; count: number }>;
  avgResolutionHours: number;
  upcomingExams: Array<{
    id: string;
    courseCode: string;
    courseTitle: string;
    examType: string;
    startsAt: string;
    endsAt: string;
    status: string;
    registeredCount: number;
    halls: string[];
  }>;
  activityTimeline: Array<{
    id: string;
    action: string;
    entityType: string;
    actorName: string;
    createdAt: string;
  }>;
  alerts: Array<{
    id: string;
    severity: 'critical' | 'warning' | 'info';
    title: string;
    detail: string;
    metric: DrillDownMetric;
  }>;
  systemHealth: {
    database: string;
    activeUsers: number;
    totalAuditLogs: number;
    lastUpdated: string;
  };
  dataMeta: {
    mode: 'actual' | 'calculated';
    recordsAnalyzed: number;
  };
}

export interface DrillDownResponse {
  metric: DrillDownMetric;
  items: Array<Record<string, unknown>>;
  total: number;
  page: number;
  pageSize: number;
}

export interface SavedDashboardView {
  id: string;
  name: string;
  filters: DashboardFilterState;
  roleView?: string;
  createdAt: string;
}
