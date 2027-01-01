jest.mock(
  '../src/prisma/prisma.service',
  () => ({
    PrismaService: class PrismaService {},
  }),
  { virtual: true },
);

import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { z } from 'zod';
import { AuditService } from '../src/modules/audit/audit.service';
import { CoursesService } from '../src/modules/courses/courses.service';
import { LecturersService } from '../src/modules/lecturers/lecturers.service';
import { SettingsService } from '../src/modules/settings/settings.service';
import { StudentsService } from '../src/modules/students/students.service';
import { UniversityService } from '../src/modules/university/university.service';
import { UsersService } from '../src/modules/users/users.service';
import { ZodValidationPipe } from '../src/modules/users/zod-validation.pipe';

const UUID_1 = '11111111-1111-4111-8111-111111111111';
const UUID_2 = '22222222-2222-4222-8222-222222222222';
const UUID_3 = '33333333-3333-4333-8333-333333333333';

function createMockPrisma() {
  const prisma: Record<string, any> = {
    user: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUniqueOrThrow: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    role: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
    },
    userRole: {
      findFirst: jest.fn(),
      create: jest.fn(),
      createMany: jest.fn(),
      deleteMany: jest.fn(),
      update: jest.fn(),
    },
    faculty: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    department: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    programme: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    academicYear: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    semester: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    student: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    lecturer: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    course: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    coursePrerequisite: {
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    courseOffering: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    studentEnrollment: {
      findFirst: jest.fn(),
      create: jest.fn(),
    },
    auditLog: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      count: jest.fn(),
    },
    systemSetting: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    gradeScale: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    gradeScaleEntry: {
      deleteMany: jest.fn(),
      createMany: jest.fn(),
    },
  };
  prisma.$transaction = jest.fn((fn: (tx: any) => any) => fn(prisma));
  return prisma;
}

