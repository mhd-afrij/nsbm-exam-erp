// Permission codes are checked by the API on every request. Add new codes here first.
export const PERMISSIONS = {
  // Phase 1: Users & Auth
  AUTH_MANAGE_USERS: 'auth.manage_users',
  USERS_READ: 'users.read',
  USERS_WRITE: 'users.write',
  USERS_MANAGE_ROLES: 'users.manage_roles',

  // Phase 1: University Structure
  UNIVERSITY_READ: 'university.read',
  UNIVERSITY_WRITE: 'university.write',
  UNIVERSITY_MANAGE: 'university.manage',

  // Phase 1: Students & Lecturers
  STUDENTS_READ: 'students.read',
  STUDENTS_WRITE: 'students.write',
  STUDENT_READ: 'student.read',
  STUDENT_WRITE: 'student.write',
  LECTURERS_READ: 'lecturers.read',
  LECTURERS_WRITE: 'lecturers.write',

  // Phase 1: Courses
  COURSES_READ: 'courses.read',
  COURSES_WRITE: 'courses.write',
  COURSES_MANAGE: 'courses.manage',
  COURSE_MANAGE: 'course.manage',

  // Phase 2+: Scheduling & Registration
  SCHEDULE_CREATE: 'schedule.create',
  SCHEDULE_APPROVE: 'schedule.approve',
  REGISTRATION_CREATE: 'registration.create',
  REGISTRATION_APPROVE: 'registration.approve',

  // Phase 3+: Papers, Halls & Conduct
  PAPER_SUBMIT: 'paper.submit',
  PAPER_REVIEW: 'paper.review',
  PAPER_APPROVE: 'paper.approve',
  PAPER_PRINT_AUTHORIZE: 'paper.print_authorize',
  HALL_ALLOCATE: 'hall.allocate',
  CONDUCT_RECORD: 'conduct.record',

  // Phase 4+: Grading, Results & Appeals
  MARKS_ENTER: 'marks.enter',
  GRADE_VERIFY: 'grade.verify',
  GRADE_APPROVE: 'grade.approve',
  GRADE_CORRECT: 'grade.correct',
  RESULT_PUBLISH: 'result.publish',
  APPEAL_REVIEW: 'appeal.review',
  APPEAL_DECIDE: 'appeal.decide',

  // Phase 5+: Documents, Reports, Audit & Settings
  TRANSCRIPT_ISSUE: 'transcript.issue',
  REPORT_VIEW: 'report.view',
  AUDIT_READ: 'audit.read',
  AUDIT_VIEW: 'audit.view',
  SETTINGS_READ: 'settings.read',
  SETTINGS_MANAGE: 'settings.manage',
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];
export const ALL_PERMISSIONS: readonly Permission[] = Object.values(PERMISSIONS);
