const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';
const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export interface ApiErrorPayload {
  code: string;
  message: string;
  fields?: Record<string, string>;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fields?: Record<string, string>;

  constructor(status: number, payload: ApiErrorPayload) {
    super(payload.message || 'An unexpected error occurred.');
    this.name = 'ApiError';
    this.status = status;
    this.code = payload.code || 'UNKNOWN_ERROR';
    this.fields = payload.fields;
  }
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = document.cookie.match(new RegExp(`(?:^|; )${escaped}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

function getCsrfToken(): string | null {
  return readCookie('csrf_token') ?? readCookie('XSRF-TOKEN') ?? readCookie('nsbm_csrf');
}

export interface ApiFetchOptions extends RequestInit {
  /** Skip attaching JSON Content-Type (e.g. for FormData uploads). */
  rawBody?: boolean;
}

export async function apiFetch<T = unknown>(
  path: string,
  init: ApiFetchOptions = {},
): Promise<T> {
  const { rawBody, headers: initHeaders, method = 'GET', ...rest } = init;
  const upperMethod = method.toUpperCase();
  const headers = new Headers(initHeaders);

  if (!rawBody && rest.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (MUTATING_METHODS.has(upperMethod)) {
    const csrf = getCsrfToken();
    if (csrf && !headers.has('X-CSRF-Token')) {
      headers.set('X-CSRF-Token', csrf);
    }
  }

  const url = path.startsWith('http') ? path : `${API_BASE}${path}`;
  const response = await fetch(url, {
    ...rest,
    method: upperMethod,
    headers,
    credentials: 'include',
  });

  if (response.status === 204) {
    return undefined as T;
  }

  let body: unknown = null;
  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) {
    body = await response.json().catch(() => null);
  } else {
    const text = await response.text().catch(() => '');
    body = text ? { message: text } : null;
  }

  if (!response.ok) {
    const errObj =
      body && typeof body === 'object' && 'error' in body
        ? (body as { error: Partial<ApiErrorPayload> }).error
        : (body as Partial<ApiErrorPayload> | null);

    throw new ApiError(response.status, {
      code: errObj?.code ?? `HTTP_${response.status}`,
      message:
        errObj?.message ??
        (response.status === 401
          ? 'Your session has expired. Sign in again to continue.'
          : response.status === 403
            ? 'You do not have permission to perform this action.'
            : 'The request could not be completed. Please try again.'),
      fields: errObj?.fields,
    });
  }

  return body as T;
}

export function apiGet<T>(path: string, init?: ApiFetchOptions): Promise<T> {
  return apiFetch<T>(path, { ...init, method: 'GET' });
}

export function apiPost<T>(path: string, data?: unknown, init?: ApiFetchOptions): Promise<T> {
  return apiFetch<T>(path, {
    ...init,
    method: 'POST',
    body: data !== undefined ? JSON.stringify(data) : undefined,
  });
}

export function apiPatch<T>(path: string, data?: unknown, init?: ApiFetchOptions): Promise<T> {
  return apiFetch<T>(path, {
    ...init,
    method: 'PATCH',
    body: data !== undefined ? JSON.stringify(data) : undefined,
  });
}

export function apiPut<T>(path: string, data?: unknown, init?: ApiFetchOptions): Promise<T> {
  return apiFetch<T>(path, {
    ...init,
    method: 'PUT',
    body: data !== undefined ? JSON.stringify(data) : undefined,
  });
}

export function apiDelete<T = void>(path: string, init?: ApiFetchOptions): Promise<T> {
  return apiFetch<T>(path, { ...init, method: 'DELETE' });
}

/** Build URL query string from a plain record, omitting empty/undefined values. */
export function buildQuery(params: Record<string, string | number | boolean | undefined | null>): string {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') {
      qs.set(k, String(v));
    }
  }
  const str = qs.toString();
  return str ? `?${str}` : '';
}
