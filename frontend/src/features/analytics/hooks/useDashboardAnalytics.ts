import * as React from 'react';
import {
  clearAnalyticsCache,
  fetchDashboardAnalytics,
  fetchFilterOptions,
} from '../services/analytics.service';
import type {
  DashboardAnalyticsResponse,
  DashboardFilterOptions,
  DashboardFilterState,
  SavedDashboardView,
} from '../types/analytics.types';

const SAVED_VIEWS_KEY = 'nsbm_erp_saved_dashboard_views_v1';
const THEME_KEY = 'nsbm_erp_dashboard_theme_v1';

export function useDashboardTheme() {
  const [theme, setTheme] = React.useState<'light' | 'dark'>(() => {
    if (typeof window === 'undefined') return 'light';
    return (localStorage.getItem(THEME_KEY) as 'light' | 'dark') || 'light';
  });

  const applyTheme = React.useCallback((next: 'light' | 'dark') => {
    const root = document.documentElement;
    // Suppress CSS transitions during theme switch to prevent color smearing (better-ui)
    const style = document.createElement('style');
    style.textContent = '*, *::before, *::after { transition: none !important; }';
    document.head.appendChild(style);

    if (next === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem(THEME_KEY, next);
    setTheme(next);

    // Force style flush then restore transitions on next frame
    void window.getComputedStyle(root).opacity;
    requestAnimationFrame(() => {
      style.remove();
    });
  }, []);

  React.useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  const toggleTheme = React.useCallback(() => {
    applyTheme(theme === 'light' ? 'dark' : 'light');
  }, [applyTheme, theme]);

  return { theme, toggleTheme, setTheme: applyTheme };
}

export function useDashboardAnalytics(initialRole?: string) {
  const [filters, setFilters] = React.useState<DashboardFilterState>({
    roleView: initialRole,
  });
  const [debouncedFilters, setDebouncedFilters] =
    React.useState<DashboardFilterState>(filters);
  const [filterOptions, setFilterOptions] =
    React.useState<DashboardFilterOptions | null>(null);
  const [data, setData] = React.useState<DashboardAnalyticsResponse | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [savedViews, setSavedViews] = React.useState<SavedDashboardView[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem(SAVED_VIEWS_KEY);
      return raw ? (JSON.parse(raw) as SavedDashboardView[]) : [];
    } catch {
      return [];
    }
  });

  // Debounce filter changes (250ms) to avoid excessive API calls
  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedFilters(filters);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [filters]);

  React.useEffect(() => {
    let active = true;
    fetchFilterOptions()
      .then((opts) => {
        if (active) setFilterOptions(opts);
      })
      .catch(() => {
        // Non-fatal: filter dropdowns degrade gracefully
      });
    return () => {
      active = false;
    };
  }, []);

  const loadAnalytics = React.useCallback(
    async (skipCache = false) => {
      setIsLoading(true);
      setError(null);
      try {
        const res = await fetchDashboardAnalytics(debouncedFilters, skipCache);
        setData(res);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to load dashboard analytics.',
        );
      } finally {
        setIsLoading(false);
      }
    },
    [debouncedFilters],
  );

  React.useEffect(() => {
    void loadAnalytics(false);
  }, [loadAnalytics]);

  const updateFilter = React.useCallback(
    <K extends keyof DashboardFilterState>(
      key: K,
      value: DashboardFilterState[K],
    ) => {
      setFilters((prev) => ({
        ...prev,
        [key]: value || undefined,
      }));
    },
    [],
  );

  const resetFilters = React.useCallback(() => {
    setFilters((prev) => ({ roleView: prev.roleView }));
  }, []);

  const refresh = React.useCallback(() => {
    clearAnalyticsCache();
    void loadAnalytics(true);
  }, [loadAnalytics]);

  const saveView = React.useCallback(
    (name: string) => {
      const next: SavedDashboardView = {
        id: crypto.randomUUID(),
        name: name.trim(),
        filters,
        roleView: filters.roleView,
        createdAt: new Date().toISOString(),
      };
      setSavedViews((prev) => {
        const updated = [next, ...prev];
        localStorage.setItem(SAVED_VIEWS_KEY, JSON.stringify(updated));
        return updated;
      });
    },
    [filters],
  );

  const applyView = React.useCallback((view: SavedDashboardView) => {
    setFilters(view.filters);
  }, []);

  const deleteView = React.useCallback((id: string) => {
    setSavedViews((prev) => {
      const updated = prev.filter((v) => v.id !== id);
      localStorage.setItem(SAVED_VIEWS_KEY, JSON.stringify(updated));
      return updated;
    });
  }, []);

  return {
    filters,
    filterOptions,
    data,
    isLoading,
    error,
    savedViews,
    updateFilter,
    resetFilters,
    refresh,
    saveView,
    applyView,
    deleteView,
  };
}
