import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { HttpRequest } from '../types/http.types';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { normalizeIp } from '../../modules/auth/auth.service';
import { PrismaService } from '../../prisma/prisma.service';

const AUDITED_METHODS = new Set(['POST', 'PATCH', 'PUT', 'DELETE']);
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SENSITIVE_KEYS = new Set([
  'password',
  'passwordHash',
  'mfaSecret',
  'secret',
  'token',
  'sessionToken',
  'csrfToken',
  'mfaCode',
]);

function sanitizePayload(value: unknown): Prisma.InputJsonValue | undefined {
  if (value === undefined || value === null) return undefined;
  if (Array.isArray(value)) {
    return value.map((item) => sanitizePayload(item) ?? null) as Prisma.InputJsonArray;
  }
  if (typeof value === 'object') {
    const out: Record<string, Prisma.InputJsonValue | null> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEYS.has(k)) {
        out[k] = '[REDACTED]';
      } else {
        out[k] = sanitizePayload(v) ?? null;
      }
    }
    return out;
  }
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }
  return String(value);
}

function extractEntityType(path: string): string {
  const clean = path.split('?')[0].replace(/^\/api\/v1\/?/, '');
  const segments = clean.split('/').filter(Boolean);
  for (const seg of segments) {
    if (!UUID_REGEX.test(seg)) {
      return seg;
    }
  }
  return 'unknown';
}

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  private readonly logger = new Logger(AuditInterceptor.name);

  constructor(private readonly prisma: PrismaService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') {
      return next.handle();
    }

    const request = context.switchToHttp().getRequest<HttpRequest>();
    const method = request.method.toUpperCase();

    if (!AUDITED_METHODS.has(method)) {
      return next.handle();
    }

    return next.handle().pipe(
      tap(() => {
        const actorId = request.user?.id ?? null;
        const routePath =
          (request.route as { path?: string } | undefined)?.path ?? request.originalUrl ?? request.url;
        const entityType = extractEntityType(request.originalUrl ?? request.url);
        const rawId = request.params?.id;
        const entityId = typeof rawId === 'string' && UUID_REGEX.test(rawId) ? rawId : null;
        const after = sanitizePayload(request.body);
        const ipAddress = normalizeIp(request.ip ?? request.socket?.remoteAddress);

        void this.prisma.auditLog
          .create({
            data: {
              actorId,
              action: `${method} ${routePath}`,
              entityType,
              entityId,
              after: after ?? Prisma.JsonNull,
              ipAddress,
            },
          })
          .catch((err: unknown) => {
            this.logger.warn(
              `Failed to write audit log: ${err instanceof Error ? err.message : String(err)}`,
            );
          });
      }),
    );
  }
}
