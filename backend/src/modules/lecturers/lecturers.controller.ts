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
  CreateLecturerInput,
  ListLecturersQuery,
  UpdateLecturerInput,
  createLecturerSchema,
  listLecturersQuerySchema,
  updateLecturerSchema,
} from './lecturers.schemas';
import { LecturersService } from './lecturers.service';

@Controller('lecturers')
export class LecturersController {
  constructor(private readonly lecturersService: LecturersService) {}

  @Get()
  @RequirePermission('student.read')
  listLecturers(
    @Query(new ZodValidationPipe(listLecturersQuerySchema))
    query: ListLecturersQuery,
  ) {
    return this.lecturersService.listLecturers(query);
  }

  @Get(':id')
  @RequirePermission('student.read')
  getLecturer(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.lecturersService.getLecturer(id);
  }

  @Post()
  @RequirePermission('student.write')
  createLecturer(
    @Body(new ZodValidationPipe(createLecturerSchema))
    body: CreateLecturerInput,
  ) {
    return this.lecturersService.createLecturer(body);
  }

  @Patch(':id')
  @RequirePermission('student.write')
  updateLecturer(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ZodValidationPipe(updateLecturerSchema))
    body: UpdateLecturerInput,
  ) {
    return this.lecturersService.updateLecturer(id, body);
  }

  @Delete(':id')
  @RequirePermission('student.write')
  deleteLecturer(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.lecturersService.deleteLecturer(id);
  }
}
