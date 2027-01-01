import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { ZodValidationPipe } from '../users/zod-validation.pipe';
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
  createAcademicYearSchema,
  createDepartmentSchema,
  createFacultySchema,
  createProgrammeSchema,
  createSemesterSchema,
  listDepartmentsQuerySchema,
  listProgrammesQuerySchema,
  listSemestersQuerySchema,
  listUniversityQuerySchema,
  updateAcademicYearSchema,
  updateDepartmentSchema,
  updateFacultySchema,
  updateProgrammeSchema,
  updateSemesterSchema,
} from './university.schemas';
import { UniversityService } from './university.service';

@Controller('university')
export class UniversityController {
  constructor(private readonly universityService: UniversityService) {}

  // ---- Faculties ----

  @Get('faculties')
  listFaculties(
    @Query(new ZodValidationPipe(listUniversityQuerySchema))
    query: ListUniversityQuery,
  ) {
    return this.universityService.listFaculties(query);
  }

  @Get('faculties/:id')
  getFaculty(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.universityService.getFaculty(id);
  }

  @Post('faculties')
  @RequirePermission('university.manage')
  createFaculty(
    @Body(new ZodValidationPipe(createFacultySchema)) body: CreateFacultyInput,
  ) {
    return this.universityService.createFaculty(body);
  }

  @Patch('faculties/:id')
  @RequirePermission('university.manage')
  updateFaculty(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ZodValidationPipe(updateFacultySchema)) body: UpdateFacultyInput,
  ) {
    return this.universityService.updateFaculty(id, body);
  }

  @Delete('faculties/:id')
  @RequirePermission('university.manage')
  deleteFaculty(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.universityService.deleteFaculty(id);
  }

  // ---- Departments ----

  @Get('departments')
  listDepartments(
    @Query(new ZodValidationPipe(listDepartmentsQuerySchema))
    query: ListDepartmentsQuery,
  ) {
    return this.universityService.listDepartments(query);
  }

  @Get('departments/:id')
  getDepartment(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.universityService.getDepartment(id);
  }

  @Post('departments')
  @RequirePermission('university.manage')
  createDepartment(
    @Body(new ZodValidationPipe(createDepartmentSchema))
    body: CreateDepartmentInput,
  ) {
    return this.universityService.createDepartment(body);
  }

  @Patch('departments/:id')
  @RequirePermission('university.manage')
  updateDepartment(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ZodValidationPipe(updateDepartmentSchema))
    body: UpdateDepartmentInput,
  ) {
    return this.universityService.updateDepartment(id, body);
  }

  @Delete('departments/:id')
  @RequirePermission('university.manage')
  deleteDepartment(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.universityService.deleteDepartment(id);
  }

  // ---- Programmes ----

  @Get('programmes')
  listProgrammes(
    @Query(new ZodValidationPipe(listProgrammesQuerySchema))
    query: ListProgrammesQuery,
  ) {
    return this.universityService.listProgrammes(query);
  }

  @Get('programmes/:id')
  getProgramme(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.universityService.getProgramme(id);
  }

  @Post('programmes')
  @RequirePermission('university.manage')
  createProgramme(
    @Body(new ZodValidationPipe(createProgrammeSchema))
    body: CreateProgrammeInput,
  ) {
    return this.universityService.createProgramme(body);
  }

  @Patch('programmes/:id')
  @RequirePermission('university.manage')
  updateProgramme(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ZodValidationPipe(updateProgrammeSchema))
    body: UpdateProgrammeInput,
  ) {
    return this.universityService.updateProgramme(id, body);
  }

  @Delete('programmes/:id')
  @RequirePermission('university.manage')
  deleteProgramme(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.universityService.deleteProgramme(id);
  }

  // ---- Academic Years ----

  @Get('academic-years')
  listAcademicYears(
    @Query(new ZodValidationPipe(listUniversityQuerySchema))
    query: ListUniversityQuery,
  ) {
    return this.universityService.listAcademicYears(query);
  }

  @Get('academic-years/:id')
  getAcademicYear(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.universityService.getAcademicYear(id);
  }

  @Post('academic-years')
  @RequirePermission('university.manage')
  createAcademicYear(
    @Body(new ZodValidationPipe(createAcademicYearSchema))
    body: CreateAcademicYearInput,
  ) {
    return this.universityService.createAcademicYear(body);
  }

  @Patch('academic-years/:id')
  @RequirePermission('university.manage')
  updateAcademicYear(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ZodValidationPipe(updateAcademicYearSchema))
    body: UpdateAcademicYearInput,
  ) {
    return this.universityService.updateAcademicYear(id, body);
  }

  @Delete('academic-years/:id')
  @RequirePermission('university.manage')
  deleteAcademicYear(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.universityService.deleteAcademicYear(id);
  }

  // ---- Semesters ----

  @Get('semesters')
  listSemesters(
    @Query(new ZodValidationPipe(listSemestersQuerySchema))
    query: ListSemestersQuery,
  ) {
    return this.universityService.listSemesters(query);
  }

  @Get('semesters/:id')
  getSemester(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.universityService.getSemester(id);
  }

  @Post('semesters')
  @RequirePermission('university.manage')
  createSemester(
    @Body(new ZodValidationPipe(createSemesterSchema))
    body: CreateSemesterInput,
  ) {
    return this.universityService.createSemester(body);
  }

  @Patch('semesters/:id')
  @RequirePermission('university.manage')
  updateSemester(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ZodValidationPipe(updateSemesterSchema))
    body: UpdateSemesterInput,
  ) {
    return this.universityService.updateSemester(id, body);
  }

  @Delete('semesters/:id')
  @RequirePermission('university.manage')
  deleteSemester(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.universityService.deleteSemester(id);
  }
}
