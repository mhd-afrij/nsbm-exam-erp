import { Module } from '@nestjs/common';
import {
  CourseOfferingsController,
  CoursesController,
} from './courses.controller';
import { CoursesService } from './courses.service';

@Module({
  controllers: [CoursesController, CourseOfferingsController],
  providers: [CoursesService],
  exports: [CoursesService],
})
export class CoursesModule {}
