import { apiGet } from '@/lib/api-client';
import type {
  DashboardAnalyticsResponse,
  DashboardFilterOptions,
  DashboardFilterState,
  DrillDownMetric,
  DrillDownResponse,
} from '../types/analytics.types';

const CACHE_TTL_MS = 30_000;
const queryCache = new Map<string, { expiresAt: number; data: unknown }>();

function buildQueryString(params: Record<string, string | number | undefined>): string {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') {
      qs.set(key, String(value));
    }
  }
  const str = qs.toString();
  return str ? `?${str}` : '';
}

async function cachedGet<T>(url: string, skipCache = false): Promise<T> {
  if (!skipCache) {
    const hit = queryCache.get(url);
    if (hit && hit.expiresAt > Date.now()) {
      return hit.data as T;
    }
  }
  const data = await apiGet<T>(url);
  queryCache.set(url, { expiresAt: Date.now() + CACHE_TTL_MS, data });
  return data;
}

export function clearAnalyticsCache() {
  queryCache.clear();
}

export async function fetchFilterOptions(): Promise<DashboardFilterOptions> {
  return cachedGet<DashboardFilterOptions>('/api/v1/analytics/filter-options');
}

export async function fetchDashboardAnalytics(
  filters: DashboardFilterState,
  skipCache = false,
): Promise<DashboardAnalyticsResponse> {
  const qs = buildQueryString(filters as Record<string, string | undefined>);
  return cachedGet<DashboardAnalyticsResponse>(
    `/api/v1/analytics/dashboard${qs}`,
    skipCache,
  );
}

export async function fetchDrillDown(
  metric: DrillDownMetric,
  filters: DashboardFilterState,
  page = 1,
  pageSize = 20,
): Promise<DrillDownResponse> {
  const qs = buildQueryString({
    ...(filters as Record<string, string | undefined>),
    metric,
    page,
    pageSize,
  });
  return apiGet<DrillDownResponse>(`/api/v1/analytics/drill-down${qs}`);
}
