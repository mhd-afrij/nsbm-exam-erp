import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  CreateAcademicYearInput,
  CreateDepartmentInput,
  CreateFacultyInput,
  CreateProgrammeInput,
  CreateSemesterInput,
  ListDepartmentsQuery,
  ListProgrammesQuery,
  ListSemestersQuery,
  ListUniversityQuery,
  UpdateAcademicYearInput,
  UpdateDepartmentInput,
  UpdateFacultyInput,
  UpdateProgrammeInput,
  UpdateSemesterInput,
} from './university.schemas';

@Injectable()
export class UniversityService {
  constructor(private readonly prisma: PrismaService) {}

  private assertDateRange(startDate: Date, endDate: Date) {
    if (startDate >= endDate) {
      throw new BadRequestException('startDate must be strictly before endDate');
    }
  }

  private ensureFound<T>(record: T | null, label: string, id: string): T {
    if (!record) {
      throw new NotFoundException(`${label} ${id} not found`);
    }
    return record;
  }

  // ---- Faculties ----

  async listFaculties(query: ListUniversityQuery) {
    const { page, pageSize, search } = query;
    const where: Record<string, unknown> = { deletedAt: null };
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { code: { contains: search, mode: 'insensitive' } },
      ];
    }
    const [data, total] = await Promise.all([
      this.prisma.faculty.findMany({
        where,
        orderBy: { name: 'asc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.faculty.count({ where }),
    ]);
    return { data, total, page, pageSize };
  }

  async getFaculty(id: string) {
    const faculty = await this.prisma.faculty.findFirst({
      where: { id, deletedAt: null },
      include: { departments: { where: { deletedAt: null } } },
    });
    return this.ensureFound(faculty, 'Faculty', id);
  }

  async createFaculty(input: CreateFacultyInput) {
    const dup = await this.prisma.faculty.findFirst({
      where: { code: input.code, deletedAt: null },
    });
    if (dup) {
      throw new ConflictException(`Faculty code ${input.code} already exists`);
    }
    return this.prisma.faculty.create({ data: input });
  }

  async updateFaculty(id: string, input: UpdateFacultyInput) {
    await this.getFaculty(id);
    if (input.code) {
      const dup = await this.prisma.faculty.findFirst({
        where: { code: input.code, deletedAt: null, id: { not: id } },
      });
      if (dup) {
        throw new ConflictException(`Faculty code ${input.code} already exists`);
      }
    }
    return this.prisma.faculty.update({ where: { id }, data: input });
  }

  async deleteFaculty(id: string) {
    await this.getFaculty(id);
    await this.prisma.faculty.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    return { deleted: true, id };
  }

  // ---- Departments ----

  async listDepartments(query: ListDepartmentsQuery) {
    const { page, pageSize, search, facultyId } = query;
    const where: Record<string, unknown> = { deletedAt: null };
    if (facultyId) where.facultyId = facultyId;
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { code: { contains: search, mode: 'insensitive' } },
      ];
    }
    const [data, total] = await Promise.all([
      this.prisma.department.findMany({
        where,
        include: { faculty: { select: { id: true, name: true, code: true } } },
        orderBy: { name: 'asc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.department.count({ where }),
    ]);
    return { data, total, page, pageSize };
  }

  async getDepartment(id: string) {
    const dept = await this.prisma.department.findFirst({
      where: { id, deletedAt: null },
      include: {
        faculty: { select: { id: true, name: true, code: true } },
        programmes: { where: { deletedAt: null } },
      },
    });
    return this.ensureFound(dept, 'Department', id);
  }

  async createDepartment(input: CreateDepartmentInput) {
    await this.getFaculty(input.facultyId);
    const dup = await this.prisma.department.findFirst({
      where: { code: input.code, deletedAt: null },
    });
    if (dup) {
      throw new ConflictException(`Department code ${input.code} already exists`);
    }
    return this.prisma.department.create({ data: input });
  }

  async updateDepartment(id: string, input: UpdateDepartmentInput) {
    await this.getDepartment(id);
    if (input.facultyId) await this.getFaculty(input.facultyId);
    if (input.code) {
      const dup = await this.prisma.department.findFirst({
        where: { code: input.code, deletedAt: null, id: { not: id } },
      });
      if (dup) {
        throw new ConflictException(`Department code ${input.code} already exists`);
      }
    }
    return this.prisma.department.update({ where: { id }, data: input });
  }

  async deleteDepartment(id: string) {
    await this.getDepartment(id);
    await this.prisma.department.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    return { deleted: true, id };
  }

  // ---- Programmes ----

  async listProgrammes(query: ListProgrammesQuery) {
    const { page, pageSize, search, departmentId } = query;
    const where: Record<string, unknown> = { deletedAt: null };
    if (departmentId) where.departmentId = departmentId;
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { code: { contains: search, mode: 'insensitive' } },
      ];
    }
    const [data, total] = await Promise.all([
      this.prisma.programme.findMany({
        where,
        include: {
          department: {
            select: {
              id: true,
              name: true,
              code: true,
              faculty: { select: { id: true, name: true, code: true } },
            },
          },
        },
        orderBy: { name: 'asc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.programme.count({ where }),
    ]);
    return { data, total, page, pageSize };
  }

  async getProgramme(id: string) {
    const prog = await this.prisma.programme.findFirst({
      where: { id, deletedAt: null },
      include: {
        department: {
          select: {
            id: true,
            name: true,
            code: true,
            faculty: { select: { id: true, name: true, code: true } },
          },
        },
      },
    });
    return this.ensureFound(prog, 'Programme', id);
  }

  async createProgramme(input: CreateProgrammeInput) {
    await this.getDepartment(input.departmentId);
    const dup = await this.prisma.programme.findFirst({
      where: { code: input.code, deletedAt: null },
    });
    if (dup) {
      throw new ConflictException(`Programme code ${input.code} already exists`);
    }
    return this.prisma.programme.create({ data: input });
  }

  async updateProgramme(id: string, input: UpdateProgrammeInput) {
    await this.getProgramme(id);
    if (input.departmentId) await this.getDepartment(input.departmentId);
    if (input.code) {
      const dup = await this.prisma.programme.findFirst({
        where: { code: input.code, deletedAt: null, id: { not: id } },
      });
      if (dup) {
        throw new ConflictException(`Programme code ${input.code} already exists`);
      }
    }
    return this.prisma.programme.update({ where: { id }, data: input });
  }

  async deleteProgramme(id: string) {
    await this.getProgramme(id);
    await this.prisma.programme.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    return { deleted: true, id };
  }

  // ---- Academic Years ----

  async listAcademicYears(query: ListUniversityQuery) {
    const { page, pageSize, search } = query;
    const where: Record<string, unknown> = { deletedAt: null };
    if (search) {
      where.yearLabel = { contains: search, mode: 'insensitive' };
    }
    const [data, total] = await Promise.all([
      this.prisma.academicYear.findMany({
        where,
        include: { semesters: { where: { deletedAt: null }, orderBy: { semesterNumber: 'asc' } } },
        orderBy: { startDate: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.academicYear.count({ where }),
    ]);
    return { data, total, page, pageSize };
  }

  async getAcademicYear(id: string) {
    const ay = await this.prisma.academicYear.findFirst({
      where: { id, deletedAt: null },
      include: { semesters: { where: { deletedAt: null }, orderBy: { semesterNumber: 'asc' } } },
    });
    return this.ensureFound(ay, 'AcademicYear', id);
  }

  async createAcademicYear(input: CreateAcademicYearInput) {
    const startDate = new Date(input.startDate);
    const endDate = new Date(input.endDate);
    this.assertDateRange(startDate, endDate);

    const dup = await this.prisma.academicYear.findFirst({
      where: { yearLabel: input.yearLabel, deletedAt: null },
    });
    if (dup) {
      throw new ConflictException(`Academic year ${input.yearLabel} already exists`);
    }
    return this.prisma.academicYear.create({
      data: { yearLabel: input.yearLabel, startDate, endDate },
    });
  }

  async updateAcademicYear(id: string, input: UpdateAcademicYearInput) {
    const existing = await this.getAcademicYear(id);
    const startDate = input.startDate ? new Date(input.startDate) : existing.startDate;
    const endDate = input.endDate ? new Date(input.endDate) : existing.endDate;
    this.assertDateRange(startDate, endDate);

    return this.prisma.academicYear.update({
      where: { id },
      data: {
        ...(input.yearLabel !== undefined ? { yearLabel: input.yearLabel } : {}),
        ...(input.startDate !== undefined ? { startDate } : {}),
        ...(input.endDate !== undefined ? { endDate } : {}),
      },
    });
  }

  async deleteAcademicYear(id: string) {
    await this.getAcademicYear(id);
    await this.prisma.academicYear.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    return { deleted: true, id };
  }

  // ---- Semesters ----

  async listSemesters(query: ListSemestersQuery) {
    const { page, pageSize, academicYearId } = query;
    const where: Record<string, unknown> = { deletedAt: null };
    if (academicYearId) where.academicYearId = academicYearId;
    const [data, total] = await Promise.all([
      this.prisma.semester.findMany({
        where,
        include: { academicYear: { select: { id: true, yearLabel: true } } },
        orderBy: [{ academicYear: { startDate: 'desc' } }, { semesterNumber: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.semester.count({ where }),
    ]);
    return { data, total, page, pageSize };
  }

  async getSemester(id: string) {
    const sem = await this.prisma.semester.findFirst({
      where: { id, deletedAt: null },
      include: { academicYear: { select: { id: true, yearLabel: true } } },
    });
    return this.ensureFound(sem, 'Semester', id);
  }

  async createSemester(input: CreateSemesterInput) {
    await this.getAcademicYear(input.academicYearId);
    const startDate = new Date(input.startDate);
    const endDate = new Date(input.endDate);
    this.assertDateRange(startDate, endDate);

    const dup = await this.prisma.semester.findFirst({
      where: {
        academicYearId: input.academicYearId,
        semesterNumber: input.semesterNumber,
        deletedAt: null,
      },
    });
    if (dup) {
      throw new ConflictException(
        `Semester ${input.semesterNumber} already exists for this academic year`,
      );
    }
    return this.prisma.semester.create({
      data: {
        academicYearId: input.academicYearId,
        semesterNumber: input.semesterNumber,
        startDate,
        endDate,
      },
    });
  }

  async updateSemester(id: string, input: UpdateSemesterInput) {
    const existing = await this.getSemester(id);
    if (input.academicYearId) await this.getAcademicYear(input.academicYearId);
    const startDate = input.startDate ? new Date(input.startDate) : existing.startDate;
    const endDate = input.endDate ? new Date(input.endDate) : existing.endDate;
    this.assertDateRange(startDate, endDate);

    return this.prisma.semester.update({
      where: { id },
      data: {
        ...(input.academicYearId !== undefined ? { academicYearId: input.academicYearId } : {}),
        ...(input.semesterNumber !== undefined ? { semesterNumber: input.semesterNumber } : {}),
        ...(input.startDate !== undefined ? { startDate } : {}),
        ...(input.endDate !== undefined ? { endDate } : {}),
      },
    });
  }

  async deleteSemester(id: string) {
    await this.getSemester(id);
    await this.prisma.semester.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    return { deleted: true, id };
  }
}
