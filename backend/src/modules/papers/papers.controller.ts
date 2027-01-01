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
  ApprovePaperInput,
  CreatePaperInput,
  ListPapersQuery,
  ListPastPapersQuery,
  PrintAuthoriseInput,
  ReviewPaperInput,
  SubmitPaperVersionInput,
  approvePaperSchema,
  createPaperSchema,
  listPapersQuerySchema,
  listPastPapersQuerySchema,
  printAuthoriseSchema,
  reviewPaperSchema,
  submitPaperVersionSchema,
} from './papers.schemas';
import { PapersService } from './papers.service';

@Controller('papers')
export class PapersController {
  constructor(private readonly papersService: PapersService) {}

  @Get()
  listPapers(
    @Query(new ZodValidationPipe(listPapersQuerySchema)) query: ListPapersQuery,
  ) {
    return this.papersService.listPapers(query);
  }

  @Get(':id')
  getPaper(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.papersService.getPaper(id);
  }

  @Post()
  @RequirePermission(PERMISSIONS.PAPER_SUBMIT)
  createPaper(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(createPaperSchema)) body: CreatePaperInput,
  ) {
    return this.papersService.createPaper(user, body);
  }

  @Post(':id/versions')
  @RequirePermission(PERMISSIONS.PAPER_SUBMIT)
  submitVersion(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(submitPaperVersionSchema))
    body: SubmitPaperVersionInput,
  ) {
    return this.papersService.submitVersion(id, user, body);
  }

  @Post(':id/review')
  @RequirePermission(PERMISSIONS.PAPER_REVIEW)
  reviewPaper(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(reviewPaperSchema)) body: ReviewPaperInput,
  ) {
    return this.papersService.reviewPaper(id, user, body);
  }

  @Post(':id/approve')
  @RequirePermission(PERMISSIONS.PAPER_APPROVE)
  approvePaper(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(approvePaperSchema)) body: ApprovePaperInput,
  ) {
    return this.papersService.approvePaper(id, user, body);
  }

  @Post(':id/print-authorise')
  @RequirePermission(PERMISSIONS.PAPER_PRINT_AUTHORIZE)
  authorisePrint(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(printAuthoriseSchema))
    body: PrintAuthoriseInput,
  ) {
    return this.papersService.authorisePrint(id, user, body);
  }
}

@Controller('past-papers')
export class PastPapersController {
  constructor(private readonly papersService: PapersService) {}

  @Get()
  listPastPapers(
    @Query(new ZodValidationPipe(listPastPapersQuerySchema))
    query: ListPastPapersQuery,
  ) {
    return this.papersService.listPastPapers(query);
  }
}
