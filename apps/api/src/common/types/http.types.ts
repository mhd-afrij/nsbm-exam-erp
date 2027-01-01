import { AuthenticatedUser } from '../decorators/require-permission.decorator';

export interface HttpRequest {
  method: string;
  url: string;
  originalUrl?: string;
  route?: { path?: string };
  params?: Record<string, string>;
  body?: unknown;
  headers: Record<string, string | string[] | undefined>;
  cookies?: Record<string, string | undefined>;
  ip?: string;
  socket?: { remoteAddress?: string };
  user?: AuthenticatedUser;
}

export interface CookieOptions {
  httpOnly?: boolean;
  secure?: boolean;
  sameSite?: boolean | 'lax' | 'strict' | 'none';
  path?: string;
  expires?: Date;
}

export interface HttpResponse {
  status(code: number): { json(body: unknown): void };
  cookie(name: string, val: string, options?: CookieOptions): void;
  clearCookie(name: string, options?: CookieOptions): void;
}
