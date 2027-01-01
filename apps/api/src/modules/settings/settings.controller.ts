import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { ZodValidationPipe } from '../users/zod-validation.pipe';
import {
  CreateGradeScaleInput,
  ListGradeScalesQuery,
  UpdateGradeScaleInput,
  UpsertSettingInput,
  createGradeScaleSchema,
  listGradeScalesQuerySchema,
  updateGradeScaleSchema,
  upsertSettingSchema,
} from './settings.schemas';
import { SettingsService } from './settings.service';

interface RequestWithUser {
  user?: { id: string };
}

@Controller('settings')
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  @Get()
  @RequirePermission('settings.manage')
  listSettings() {
    return this.settingsService.listSettings();
  }

  @Get(':key')
  @RequirePermission('settings.manage')
  getSetting(@Param('key') key: string) {
    return this.settingsService.getSetting(key);
  }

  @Put(':key')
  @RequirePermission('settings.manage')
  upsertSetting(
    @Param('key') key: string,
    @Body(new ZodValidationPipe(upsertSettingSchema)) body: UpsertSettingInput,
    @Req() req: RequestWithUser,
  ) {
    return this.settingsService.upsertSetting(key, body, req.user?.id);
  }
}

@Controller('grade-scales')
export class GradeScalesController {
  constructor(private readonly settingsService: SettingsService) {}

  @Get()
  listGradeScales(
    @Query(new ZodValidationPipe(listGradeScalesQuerySchema))
    query: ListGradeScalesQuery,
  ) {
    return this.settingsService.listGradeScales(query);
  }

  @Get(':id')
  getGradeScale(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.settingsService.getGradeScale(id);
  }

  @Post()
  @RequirePermission('settings.manage')
  createGradeScale(
    @Body(new ZodValidationPipe(createGradeScaleSchema))
    body: CreateGradeScaleInput,
    @Req() req: RequestWithUser,
  ) {
    if (!req.user?.id) {
      throw new BadRequestException('Authenticated user is required');
    }
    return this.settingsService.createGradeScale(body, req.user.id);
  }

  @Patch(':id')
  @RequirePermission('settings.manage')
  updateGradeScale(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ZodValidationPipe(updateGradeScaleSchema))
    body: UpdateGradeScaleInput,
  ) {
    return this.settingsService.updateGradeScale(id, body);
  }

  @Delete(':id')
  @RequirePermission('settings.manage')
  deleteGradeScale(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.settingsService.deleteGradeScale(id);
  }
}
