import { PrismaClient } from '@prisma/client';
import * as argon2 from 'argon2';

const prisma = new PrismaClient();

const ROLES = [
  { code: 'SUPER_ADMIN', name: 'Super Admin', description: 'Full system administrator' },
  { code: 'ADMIN', name: 'Admin', description: 'University system administrator' },
  { code: 'HEAD_OF_EXAMINATIONS', name: 'Head of Examinations', description: 'Head of Examinations office' },
  { code: 'EXAMINATION_OFFICER', name: 'Examination Officer', description: 'Examination operations officer' },
  { code: 'DEAN', name: 'Dean', description: 'Faculty Dean' },
  { code: 'HEAD_OF_DEPARTMENT', name: 'Head of Department', description: 'Department Head' },
  { code: 'LECTURER', name: 'Lecturer', description: 'Course lecturer' },
  { code: 'INTERNAL_EXAMINER', name: 'Internal Examiner', description: 'Internal paper/grade examiner' },
  { code: 'EXTERNAL_EXAMINER', name: 'External Examiner', description: 'External paper/grade examiner' },
  { code: 'INVIGILATOR', name: 'Invigilator', description: 'Exam hall invigilator' },
  { code: 'STUDENT', name: 'Student', description: 'Enrolled university student' },
  { code: 'FINANCE_OFFICER', name: 'Finance Officer', description: 'Finance reporting officer' },
  { code: 'ACADEMIC_OFFICER', name: 'Academic Officer', description: 'Academic registry officer' },
] as const;

const PERMISSIONS = [
  { code: 'auth.manage_users', description: 'Manage user accounts and role assignments' },
  { code: 'university.manage', description: 'Manage faculties, departments, programmes, and academic years' },
  { code: 'settings.manage', description: 'Manage system settings' },
  { code: 'student.read', description: 'View student profiles and records' },
  { code: 'student.write', description: 'Create and update student profiles' },
  { code: 'course.manage', description: 'Manage courses and course offerings' },
  { code: 'schedule.create', description: 'Create exam sessions and schedules' },
  { code: 'schedule.approve', description: 'Approve exam schedules' },
  { code: 'registration.create', description: 'Register for examinations' },
  { code: 'registration.approve', description: 'Approve or reject exam registrations' },
  { code: 'paper.submit', description: 'Submit question papers' },
  { code: 'paper.review', description: 'Review question papers' },
  { code: 'paper.approve', description: 'Approve question papers' },
  { code: 'paper.print_authorize', description: 'Authorise question paper printing' },
  { code: 'hall.allocate', description: 'Allocate exam halls and seating' },
  { code: 'conduct.record', description: 'Record exam attendance and incidents' },
  { code: 'marks.enter', description: 'Enter student marks' },
  { code: 'grade.verify', description: 'Verify grade sheets' },
  { code: 'grade.approve', description: 'Approve grade sheets' },
  { code: 'grade.correct', description: 'Issue grade corrections' },
  { code: 'result.publish', description: 'Publish semester results' },
  { code: 'appeal.review', description: 'Review result appeals' },
  { code: 'appeal.decide', description: 'Decide result appeals' },
  { code: 'transcript.issue', description: 'Issue official transcripts' },
  { code: 'report.view', description: 'View system reports' },
  { code: 'audit.view', description: 'View audit logs' },
] as const;

type AccessScope = 'full' | 'scoped' | 'assigned' | 'own';

