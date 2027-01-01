import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  CreateCourseBody,
  CreateCourseOfferingInput,
  CreateEnrolmentInput,
  ListCoursesQuery,
  ListOfferingsQuery,
  UpdateCourseBody,
  UpdateCourseOfferingInput,
} from './courses.schemas';

@Injectable()
export class CoursesService {
  constructor(private readonly prisma: PrismaService) {}

  // ---- Courses ----

  async listCourses(query: ListCoursesQuery) {
    const { page, pageSize, search, departmentId } = query;
    const where: Record<string, unknown> = { deletedAt: null };
    if (departmentId) where.departmentId = departmentId;
    if (search) {
      where.OR = [
        { code: { contains: search, mode: 'insensitive' } },
        { title: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [data, total] = await Promise.all([
      this.prisma.course.findMany({
        where,
        include: {
          department: { select: { id: true, name: true, code: true } },
          prerequisites: {
            where: { deletedAt: null },
            include: {
              prerequisite: { select: { id: true, code: true, title: true } },
            },
          },
        },
        orderBy: { code: 'asc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.course.count({ where }),
    ]);

    return { data, total, page, pageSize };
  }

  async getCourse(id: string) {
    const course = await this.prisma.course.findFirst({
      where: { id, deletedAt: null },
      include: {
        department: { select: { id: true, name: true, code: true } },
        prerequisites: {
          where: { deletedAt: null },
          include: {
            prerequisite: { select: { id: true, code: true, title: true } },
          },
        },
        offerings: {
          where: { deletedAt: null },
          include: {
            semester: {
              select: {
                id: true,
                semesterNumber: true,
                academicYear: { select: { id: true, yearLabel: true } },
              },
            },
            lecturer: {
              select: {
                id: true,
                staffNo: true,
                user: { select: { fullName: true } },
              },
            },
          },
        },
      },
    });
    if (!course) {
      throw new NotFoundException(`Course ${id} not found`);
    }
    return course;
  }

  async createCourse(input: CreateCourseBody) {
    const code = (input.code ?? input.courseCode)!;
    const dept = await this.prisma.department.findFirst({
      where: { id: input.departmentId, deletedAt: null },
      select: { id: true },
    });
    if (!dept) {
      throw new NotFoundException(`Department ${input.departmentId} not found`);
    }

    const dup = await this.prisma.course.findFirst({
      where: { code, deletedAt: null },
      select: { id: true },
    });
    if (dup) {
      throw new ConflictException(`Course code ${code} already exists`);
    }

    return this.prisma.course.create({
      data: {
        code,
        title: input.title,
        credits: input.credits,
        departmentId: input.departmentId,
      },
      include: {
        department: { select: { id: true, name: true, code: true } },
      },
    });
  }

  async updateCourse(id: string, input: UpdateCourseBody) {
    await this.getCourse(id);
    const code = input.code ?? input.courseCode;

    if (input.departmentId) {
      const dept = await this.prisma.department.findFirst({
        where: { id: input.departmentId, deletedAt: null },
        select: { id: true },
      });
      if (!dept) {
        throw new NotFoundException(`Department ${input.departmentId} not found`);
      }
    }

    if (code) {
      const dup = await this.prisma.course.findFirst({
        where: { code, deletedAt: null, id: { not: id } },
        select: { id: true },
      });
      if (dup) {
        throw new ConflictException(`Course code ${code} already exists`);
      }
    }

    return this.prisma.course.update({
      where: { id },
      data: {
        ...(code !== undefined ? { code } : {}),
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.credits !== undefined ? { credits: input.credits } : {}),
        ...(input.departmentId !== undefined
          ? { departmentId: input.departmentId }
          : {}),
      },
    });
  }

  async deleteCourse(id: string) {
    await this.getCourse(id);
    await this.prisma.course.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    return { deleted: true, id };
  }

  // ---- Prerequisites ----

  async addPrerequisite(courseId: string, prerequisiteId: string) {
    if (courseId === prerequisiteId) {
      throw new BadRequestException('A course cannot be a prerequisite of itself');
    }
    await this.getCourse(courseId);
    const prereq = await this.prisma.course.findFirst({
      where: { id: prerequisiteId, deletedAt: null },
      select: { id: true },
    });
    if (!prereq) {
      throw new NotFoundException(`Prerequisite course ${prerequisiteId} not found`);
    }

    const existing = await this.prisma.coursePrerequisite.findFirst({
      where: { courseId, prerequisiteId, deletedAt: null },
    });
    if (existing) {
      throw new ConflictException('Prerequisite already linked to this course');
    }

    return this.prisma.coursePrerequisite.create({
      data: { courseId, prerequisiteId },
      include: {
        prerequisite: { select: { id: true, code: true, title: true } },
      },
    });
  }

  async removePrerequisite(courseId: string, prerequisiteId: string) {
    const existing = await this.prisma.coursePrerequisite.findFirst({
      where: { courseId, prerequisiteId, deletedAt: null },
    });
    if (!existing) {
      throw new NotFoundException('Prerequisite link not found');
    }
    await this.prisma.coursePrerequisite.update({
      where: { id: existing.id },
      data: { deletedAt: new Date() },
    });
    return { deleted: true, id: existing.id };
  }

  // ---- Course Offerings ----

  async listOfferings(query: ListOfferingsQuery) {
    const { page, pageSize, courseId, semesterId, lecturerId } = query;
    const where: Record<string, unknown> = { deletedAt: null };
    if (courseId) where.courseId = courseId;
    if (semesterId) where.semesterId = semesterId;
    if (lecturerId) where.lecturerId = lecturerId;

    const [data, total] = await Promise.all([
      this.prisma.courseOffering.findMany({
        where,
        include: {
          course: { select: { id: true, code: true, title: true, credits: true } },
          semester: {
            select: {
              id: true,
              semesterNumber: true,
              academicYear: { select: { id: true, yearLabel: true } },
            },
          },
          lecturer: {
            select: {
              id: true,
              staffNo: true,
              user: { select: { fullName: true, email: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.courseOffering.count({ where }),
    ]);

    return { data, total, page, pageSize };
  }

  async getOffering(id: string) {
    const offering = await this.prisma.courseOffering.findFirst({
      where: { id, deletedAt: null },
      include: {
        course: { select: { id: true, code: true, title: true, credits: true } },
        semester: {
          select: {
            id: true,
            semesterNumber: true,
            academicYear: { select: { id: true, yearLabel: true } },
          },
        },
        lecturer: {
          select: {
            id: true,
            staffNo: true,
            user: { select: { fullName: true, email: true } },
          },
        },
      },
    });
    if (!offering) {
      throw new NotFoundException(`CourseOffering ${id} not found`);
    }
    return offering;
  }

  async createOffering(input: CreateCourseOfferingInput) {
    await this.getCourse(input.courseId);

    const semester = await this.prisma.semester.findFirst({
      where: { id: input.semesterId, deletedAt: null },
      select: { id: true },
    });
    if (!semester) {
      throw new NotFoundException(`Semester ${input.semesterId} not found`);
    }

    if (input.lecturerId) {
      const lecturer = await this.prisma.lecturer.findFirst({
        where: { id: input.lecturerId, deletedAt: null },
        select: { id: true },
      });
      if (!lecturer) {
        throw new NotFoundException(`Lecturer ${input.lecturerId} not found`);
      }
    }

    const dup = await this.prisma.courseOffering.findFirst({
      where: {
        courseId: input.courseId,
        semesterId: input.semesterId,
        deletedAt: null,
      },
    });
    if (dup) {
      throw new ConflictException(
        'Course offering already exists for this course and semester',
      );
    }

    return this.prisma.courseOffering.create({
      data: {
        courseId: input.courseId,
        semesterId: input.semesterId,
        lecturerId: input.lecturerId,
      },
    });
  }

  async updateOffering(id: string, input: UpdateCourseOfferingInput) {
    await this.getOffering(id);
    if (input.lecturerId) {
      const lecturer = await this.prisma.lecturer.findFirst({
        where: { id: input.lecturerId, deletedAt: null },
        select: { id: true },
      });
      if (!lecturer) {
        throw new NotFoundException(`Lecturer ${input.lecturerId} not found`);
      }
    }
    return this.prisma.courseOffering.update({
      where: { id },
      data: { lecturerId: input.lecturerId ?? null },
    });
  }

  async deleteOffering(id: string) {
    await this.getOffering(id);
    await this.prisma.courseOffering.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    return { deleted: true, id };
  }

  async enrolStudent(offeringId: string, input: CreateEnrolmentInput) {
    await this.getOffering(offeringId);
    const student = await this.prisma.student.findFirst({
      where: { id: input.studentId, deletedAt: null },
      select: { id: true },
    });
    if (!student) {
      throw new NotFoundException(`Student ${input.studentId} not found`);
    }

    const existing = await this.prisma.studentEnrollment.findFirst({
      where: {
        studentId: input.studentId,
        courseOfferingId: offeringId,
        deletedAt: null,
      },
    });
    if (existing) {
      throw new ConflictException('Student is already enrolled in this offering');
    }

    return this.prisma.studentEnrollment.create({
      data: {
        studentId: input.studentId,
        courseOfferingId: offeringId,
        status: input.status,
      },
    });
  }
}
