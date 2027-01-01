import { Module } from '@nestjs/common';
import {
  GradeScalesController,
  SettingsController,
} from './settings.controller';
import { SettingsService } from './settings.service';

@Module({
  controllers: [SettingsController, GradeScalesController],
  providers: [SettingsService],
  exports: [SettingsService],
})
export class SettingsModule {}