describe('Phase 1 Domain Modules', () => {
  describe('ZodValidationPipe', () => {
    const pipe = new ZodValidationPipe(
      z.object({ email: z.string().email(), age: z.number().int().min(1) }),
    );

    it('returns parsed data on valid input', () => {
      expect(pipe.transform({ email: 'a@nsbm.ac.lk', age: 20 })).toEqual({
        email: 'a@nsbm.ac.lk',
        age: 20,
      });
    });

    it('throws BadRequestException with fields map on invalid input', () => {
      try {
        pipe.transform({ email: 'bad', age: 0 });
        fail('Expected BadRequestException');
      } catch (err) {
        expect(err).toBeInstanceOf(BadRequestException);
        const res = (err as BadRequestException).getResponse() as any;
        expect(res.fields).toHaveProperty('email');
        expect(res.fields).toHaveProperty('age');
      }
    });
  });

  describe('UsersService', () => {
    it('creates a user with hashed password and rejects duplicate email', async () => {
      const prisma = createMockPrisma();
      const service = new UsersService(prisma as any);

      prisma.user.findFirst.mockResolvedValueOnce(null);
      prisma.user.create.mockResolvedValueOnce({ id: UUID_1 });
      prisma.user.findUniqueOrThrow.mockResolvedValueOnce({
        id: UUID_1,
        email: 'test@nsbm.ac.lk',
        fullName: 'Test User',
        userRoles: [],
      });

      const created = await service.createUser({
        email: 'TEST@nsbm.ac.lk',
        password: 'StrongPassword123!',
        fullName: 'Test User',
      });
      expect(created.email).toBe('test@nsbm.ac.lk');
      expect(prisma.user.create.mock.calls[0][0].data.passwordHash).not.toBe(
        'StrongPassword123!',
      );

      prisma.user.findFirst.mockResolvedValueOnce({ id: UUID_1 });
      await expect(
        service.createUser({
          email: 'test@nsbm.ac.lk',
          password: 'StrongPassword123!',
          fullName: 'Test User',
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('requires scopeId for non-university role assignments', async () => {
      const prisma = createMockPrisma();
      const service = new UsersService(prisma as any);
      prisma.user.findFirst.mockResolvedValueOnce({ id: UUID_1 });
      prisma.role.findMany.mockResolvedValueOnce([
        { id: UUID_2, code: 'DEAN' },
      ]);

      await expect(
        service.assignUserRole(UUID_1, {
          role: 'DEAN',
          scopeType: 'faculty',
          scopeId: null,
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('UniversityService', () => {
    it('rejects academic years where startDate >= endDate', async () => {
      const prisma = createMockPrisma();
      const service = new UniversityService(prisma as any);

      await expect(
        service.createAcademicYear({
          yearLabel: '2027/2028',
          startDate: '2027-09-01',
          endDate: '2027-01-01',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('soft-deletes a faculty', async () => {
      const prisma = createMockPrisma();
      const service = new UniversityService(prisma as any);
      prisma.faculty.findFirst.mockResolvedValueOnce({ id: UUID_1 });
      prisma.faculty.update.mockResolvedValueOnce({ id: UUID_1 });

      const res = await service.deleteFaculty(UUID_1);
      expect(res).toEqual({ deleted: true, id: UUID_1 });
      expect(prisma.faculty.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: UUID_1 },
          data: expect.objectContaining({ deletedAt: expect.any(Date) }),
        }),
      );
    });
  });

  describe('StudentsService', () => {
    it('bulkImport creates valid rows and reports per-row errors', async () => {
      const prisma = createMockPrisma();
      const service = new StudentsService(prisma as any);

      // Row 1 succeeds
      prisma.programme.findFirst.mockResolvedValueOnce({ id: UUID_1 });
      prisma.student.findFirst.mockResolvedValueOnce(null);
      prisma.user.findFirst.mockResolvedValueOnce(null);
      prisma.user.create.mockResolvedValueOnce({ id: UUID_2 });
      prisma.role.findFirst.mockResolvedValueOnce({ id: UUID_3 });
      prisma.student.create.mockResolvedValueOnce({
        id: UUID_2,
        registrationNo: 'NSBM/2027/001',
      });

      // Row 2 fails due to duplicate registrationNo
      prisma.programme.findFirst.mockResolvedValueOnce({ id: UUID_1 });
      prisma.student.findFirst.mockResolvedValueOnce({ id: UUID_2 });

      const result = await service.bulkImport({
        students: [
          {
            email: 's1@nsbm.ac.lk',
            fullName: 'Student One',
            registrationNo: 'NSBM/2027/001',
            programmeId: UUID_1,
            currentYear: 1,
            status: 'active',
          },
          {
            email: 's2@nsbm.ac.lk',
            fullName: 'Student Two',
            registrationNo: 'NSBM/2027/001',
            programmeId: UUID_1,
            currentYear: 1,
            status: 'active',
          },
        ],
      });

      expect(result.createdCount).toBe(1);
      expect(result.errorCount).toBe(1);
      expect(result.errors[0].index).toBe(1);
    });
  });

  describe('LecturersService', () => {
    it('throws NotFoundException when lecturer does not exist', async () => {
      const prisma = createMockPrisma();
      const service = new LecturersService(prisma as any);
      prisma.lecturer.findFirst.mockResolvedValueOnce(null);

      await expect(service.getLecturer(UUID_1)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('CoursesService', () => {
    it('prevents self-prerequisite and creates courses using courseCode', async () => {
      const prisma = createMockPrisma();
      const service = new CoursesService(prisma as any);

      await expect(service.addPrerequisite(UUID_1, UUID_1)).rejects.toThrow(
        BadRequestException,
      );

      prisma.department.findFirst.mockResolvedValueOnce({ id: UUID_1 });
      prisma.course.findFirst.mockResolvedValueOnce(null);
      prisma.course.create.mockResolvedValueOnce({
        id: UUID_2,
        code: 'CS101',
        title: 'Intro to CS',
      });

      const course = await service.createCourse({
        courseCode: 'CS101',
        title: 'Intro to CS',
        credits: 3,
        departmentId: UUID_1,
      });
      expect(course.code).toBe('CS101');
    });
  });

  describe('AuditService', () => {
    it('lists audit logs with pagination and filters', async () => {
      const prisma = createMockPrisma();
      const service = new AuditService(prisma as any);
      prisma.auditLog.findMany.mockResolvedValueOnce([{ id: UUID_1 }]);
      prisma.auditLog.count.mockResolvedValueOnce(1);

      const res = await service.listAuditLogs({
        page: 1,
        pageSize: 25,
        entityType: 'Student',
      });
      expect(res).toEqual({
        data: [{ id: UUID_1 }],
        total: 1,
        page: 1,
        pageSize: 25,
      });
    });
  });

  describe('SettingsService', () => {
    it('rejects grade scales with overlapping mark ranges', async () => {
      const prisma = createMockPrisma();
      const service = new SettingsService(prisma as any);

      await expect(
        service.createGradeScale(
          {
            name: 'Standard 4.0',
            versionNo: 1,
            validFrom: '2027-01-01',
            entries: [
              { gradeLetter: 'A', minMark: 70, maxMark: 100, gradePoints: 4.0 },
              { gradeLetter: 'B', minMark: 60, maxMark: 75, gradePoints: 3.0 },
            ],
          },
          UUID_1,
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
