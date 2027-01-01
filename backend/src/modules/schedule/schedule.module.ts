import { Module } from '@nestjs/common';
import {
  ExamSchedulesController,
  ExamSessionsController,
} from './schedule.controller';
import { ScheduleService } from './schedule.service';

@Module({
  controllers: [ExamSessionsController, ExamSchedulesController],
  providers: [ScheduleService],
  exports: [ScheduleService],
})
export class ScheduleModule {}
