import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
} from '@nestjs/common';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { ZodValidationPipe } from '../users/zod-validation.pipe';
import { ListAuditLogsQuery, listAuditLogsQuerySchema } from './audit.schemas';
import { AuditService } from './audit.service';

@Controller('audit-logs')
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  @Get()
  @RequirePermission('audit.view')
  listAuditLogs(
    @Query(new ZodValidationPipe(listAuditLogsQuerySchema))
    query: ListAuditLogsQuery,
  ) {
    return this.auditService.listAuditLogs(query);
  }

  @Get(':id')
  @RequirePermission('audit.view')
  getAuditLog(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.auditService.getAuditLog(id);
  }
}
