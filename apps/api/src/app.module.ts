import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuditModule } from './modules/audit/audit.module';
import { AuthModule } from './modules/auth/auth.module';
import { CoursesModule } from './modules/courses/courses.module';
import { HallsModule } from './modules/halls/halls.module';
import { LecturersModule } from './modules/lecturers/lecturers.module';
import { RegistrationModule } from './modules/registration/registration.module';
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
    AuditModule,
    SettingsModule,
  ],
})
export class AppModule {}
