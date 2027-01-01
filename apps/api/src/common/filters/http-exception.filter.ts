import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { HttpResponse } from '../types/http.types';
import { ZodError } from 'zod';

interface ErrorPayload {
  error: {
    code: string;
    message: string;
    fields?: Record<string, string[]>;
  };
}

const STATUS_TO_CODE: Record<number, string> = {
  [HttpStatus.BAD_REQUEST]: 'BAD_REQUEST',
  [HttpStatus.UNAUTHORIZED]: 'UNAUTHORIZED',
  [HttpStatus.FORBIDDEN]: 'FORBIDDEN',
  [HttpStatus.NOT_FOUND]: 'NOT_FOUND',
  [HttpStatus.CONFLICT]: 'CONFLICT',
  [HttpStatus.UNPROCESSABLE_ENTITY]: 'VALIDATION_ERROR',
  [HttpStatus.TOO_MANY_REQUESTS]: 'TOO_MANY_REQUESTS',
  [HttpStatus.INTERNAL_SERVER_ERROR]: 'INTERNAL_SERVER_ERROR',
};

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<HttpResponse>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let code = 'INTERNAL_SERVER_ERROR';
    let message = 'An unexpected error occurred';
    let fields: Record<string, string[]> | undefined;

    if (exception instanceof ZodError) {
      status = HttpStatus.BAD_REQUEST;
      code = 'VALIDATION_ERROR';
      message = 'Validation failed';
      fields = {};
      for (const issue of exception.issues) {
        const key = issue.path.length > 0 ? issue.path.join('.') : '_root';
        if (!fields[key]) fields[key] = [];
        fields[key].push(issue.message);
      }
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      const res = exception.getResponse();

      if (typeof res === 'string') {
        code = STATUS_TO_CODE[status] ?? 'HTTP_ERROR';
        message = res;
      } else if (typeof res === 'object' && res !== null) {
        const obj = res as Record<string, unknown>;
        if (typeof obj.error === 'object' && obj.error !== null) {
          const nested = obj.error as Record<string, unknown>;
          code = typeof nested.code === 'string' ? nested.code : STATUS_TO_CODE[status] ?? 'HTTP_ERROR';
          message = typeof nested.message === 'string' ? nested.message : exception.message;
          if (nested.fields && typeof nested.fields === 'object') {
            fields = nested.fields as Record<string, string[]>;
          }
        } else {
          code = typeof obj.code === 'string' ? obj.code : STATUS_TO_CODE[status] ?? 'HTTP_ERROR';
          if (Array.isArray(obj.message)) {
            message = obj.message.join('; ');
          } else if (typeof obj.message === 'string') {
            message = obj.message;
          } else {
            message = exception.message;
          }
          if (obj.fields && typeof obj.fields === 'object') {
            fields = obj.fields as Record<string, string[]>;
          }
        }
      }
    } else if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      if (exception.code === 'P2002') {
        status = HttpStatus.CONFLICT;
        code = 'UNIQUE_VIOLATION';
        message = 'A record with this value already exists';
      } else if (exception.code === 'P2025') {
        status = HttpStatus.NOT_FOUND;
        code = 'NOT_FOUND';
        message = 'Requested record was not found';
      } else if (exception.code === 'P2003') {
        status = HttpStatus.BAD_REQUEST;
        code = 'FOREIGN_KEY_VIOLATION';
        message = 'Referenced record does not exist';
      } else {
        this.logger.error(`Prisma error ${exception.code}: ${exception.message}`);
      }
    } else if (exception instanceof Error) {
      this.logger.error(exception.message, exception.stack);
    } else {
      this.logger.error(`Unknown exception: ${String(exception)}`);
    }

    const body: ErrorPayload = {
      error: {
        code,
        message,
        ...(fields ? { fields } : {}),
      },
    };

    response.status(status).json(body);
  }
}
