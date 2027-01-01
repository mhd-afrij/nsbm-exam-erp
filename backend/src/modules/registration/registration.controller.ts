import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { PERMISSIONS } from '@nsbm/shared';
import {
  AuthenticatedUser,
  CurrentUser,
  RequirePermission,
} from '../../common/decorators/require-permission.decorator';
import { ZodValidationPipe } from '../users/zod-validation.pipe';
import {
  AllocateSeatingInput,
  CreateRegistrationInput,
  EligibilityQuery,
  ListRegistrationsQuery,
  RejectRegistrationInput,
  allocateSeatingSchema,
  createRegistrationSchema,
  eligibilityQuerySchema,
  listRegistrationsQuerySchema,
  rejectRegistrationSchema,
} from './registration.schemas';
import { RegistrationService } from './registration.service';

@Controller('registrations')
export class RegistrationsController {
  constructor(private readonly registrationService: RegistrationService) {}

  @Get('eligibility')
  getEligibility(
    @CurrentUser() user: AuthenticatedUser,
    @Query(new ZodValidationPipe(eligibilityQuerySchema))
    query: EligibilityQuery,
  ) {
    return this.registrationService.getEligibility(user, query);
  }

  @Post()
  @RequirePermission(PERMISSIONS.REGISTRATION_CREATE)
  createRegistration(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(createRegistrationSchema))
    body: CreateRegistrationInput,
  ) {
    return this.registrationService.createRegistration(user, body);
  }

  @Get()
  listRegistrations(
    @CurrentUser() user: AuthenticatedUser,
    @Query(new ZodValidationPipe(listRegistrationsQuerySchema))
    query: ListRegistrationsQuery,
  ) {
    return this.registrationService.listRegistrations(user, query);
  }

  @Post(':id/approve')
  @RequirePermission(PERMISSIONS.REGISTRATION_APPROVE)
  approveRegistration(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.registrationService.approveRegistration(id);
  }

  @Post(':id/reject')
  @RequirePermission(PERMISSIONS.REGISTRATION_APPROVE)
  rejectRegistration(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ZodValidationPipe(rejectRegistrationSchema))
    body: RejectRegistrationInput,
  ) {
    return this.registrationService.rejectRegistration(id, body);
  }
}

@Controller('admission-cards')
export class AdmissionCardsController {
  constructor(private readonly registrationService: RegistrationService) {}

  @Get(':registrationId')
  getAdmissionCard(
    @CurrentUser() user: AuthenticatedUser,
    @Param('registrationId', new ParseUUIDPipe()) registrationId: string,
  ) {
    return this.registrationService.getAdmissionCard(user, registrationId);
  }
}

@Controller('seating')
export class SeatingController {
  constructor(private readonly registrationService: RegistrationService) {}

  @Post('allocate')
  allocateSeating(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(allocateSeatingSchema))
    body: AllocateSeatingInput,
  ) {
    return this.registrationService.allocateSeating(user, body);
  }

  @Get(':examScheduleId')
  listSeating(
    @CurrentUser() user: AuthenticatedUser,
    @Param('examScheduleId', new ParseUUIDPipe()) examScheduleId: string,
  ) {
    return this.registrationService.listSeating(user, examScheduleId);
  }
}
