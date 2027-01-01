import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppealsModule } from './modules/appeals/appeals.module';
import { AuditModule } from './modules/audit/audit.module';
import { AuthModule } from './modules/auth/auth.module';
import { ConductModule } from './modules/conduct/conduct.module';
import { CoursesModule } from './modules/courses/courses.module';
import { DocumentsModule } from './modules/documents/documents.module';
import { GradingModule } from './modules/grading/grading.module';
import { HallsModule } from './modules/halls/halls.module';
import { LecturersModule } from './modules/lecturers/lecturers.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { PapersModule } from './modules/papers/papers.module';
import { RegistrationModule } from './modules/registration/registration.module';
import { ReportsModule } from './modules/reports/reports.module';
import { ResultsModule } from './modules/results/results.module';
import { ScheduleModule } from './modules/schedule/schedule.module';
import { SettingsModule } from './modules/settings/settings.module';
import { StudentsModule } from './modules/students/students.module';
import { UniversityModule } from './modules/university/university.module';
import { UsersModule } from './modules/users/users.module';
import { PrismaModule } from './prisma/prisma.module';

// Add one import per domain module as each phase lands.
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AuthModule,
    UsersModule,
    UniversityModule,
    StudentsModule,
    LecturersModule,
    CoursesModule,
    HallsModule,
    ScheduleModule,
    RegistrationModule,
    PapersModule,
    ConductModule,
    GradingModule,
    ResultsModule,
    AppealsModule,
    DocumentsModule,
    NotificationsModule,
    ReportsModule,
    AuditModule,
    SettingsModule,
  ],
})
export class AppModule {}
