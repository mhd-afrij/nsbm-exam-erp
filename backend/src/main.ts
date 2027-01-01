import 'reflect-metadata';
import { NestFactory, Reflector } from '@nestjs/core';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { PermissionsGuard } from './common/guards/permissions.guard';
import { AuditInterceptor } from './common/interceptors/audit.interceptor';
import { AuthService } from './modules/auth/auth.service';
import { PrismaService } from './prisma/prisma.service';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.use(cookieParser());
  app.enableCors({
    origin: [
      process.env.WEB_URL ?? process.env.APP_URL ?? 'http://localhost:5173',
      'http://localhost:5173',
      'http://localhost:3000',
    ],
    credentials: true,
  });
  app.setGlobalPrefix('api/v1');

  app.useGlobalFilters(new HttpExceptionFilter());
  app.useGlobalGuards(new PermissionsGuard(app.get(Reflector), app.get(AuthService)));
  app.useGlobalInterceptors(new AuditInterceptor(app.get(PrismaService)));

  await app.listen(Number(process.env.API_PORT ?? 3001));
}
bootstrap();
