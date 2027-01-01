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
import { PERMISSIONS } from '@nsbm/shared';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { ZodValidationPipe } from '../users/zod-validation.pipe';
import {
  CheckConflictsInput,
  CreateExamScheduleInput,
  CreateExamSessionInput,
  ListExamSchedulesQuery,
  ListExamSessionsQuery,
  TransitionExamSessionStatusInput,
  UpdateExamScheduleInput,
  UpdateExamSessionInput,
  checkConflictsSchema,
  createExamScheduleSchema,
  createExamSessionSchema,
  listExamSchedulesQuerySchema,
  listExamSessionsQuerySchema,
  transitionExamSessionStatusSchema,
  updateExamScheduleSchema,
  updateExamSessionSchema,
} from './schedule.schemas';
import { ScheduleService } from './schedule.service';

@Controller('exam-sessions')
export class ExamSessionsController {
  constructor(private readonly scheduleService: ScheduleService) {}

  @Get()
  listSessions(
    @Query(new ZodValidationPipe(listExamSessionsQuerySchema))
    query: ListExamSessionsQuery,
  ) {
    return this.scheduleService.listSessions(query);
  }

  @Get(':id')
  getSession(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.scheduleService.getSession(id);
  }

  @Post()
  @RequirePermission(PERMISSIONS.SCHEDULE_CREATE)
  createSession(
    @Body(new ZodValidationPipe(createExamSessionSchema))
    body: CreateExamSessionInput,
  ) {
    return this.scheduleService.createSession(body);
  }

  @Patch(':id')
  @RequirePermission(PERMISSIONS.SCHEDULE_CREATE)
  updateSession(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ZodValidationPipe(updateExamSessionSchema))
    body: UpdateExamSessionInput,
  ) {
    return this.scheduleService.updateSession(id, body);
  }

  @Post(':id/status')
  @RequirePermission(PERMISSIONS.SCHEDULE_CREATE)
  transitionStatus(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ZodValidationPipe(transitionExamSessionStatusSchema))
    body: TransitionExamSessionStatusInput,
  ) {
    return this.scheduleService.transitionSessionStatus(id, body.status);
  }

  @Delete(':id')
  @RequirePermission(PERMISSIONS.SCHEDULE_CREATE)
  deleteSession(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.scheduleService.deleteSession(id);
  }
}

@Controller('exam-schedules')
export class ExamSchedulesController {
  constructor(private readonly scheduleService: ScheduleService) {}

  @Get()
  listSchedules(
    @Query(new ZodValidationPipe(listExamSchedulesQuerySchema))
    query: ListExamSchedulesQuery,
  ) {
    return this.scheduleService.listSchedules(query);
  }

  @Get(':id')
  getSchedule(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.scheduleService.getSchedule(id);
  }

  @Post()
  @RequirePermission(PERMISSIONS.SCHEDULE_CREATE)
  createSchedule(
    @Body(new ZodValidationPipe(createExamScheduleSchema))
    body: CreateExamScheduleInput,
  ) {
    return this.scheduleService.createSchedule(body);
  }

  @Post('check-conflicts')
  @RequirePermission(PERMISSIONS.SCHEDULE_CREATE)
  checkConflicts(
    @Body(new ZodValidationPipe(checkConflictsSchema))
    body: CheckConflictsInput,
  ) {
    return this.scheduleService.checkConflicts(body);
  }

  @Patch(':id')
  @RequirePermission(PERMISSIONS.SCHEDULE_CREATE)
  updateSchedule(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ZodValidationPipe(updateExamScheduleSchema))
    body: UpdateExamScheduleInput,
  ) {
    return this.scheduleService.updateSchedule(id, body);
  }

  @Delete(':id')
  @RequirePermission(PERMISSIONS.SCHEDULE_CREATE)
  deleteSchedule(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.scheduleService.deleteSchedule(id);
  }

  @Post(':id/approve')
  @RequirePermission(PERMISSIONS.SCHEDULE_APPROVE)
  approveSchedule(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.scheduleService.approveSchedule(id);
  }

  @Post(':id/publish')
  @RequirePermission(PERMISSIONS.SCHEDULE_APPROVE)
  publishSchedule(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.scheduleService.publishSchedule(id);
  }
}