const ROLE_PERMISSION_MATRIX: Record<string, Array<{ permission: string; scope: AccessScope }>> = {
  SUPER_ADMIN: [
    { permission: 'auth.manage_users', scope: 'full' },
    { permission: 'university.manage', scope: 'full' },
    { permission: 'settings.manage', scope: 'full' },
    { permission: 'student.read', scope: 'full' },
    { permission: 'student.write', scope: 'full' },
    { permission: 'course.manage', scope: 'full' },
    { permission: 'schedule.create', scope: 'full' },
    { permission: 'schedule.approve', scope: 'full' },
    { permission: 'registration.approve', scope: 'full' },
    { permission: 'paper.submit', scope: 'full' },
    { permission: 'paper.review', scope: 'full' },
    { permission: 'paper.approve', scope: 'full' },
    { permission: 'paper.print_authorize', scope: 'full' },
    { permission: 'hall.allocate', scope: 'full' },
    { permission: 'conduct.record', scope: 'full' },
    { permission: 'grade.verify', scope: 'full' },
    { permission: 'grade.approve', scope: 'full' },
    { permission: 'grade.correct', scope: 'full' },
    { permission: 'result.publish', scope: 'full' },
    { permission: 'appeal.review', scope: 'full' },
    { permission: 'appeal.decide', scope: 'full' },
    { permission: 'transcript.issue', scope: 'full' },
    { permission: 'report.view', scope: 'full' },
    { permission: 'audit.view', scope: 'full' },
  ],
  ADMIN: [
    { permission: 'auth.manage_users', scope: 'full' },
    { permission: 'university.manage', scope: 'full' },
    { permission: 'student.read', scope: 'full' },
    { permission: 'student.write', scope: 'full' },
    { permission: 'course.manage', scope: 'full' },
    { permission: 'schedule.create', scope: 'full' },
    { permission: 'report.view', scope: 'full' },
    { permission: 'audit.view', scope: 'full' },
  ],
  HEAD_OF_EXAMINATIONS: [
    { permission: 'student.read', scope: 'full' },
    { permission: 'schedule.approve', scope: 'full' },
    { permission: 'registration.approve', scope: 'full' },
    { permission: 'paper.submit', scope: 'full' },
    { permission: 'paper.review', scope: 'full' },
    { permission: 'paper.approve', scope: 'full' },
    { permission: 'paper.print_authorize', scope: 'full' },
    { permission: 'hall.allocate', scope: 'full' },
    { permission: 'conduct.record', scope: 'full' },
    { permission: 'grade.verify', scope: 'full' },
    { permission: 'grade.approve', scope: 'full' },
    { permission: 'grade.correct', scope: 'full' },
    { permission: 'result.publish', scope: 'full' },
    { permission: 'appeal.review', scope: 'full' },
    { permission: 'appeal.decide', scope: 'full' },
    { permission: 'transcript.issue', scope: 'full' },
    { permission: 'report.view', scope: 'full' },
  ],
  EXAMINATION_OFFICER: [
    { permission: 'student.read', scope: 'full' },
    { permission: 'schedule.create', scope: 'full' },
    { permission: 'registration.approve', scope: 'full' },
    { permission: 'paper.print_authorize', scope: 'full' },
    { permission: 'hall.allocate', scope: 'full' },
    { permission: 'conduct.record', scope: 'full' },
    { permission: 'transcript.issue', scope: 'full' },
    { permission: 'report.view', scope: 'full' },
  ],
  DEAN: [
    { permission: 'student.read', scope: 'scoped' },
    { permission: 'schedule.approve', scope: 'scoped' },
    { permission: 'registration.approve', scope: 'scoped' },
    { permission: 'paper.review', scope: 'scoped' },
    { permission: 'paper.approve', scope: 'scoped' },
    { permission: 'grade.verify', scope: 'scoped' },
    { permission: 'grade.approve', scope: 'scoped' },
    { permission: 'appeal.review', scope: 'scoped' },
    { permission: 'report.view', scope: 'scoped' },
  ],
  HEAD_OF_DEPARTMENT: [
    { permission: 'student.read', scope: 'scoped' },
    { permission: 'course.manage', scope: 'scoped' },
    { permission: 'paper.submit', scope: 'scoped' },
    { permission: 'paper.review', scope: 'scoped' },
    { permission: 'grade.verify', scope: 'scoped' },
    { permission: 'appeal.review', scope: 'scoped' },
    { permission: 'report.view', scope: 'scoped' },
  ],
  LECTURER: [
    { permission: 'student.read', scope: 'scoped' },
    { permission: 'paper.submit', scope: 'scoped' },
    { permission: 'marks.enter', scope: 'assigned' },
  ],
  INTERNAL_EXAMINER: [
    { permission: 'paper.review', scope: 'scoped' },
    { permission: 'grade.verify', scope: 'scoped' },
  ],
  EXTERNAL_EXAMINER: [
    { permission: 'paper.review', scope: 'assigned' },
    { permission: 'grade.verify', scope: 'assigned' },
  ],
  INVIGILATOR: [
    { permission: 'conduct.record', scope: 'assigned' },
  ],
  ACADEMIC_OFFICER: [
    { permission: 'student.read', scope: 'full' },
    { permission: 'student.write', scope: 'full' },
    { permission: 'course.manage', scope: 'full' },
    { permission: 'transcript.issue', scope: 'full' },
    { permission: 'report.view', scope: 'full' },
  ],
  STUDENT: [
    { permission: 'student.read', scope: 'own' },
    { permission: 'registration.create', scope: 'own' },
  ],
  FINANCE_OFFICER: [
    { permission: 'report.view', scope: 'full' },
  ],
};

