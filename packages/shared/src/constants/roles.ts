// Roles from the master prompt, section 3. Scope types: university, faculty, department, programme.
export const ROLES = [
  'SUPER_ADMIN',
  'ADMIN',
  'HEAD_OF_EXAMINATIONS',
  'EXAMINATION_OFFICER',
  'DEAN',
  'HEAD_OF_DEPARTMENT',
  'LECTURER',
  'INTERNAL_EXAMINER',
  'EXTERNAL_EXAMINER',
  'INVIGILATOR',
  'STUDENT',
  'FINANCE_OFFICER',
  'ACADEMIC_OFFICER',
] as const;
export type Role = (typeof ROLES)[number];

export const MFA_REQUIRED_ROLES: readonly Role[] = [
  'SUPER_ADMIN',
  'HEAD_OF_EXAMINATIONS',
] as const;

export const SCOPE_TYPES = ['university', 'faculty', 'department', 'programme'] as const;
export type ScopeType = (typeof SCOPE_TYPES)[number];
