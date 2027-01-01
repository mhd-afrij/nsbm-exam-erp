import { Controller, Get, Header, Query } from '@nestjs/common';
import { PERMISSIONS } from '@nsbm/shared';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { ZodValidationPipe } from '../users/zod-validation.pipe';
import {
  AttendanceSummaryQuery,
  ExamSummaryQuery,
  ExportCsvQuery,
  attendanceSummaryQuerySchema,
  examSummaryQuerySchema,
  exportCsvQuerySchema,
} from './reports.schemas';
import { ReportsService } from './reports.service';

@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('overview')
  @RequirePermission(PERMISSIONS.REPORT_VIEW)
  getOverview() {
    return this.reportsService.getOverview();
  }
}

@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('exam-summary')
  @RequirePermission(PERMISSIONS.REPORT_VIEW)
  getExamSummary(
    @Query(new ZodValidationPipe(examSummaryQuerySchema))
    query: ExamSummaryQuery,
  ) {
    return this.reportsService.getExamSummary(query);
  }

  @Get('attendance-summary')
  @RequirePermission(PERMISSIONS.REPORT_VIEW)
  getAttendanceSummary(
    @Query(new ZodValidationPipe(attendanceSummaryQuerySchema))
    query: AttendanceSummaryQuery,
  ) {
    return this.reportsService.getAttendanceSummary(query);
  }

  @Get('export/csv')
  @RequirePermission(PERMISSIONS.REPORT_VIEW)
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="report.csv"')
  exportCsv(
    @Query(new ZodValidationPipe(exportCsvQuerySchema))
    query: ExportCsvQuery,
  ) {
    return this.reportsService.exportCsv(query);
  }
}
