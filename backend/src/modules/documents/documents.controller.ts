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
  CreateTranscriptRequestInput,
  DownloadTranscriptQuery,
  IssueTranscriptInput,
  ListTranscriptRequestsQuery,
  createTranscriptRequestSchema,
  downloadTranscriptQuerySchema,
  issueTranscriptSchema,
  listTranscriptRequestsQuerySchema,
} from './documents.schemas';
import { DocumentsService } from './documents.service';

@Controller('transcripts')
export class DocumentsController {
  constructor(private readonly documentsService: DocumentsService) {}

  @Post()
  requestTranscript(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(createTranscriptRequestSchema))
    body: CreateTranscriptRequestInput,
  ) {
    return this.documentsService.requestTranscript(user, body);
  }

  @Get()
  listTranscriptRequests(
    @CurrentUser() user: AuthenticatedUser,
    @Query(new ZodValidationPipe(listTranscriptRequestsQuerySchema))
    query: ListTranscriptRequestsQuery,
  ) {
    return this.documentsService.listTranscriptRequests(user, query);
  }

  @Post(':id/issue')
  @RequirePermission(PERMISSIONS.TRANSCRIPT_ISSUE)
  issueTranscript(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(issueTranscriptSchema))
    body: IssueTranscriptInput,
  ) {
    return this.documentsService.issueTranscript(id, user, body);
  }

  @Get(':id/download')
  downloadTranscript(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Query(new ZodValidationPipe(downloadTranscriptQuerySchema))
    query: DownloadTranscriptQuery,
  ) {
    return this.documentsService.downloadTranscript(id, user, query);
  }
}