async function findOrCreateUser(params: {
  email: string;
  password: string;
  fullName: string;
  mfaRequired?: boolean;
}) {
  const existing = await prisma.user.findFirst({
    where: { email: params.email.toLowerCase(), deletedAt: null },
  });
  if (existing) {
    return existing;
  }
  const passwordHash = await argon2.hash(params.password, { type: argon2.argon2id });
  return prisma.user.create({
    data: {
      email: params.email.toLowerCase(),
      passwordHash,
      fullName: params.fullName,
      mfaRequired: params.mfaRequired ?? false,
      status: 'active',
    },
  });
}

async function assignRole(userId: string, roleId: string, scopeType = 'university', scopeId: string | null = null) {
  const existing = await prisma.userRole.findFirst({
    where: { userId, roleId, scopeType, scopeId, deletedAt: null },
  });
  if (!existing) {
    await prisma.userRole.create({
      data: { userId, roleId, scopeType, scopeId },
    });
  }
}

async function main() {
  console.log('Seeding NSBM Exam & Grading ERP database...');

  // 1. Roles
  const roleMap = new Map<string, string>();
  for (const r of ROLES) {
    const role = await prisma.role.upsert({
      where: { code: r.code },
      update: { name: r.name, description: r.description },
      create: { code: r.code, name: r.name, description: r.description },
    });
    roleMap.set(r.code, role.id);
  }

  // 2. Permissions
  const permissionMap = new Map<string, string>();
  for (const p of PERMISSIONS) {
    const perm = await prisma.permission.upsert({
      where: { code: p.code },
      update: { description: p.description },
      create: { code: p.code, description: p.description },
    });
    permissionMap.set(p.code, perm.id);
  }

  // 3. Role-Permission Matrix
  for (const [roleCode, grants] of Object.entries(ROLE_PERMISSION_MATRIX)) {
    const roleId = roleMap.get(roleCode);
    if (!roleId) continue;
    for (const grant of grants) {
      const permissionId = permissionMap.get(grant.permission);
      if (!permissionId) continue;
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId, permissionId } },
        update: { accessScope: grant.scope },
        create: { roleId, permissionId, accessScope: grant.scope },
      });
    }
  }

  // 4. Sample Academic Structure
  let faculty = await prisma.faculty.findFirst({
    where: { code: 'FOC', deletedAt: null },
  });
  if (!faculty) {
    faculty = await prisma.faculty.create({
      data: { name: 'Faculty of Computing', code: 'FOC' },
    });
  }

  let department = await prisma.department.findFirst({
    where: { code: 'SE', deletedAt: null },
  });
  if (!department) {
    department = await prisma.department.create({
      data: {
        facultyId: faculty.id,
        name: 'Department of Software Engineering',
        code: 'SE',
      },
    });
  }

  let programme = await prisma.programme.findFirst({
    where: { code: 'BSC-SE', deletedAt: null },
  });
  if (!programme) {
    programme = await prisma.programme.create({
      data: {
        departmentId: department.id,
        name: 'BSc (Hons) in Software Engineering',
        code: 'BSC-SE',
        degreeType: 'BSc',
      },
    });
  }

  const academicYear = await prisma.academicYear.upsert({
    where: { yearLabel: '2026/2027' },
    update: {},
    create: {
      yearLabel: '2026/2027',
      startDate: new Date('2026-09-01T00:00:00.000Z'),
      endDate: new Date('2027-08-31T00:00:00.000Z'),
    },
  });

  await prisma.semester.upsert({
    where: {
      academicYearId_semesterNumber: {
        academicYearId: academicYear.id,
        semesterNumber: 1,
      },
    },
    update: {},
    create: {
      academicYearId: academicYear.id,
      semesterNumber: 1,
      startDate: new Date('2026-09-01T00:00:00.000Z'),
      endDate: new Date('2027-01-31T00:00:00.000Z'),
    },
  });

  await prisma.semester.upsert({
    where: {
      academicYearId_semesterNumber: {
        academicYearId: academicYear.id,
        semesterNumber: 2,
      },
    },
    update: {},
    create: {
      academicYearId: academicYear.id,
      semesterNumber: 2,
      startDate: new Date('2027-02-01T00:00:00.000Z'),
      endDate: new Date('2027-06-30T00:00:00.000Z'),
    },
  });

  // 5. Users & Role Assignments
  const superAdmin = await findOrCreateUser({
    email: 'admin@nsbm.ac.lk',
    password: 'Admin@123456!',
    fullName: 'System Super Admin',
    mfaRequired: true,
  });
  await assignRole(superAdmin.id, roleMap.get('SUPER_ADMIN')!);

  const hoe = await findOrCreateUser({
    email: 'hoe@nsbm.ac.lk',
    password: 'Hoe@123456!',
    fullName: 'Head of Examinations',
    mfaRequired: true,
  });
  await assignRole(hoe.id, roleMap.get('HEAD_OF_EXAMINATIONS')!);

  const examOfficer = await findOrCreateUser({
    email: 'exam.officer@nsbm.ac.lk',
    password: 'Officer@123456!',
    fullName: 'Sample Examination Officer',
  });
  await assignRole(examOfficer.id, roleMap.get('EXAMINATION_OFFICER')!);

  const lecturerUser = await findOrCreateUser({
    email: 'lecturer@nsbm.ac.lk',
    password: 'Lecturer@123456!',
    fullName: 'Dr. Sample Lecturer',
  });
  await assignRole(lecturerUser.id, roleMap.get('LECTURER')!, 'department', department.id);

  const existingLecturer = await prisma.lecturer.findFirst({
    where: { userId: lecturerUser.id, deletedAt: null },
  });
  if (!existingLecturer) {
    await prisma.lecturer.create({
      data: {
        userId: lecturerUser.id,
        staffNo: 'LEC-001',
        departmentId: department.id,
      },
    });
  }

  const studentUser = await findOrCreateUser({
    email: 'student@nsbm.ac.lk',
    password: 'Student@123456!',
    fullName: 'Sample Student',
  });
  await assignRole(studentUser.id, roleMap.get('STUDENT')!, 'programme', programme.id);

  const existingStudent = await prisma.student.findFirst({
    where: { userId: studentUser.id, deletedAt: null },
  });
  if (!existingStudent) {
    await prisma.student.create({
      data: {
        userId: studentUser.id,
        registrationNo: 'NSBM-SE-2026-001',
        programmeId: programme.id,
        currentYear: 1,
        status: 'active',
      },
    });
  }

  // 6. Standard 4.00 GPA GradeScale
  const gradeScale = await prisma.gradeScale.upsert({
    where: {
      name_versionNo: {
        name: 'Standard 4.00 GPA',
        versionNo: 1,
      },
    },
    update: {},
    create: {
      name: 'Standard 4.00 GPA',
      versionNo: 1,
      validFrom: new Date('2026-01-01T00:00:00.000Z'),
      createdBy: superAdmin.id,
    },
  });

  const gradeEntries = [
    { gradeLetter: 'A+', minMark: 85.0, maxMark: 100.0, gradePoints: 4.0 },
    { gradeLetter: 'A', minMark: 75.0, maxMark: 84.99, gradePoints: 4.0 },
    { gradeLetter: 'A-', minMark: 70.0, maxMark: 74.99, gradePoints: 3.7 },
    { gradeLetter: 'B+', minMark: 65.0, maxMark: 69.99, gradePoints: 3.3 },
    { gradeLetter: 'B', minMark: 60.0, maxMark: 64.99, gradePoints: 3.0 },
    { gradeLetter: 'B-', minMark: 55.0, maxMark: 59.99, gradePoints: 2.7 },
    { gradeLetter: 'C+', minMark: 50.0, maxMark: 54.99, gradePoints: 2.3 },
    { gradeLetter: 'C', minMark: 45.0, maxMark: 49.99, gradePoints: 2.0 },
    { gradeLetter: 'C-', minMark: 40.0, maxMark: 44.99, gradePoints: 1.7 },
    { gradeLetter: 'F', minMark: 0.0, maxMark: 39.99, gradePoints: 0.0 },
  ];

  for (const entry of gradeEntries) {
    await prisma.gradeScaleEntry.upsert({
      where: {
        gradeScaleId_gradeLetter: {
          gradeScaleId: gradeScale.id,
          gradeLetter: entry.gradeLetter,
        },
      },
      update: {
        minMark: entry.minMark,
        maxMark: entry.maxMark,
        gradePoints: entry.gradePoints,
      },
      create: {
        gradeScaleId: gradeScale.id,
        gradeLetter: entry.gradeLetter,
        minMark: entry.minMark,
        maxMark: entry.maxMark,
        gradePoints: entry.gradePoints,
      },
    });
  }

  // 7. Default System Settings
  const defaultSettings: Array<{ key: string; value: number }> = [
    { key: 'attendance.minimum_percent', value: 75 },
    { key: 'appeal.deadline_days', value: 14 },
    { key: 'session.idle_minutes', value: 30 },
    { key: 'login.max_attempts', value: 5 },
    { key: 'login.lock_minutes', value: 15 },
  ];

  for (const s of defaultSettings) {
    const existing = await prisma.systemSetting.findFirst({
      where: { key: s.key, deletedAt: null },
      orderBy: { effectiveFrom: 'desc' },
    });
    if (!existing) {
      await prisma.systemSetting.create({
        data: {
          key: s.key,
          value: s.value,
          updatedBy: superAdmin.id,
        },
      });
    }
  }

  console.log('Seed completed successfully.');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
