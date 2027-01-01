import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { PERMISSIONS } from '@nsbm/shared';
import {
  AuthenticatedUser,
  CurrentUser,
  RequirePermission,
} from '../../common/decorators/require-permission.decorator';
import { ZodValidationPipe } from '../users/zod-validation.pipe';
import {
  AssignInvigilatorInput,
  CreateIncidentInput,
  MarkAttendanceInput,
  assignInvigilatorSchema,
  createIncidentSchema,
  markAttendanceSchema,
} from './conduct.schemas';
import { ConductService } from './conduct.service';

@Controller('conduct')
export class ConductController {
  constructor(private readonly conductService: ConductService) {}

  @Get('invigilators/:examScheduleId')
  listInvigilators(
    @Param('examScheduleId', new ParseUUIDPipe()) examScheduleId: string,
  ) {
    return this.conductService.listInvigilators(examScheduleId);
  }

  @Post('invigilators')
  @RequirePermission(PERMISSIONS.CONDUCT_RECORD)
  assignInvigilator(
    @Body(new ZodValidationPipe(assignInvigilatorSchema))
    body: AssignInvigilatorInput,
  ) {
    return this.conductService.assignInvigilator(body);
  }

  @Get('attendance/:examScheduleId')
  listAttendance(
    @Param('examScheduleId', new ParseUUIDPipe()) examScheduleId: string,
  ) {
    return this.conductService.listAttendance(examScheduleId);
  }

  @Post('attendance')
  @RequirePermission(PERMISSIONS.CONDUCT_RECORD)
  markAttendance(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(markAttendanceSchema))
    body: MarkAttendanceInput,
  ) {
    return this.conductService.markAttendance(user, body);
  }

  @Get('incidents/:examScheduleId')
  listIncidents(
    @Param('examScheduleId', new ParseUUIDPipe()) examScheduleId: string,
  ) {
    return this.conductService.listIncidents(examScheduleId);
  }

  @Post('incidents')
  @RequirePermission(PERMISSIONS.CONDUCT_RECORD)
  createIncident(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(createIncidentSchema))
    body: CreateIncidentInput,
  ) {
    return this.conductService.createIncident(user, body);
  }

  @Post(':examScheduleId/complete')
  @RequirePermission(PERMISSIONS.CONDUCT_RECORD)
  completeConduct(
    @Param('examScheduleId', new ParseUUIDPipe()) examScheduleId: string,
  ) {
    return this.conductService.completeConduct(examScheduleId);
  }
}
