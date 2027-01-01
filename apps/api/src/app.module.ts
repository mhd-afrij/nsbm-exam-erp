import { Module } from '@nestjs/common';
import { AuthModule } from './modules/auth/auth.module';
// Add one import per domain module as each phase lands.

@Module({
  imports: [AuthModule],
})
export class AppModule {}
