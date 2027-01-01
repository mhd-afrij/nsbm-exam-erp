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
  ListMyResultsQuery,
  ListSessionResultsQuery,
  PublishResultsInput,
  listMyResultsQuerySchema,
  listSessionResultsQuerySchema,
  publishResultsSchema,
} from './results.schemas';
import { ResultsService } from './results.service';

@Controller('results')
export class ResultsController {
  constructor(private readonly resultsService: ResultsService) {}

  @Get('checklist/:examSessionId')
  @RequirePermission(PERMISSIONS.RESULT_PUBLISH)
  getChecklist(
    @Param('examSessionId', new ParseUUIDPipe()) examSessionId: string,
  ) {
    return this.resultsService.getChecklist(examSessionId);
  }

  @Post('publish')
  @RequirePermission(PERMISSIONS.RESULT_PUBLISH)
  publishResults(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(publishResultsSchema))
    body: PublishResultsInput,
  ) {
    return this.resultsService.publishResults(user, body);
  }

  @Get('my')
  getMyResults(
    @CurrentUser() user: AuthenticatedUser,
    @Query(new ZodValidationPipe(listMyResultsQuerySchema))
    query: ListMyResultsQuery,
  ) {
    return this.resultsService.getMyResults(user, query);
  }

  @Get('session/:examSessionId')
  @RequirePermission(PERMISSIONS.RESULT_PUBLISH)
  getSessionResults(
    @Param('examSessionId', new ParseUUIDPipe()) examSessionId: string,
    @Query(new ZodValidationPipe(listSessionResultsQuerySchema))
    query: ListSessionResultsQuery,
  ) {
    return this.resultsService.getSessionResults(examSessionId, query);
  }
}
