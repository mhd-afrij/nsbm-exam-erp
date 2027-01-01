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
  ApproveGradeSheetInput,
  CalculateGpaInput,
  CreateCorrectionInput,
  CreateOrGetGradeSheetInput,
  ListGradeSheetsQuery,
  SaveGradeSheetRowsInput,
  VerifyGradeSheetInput,
  approveGradeSheetSchema,
  calculateGpaSchema,
  createCorrectionSchema,
  createOrGetGradeSheetSchema,
  listGradeSheetsQuerySchema,
  saveGradeSheetRowsSchema,
  verifyGradeSheetSchema,
} from './grading.schemas';
import { GradingService } from './grading.service';

@Controller('grading')
export class GradingController {
  constructor(private readonly gradingService: GradingService) {}

  @Get('sheets')
  listSheets(
    @Query(new ZodValidationPipe(listGradeSheetsQuerySchema))
    query: ListGradeSheetsQuery,
  ) {
    return this.gradingService.listSheets(query);
  }

  @Get('sheets/:id')
  getSheet(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.gradingService.getSheet(id);
  }

  @Post('sheets')
  @RequirePermission(PERMISSIONS.MARKS_ENTER)
  createOrGetSheet(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(createOrGetGradeSheetSchema))
    body: CreateOrGetGradeSheetInput,
  ) {
    return this.gradingService.createOrGetSheet(user, body);
  }

  @Post('sheets/:id/rows')
  @RequirePermission(PERMISSIONS.MARKS_ENTER)
  saveRows(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ZodValidationPipe(saveGradeSheetRowsSchema))
    body: SaveGradeSheetRowsInput,
  ) {
    return this.gradingService.saveRows(id, body);
  }

  @Post('sheets/:id/submit')
  @RequirePermission(PERMISSIONS.MARKS_ENTER)
  submitSheet(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.gradingService.submitSheet(id);
  }

  @Post('sheets/:id/verify')
  @RequirePermission(PERMISSIONS.GRADE_VERIFY)
  verifySheet(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(verifyGradeSheetSchema))
    body: VerifyGradeSheetInput,
  ) {
    return this.gradingService.verifySheet(id, user, body);
  }

  @Post('sheets/:id/approve')
  @RequirePermission(PERMISSIONS.GRADE_APPROVE)
  approveSheet(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(approveGradeSheetSchema))
    body: ApproveGradeSheetInput,
  ) {
    return this.gradingService.approveSheet(id, user, body);
  }

  @Post('sheets/:id/corrections')
  @RequirePermission(PERMISSIONS.GRADE_CORRECT)
  createCorrection(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(createCorrectionSchema))
    body: CreateCorrectionInput,
  ) {
    return this.gradingService.createCorrection(id, user, body);
  }

  @Post('gpa/calculate')
  @RequirePermission(PERMISSIONS.GRADE_APPROVE)
  calculateGpa(
    @Body(new ZodValidationPipe(calculateGpaSchema))
    body: CalculateGpaInput,
  ) {
    return this.gradingService.calculateGpa(body);
  }
}
