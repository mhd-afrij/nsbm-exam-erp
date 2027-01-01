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
  CreateAppealInput,
  DecideAppealInput,
  ListAppealsQuery,
  ReviewAppealInput,
  createAppealSchema,
  decideAppealSchema,
  listAppealsQuerySchema,
  reviewAppealSchema,
} from './appeals.schemas';
import { AppealsService } from './appeals.service';

@Controller('appeals')
export class AppealsController {
  constructor(private readonly appealsService: AppealsService) {}

  @Post()
  createAppeal(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(createAppealSchema))
    body: CreateAppealInput,
  ) {
    return this.appealsService.createAppeal(user, body);
  }

  @Get()
  listAppeals(
    @CurrentUser() user: AuthenticatedUser,
    @Query(new ZodValidationPipe(listAppealsQuerySchema))
    query: ListAppealsQuery,
  ) {
    return this.appealsService.listAppeals(user, query);
  }

  @Post(':id/review')
  @RequirePermission(PERMISSIONS.APPEAL_REVIEW)
  reviewAppeal(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(reviewAppealSchema))
    body: ReviewAppealInput,
  ) {
    return this.appealsService.reviewAppeal(id, user, body);
  }

  @Post(':id/decide')
  @RequirePermission(PERMISSIONS.APPEAL_DECIDE)
  decideAppeal(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(decideAppealSchema))
    body: DecideAppealInput,
  ) {
    return this.appealsService.decideAppeal(id, user, body);
  }
}
