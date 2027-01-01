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
  AddPrerequisiteInput,
  CreateCourseBody,
  CreateCourseOfferingInput,
  CreateEnrolmentInput,
  ListCoursesQuery,
  ListOfferingsQuery,
  UpdateCourseBody,
  UpdateCourseOfferingInput,
  addPrerequisiteSchema,
  createCourseBodySchema,
  createCourseOfferingSchema,
  createEnrolmentSchema,
  listCoursesQuerySchema,
  listOfferingsQuerySchema,
  updateCourseBodySchema,
  updateCourseOfferingSchema,
} from './courses.schemas';
import { CoursesService } from './courses.service';

@Controller('courses')
export class CoursesController {
  constructor(private readonly coursesService: CoursesService) {}

  @Get()
  listCourses(
    @Query(new ZodValidationPipe(listCoursesQuerySchema))
    query: ListCoursesQuery,
  ) {
    return this.coursesService.listCourses(query);
  }

  @Get(':id')
  getCourse(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.coursesService.getCourse(id);
  }

  @Post()
  @RequirePermission('course.manage')
  createCourse(
    @Body(new ZodValidationPipe(createCourseBodySchema)) body: CreateCourseBody,
  ) {
    return this.coursesService.createCourse(body);
  }

  @Patch(':id')
  @RequirePermission('course.manage')
  updateCourse(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ZodValidationPipe(updateCourseBodySchema)) body: UpdateCourseBody,
  ) {
    return this.coursesService.updateCourse(id, body);
  }

  @Delete(':id')
  @RequirePermission('course.manage')
  deleteCourse(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.coursesService.deleteCourse(id);
  }

  @Post(':id/prerequisites')
  @RequirePermission('course.manage')
  addPrerequisite(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ZodValidationPipe(addPrerequisiteSchema))
    body: AddPrerequisiteInput,
  ) {
    return this.coursesService.addPrerequisite(id, body.prerequisiteId);
  }

  @Delete(':id/prerequisites/:prerequisiteId')
  @RequirePermission('course.manage')
  removePrerequisite(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('prerequisiteId', new ParseUUIDPipe()) prerequisiteId: string,
  ) {
    return this.coursesService.removePrerequisite(id, prerequisiteId);
  }
}

@Controller('course-offerings')
export class CourseOfferingsController {
  constructor(private readonly coursesService: CoursesService) {}

  @Get()
  listOfferings(
    @Query(new ZodValidationPipe(listOfferingsQuerySchema))
    query: ListOfferingsQuery,
  ) {
    return this.coursesService.listOfferings(query);
  }

  @Get(':id')
  getOffering(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.coursesService.getOffering(id);
  }

  @Post()
  @RequirePermission('course.manage')
  createOffering(
    @Body(new ZodValidationPipe(createCourseOfferingSchema))
    body: CreateCourseOfferingInput,
  ) {
    return this.coursesService.createOffering(body);
  }

  @Patch(':id')
  @RequirePermission('course.manage')
  updateOffering(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ZodValidationPipe(updateCourseOfferingSchema))
    body: UpdateCourseOfferingInput,
  ) {
    return this.coursesService.updateOffering(id, body);
  }

  @Delete(':id')
  @RequirePermission('course.manage')
  deleteOffering(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.coursesService.deleteOffering(id);
  }

  @Post(':id/enrolments')
  @RequirePermission('course.manage')
  enrolStudent(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ZodValidationPipe(createEnrolmentSchema))
    body: CreateEnrolmentInput,
  ) {
    return this.coursesService.enrolStudent(id, body);
  }
}
