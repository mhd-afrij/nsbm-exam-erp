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
  BulkImportStudentsInput,
  CreateStudentInput,
  ListStudentsQuery,
  UpdateStudentInput,
  bulkImportStudentsSchema,
  createStudentSchema,
  listStudentsQuerySchema,
  updateStudentSchema,
} from './students.schemas';
import { StudentsService } from './students.service';

@Controller('students')
export class StudentsController {
  constructor(private readonly studentsService: StudentsService) {}

  @Get()
  @RequirePermission('student.read')
  listStudents(
    @Query(new ZodValidationPipe(listStudentsQuerySchema))
    query: ListStudentsQuery,
  ) {
    return this.studentsService.listStudents(query);
  }

  @Get(':id')
  @RequirePermission('student.read')
  getStudent(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.studentsService.getStudent(id);
  }

  @Post()
  @RequirePermission('student.write')
  createStudent(
    @Body(new ZodValidationPipe(createStudentSchema)) body: CreateStudentInput,
  ) {
    return this.studentsService.createStudent(body);
  }

  @Post('bulk-import')
  @RequirePermission('student.write')
  bulkImport(
    @Body(new ZodValidationPipe(bulkImportStudentsSchema))
    body: BulkImportStudentsInput,
  ) {
    return this.studentsService.bulkImport(body);
  }

  @Patch(':id')
  @RequirePermission('student.write')
  updateStudent(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ZodValidationPipe(updateStudentSchema)) body: UpdateStudentInput,
  ) {
    return this.studentsService.updateStudent(id, body);
  }

  @Delete(':id')
  @RequirePermission('student.write')
  deleteStudent(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.studentsService.deleteStudent(id);
  }
}
