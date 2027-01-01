import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { apiGet } from './api-client';
import { useAuth } from './auth-context';
import {
  DEFAULT_FACULTY_CODE,
  FACULTY_THEME_LIST,
  getFacultyTheme,
  normalizeFacultyCode,
  type FacultyCode,
  type FacultyTheme,
} from './faculty-theme';

export type ThemeMode = 'light' | 'dark';

export interface FacultyOption {
  id: string | null;
  code: FacultyCode;
  name: string;
}

interface ApiFacultyItem {
  id: string;
  code: string;
  name: string;
}

interface FacultyThemeContextValue {
  facultyCode: FacultyCode;
  activeFacultyId: string | null;
  theme: FacultyTheme;
  availableFaculties: FacultyOption[];
  isRestricted: boolean;
  setFacultyCode: (code: FacultyCode) => void;
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
  toggleMode: () => void;
  colorMode: ThemeMode;
  setColorMode: (mode: ThemeMode) => void;
  toggleColorMode: () => void;
}

const FACULTY_STORAGE_KEY = 'nsbm_active_faculty';
const MODE_STORAGE_KEY = 'nsbm_theme_mode';

const FacultyThemeContext = createContext<FacultyThemeContextValue | undefined>(undefined);

function readStoredMode(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  try {
    const stored = window.localStorage.getItem(MODE_STORAGE_KEY);
    if (stored === 'dark' || stored === 'light') return stored;
  } catch {
    // Ignore storage errors
  }
  return 'light';
}

function readStoredFaculty(): FacultyCode {
  if (typeof window === 'undefined') return DEFAULT_FACULTY_CODE;
  try {
    return normalizeFacultyCode(window.localStorage.getItem(FACULTY_STORAGE_KEY));
  } catch {
    return DEFAULT_FACULTY_CODE;
  }
}

function applyThemeToDocument(theme: FacultyTheme, mode: ThemeMode): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.toggle('dark', mode === 'dark');
  root.style.colorScheme = mode;

  root.style.setProperty('--faculty-primary', theme.primary);
  root.style.setProperty('--faculty-dark', theme.dark);
  root.style.setProperty('--faculty-secondary', theme.secondary);
  root.style.setProperty('--faculty-light', theme.light);
  root.style.setProperty('--faculty-on-primary', theme.onPrimary);
  root.style.setProperty('--faculty-ring', theme.ring);
}

export function FacultyThemeProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [mode, setModeState] = useState<ThemeMode>(readStoredMode);
  const [selectedCode, setSelectedCode] = useState<FacultyCode>(readStoredFaculty);
  const [apiFaculties, setApiFaculties] = useState<ApiFacultyItem[]>([]);

  useEffect(() => {
    if (!user) {
      setApiFaculties([]);
      return;
    }
    let active = true;
    apiGet<ApiFacultyItem[] | { items?: ApiFacultyItem[] }>('/api/v1/university/faculties')
      .then((res) => {
        if (!active) return;
        const list = Array.isArray(res) ? res : (res.items ?? []);
        setApiFaculties(list);
      })
      .catch(() => {
        // Gracefully fall back to authorizedFaculties / static theme list
      });
    return () => {
      active = false;
    };
  }, [user]);

  const facultyIdByCode = useMemo(() => {
    const map = new Map<FacultyCode, string>();
    for (const f of apiFaculties) {
      const code = normalizeFacultyCode(f.code);
      if (code !== 'ALL' && f.id) {
        map.set(code, f.id);
      }
    }
    for (const f of user?.authorizedFaculties ?? []) {
      const code = normalizeFacultyCode(f.code);
      if (code !== 'ALL' && f.id && !map.has(code)) {
        map.set(code, f.id);
      }
    }
    return map;
  }, [apiFaculties, user?.authorizedFaculties]);

  const availableFaculties = useMemo<FacultyOption[]>(() => {
    const allOption: FacultyOption = {
      id: null,
      code: 'ALL',
      name: getFacultyTheme('ALL').name,
    };

    if (!user || user.allFacultiesAccess) {
      const specificCodes = FACULTY_THEME_LIST.filter((t) => t.code !== 'ALL');
      const specificOptions: FacultyOption[] = specificCodes.map((t) => {
        const apiMatch = apiFaculties.find(
          (f) => normalizeFacultyCode(f.code) === t.code,
        );
        return {
          id: apiMatch?.id ?? facultyIdByCode.get(t.code) ?? null,
          code: t.code,
          name: apiMatch?.name ?? t.name,
        };
      });
      return [allOption, ...specificOptions];
    }

    if (user.authorizedFaculties.length > 0) {
      const seen = new Set<FacultyCode>();
      const options: FacultyOption[] = [];
      for (const f of user.authorizedFaculties) {
        const code = normalizeFacultyCode(f.code);
        if (seen.has(code)) continue;
        seen.add(code);
        const fallbackTheme = getFacultyTheme(code);
        options.push({
          id: f.id || facultyIdByCode.get(code) || null,
          code,
          name: f.name || fallbackTheme.name,
        });
      }
      return options.length > 0 ? options : [allOption];
    }

    return [allOption];
  }, [user, apiFaculties, facultyIdByCode]);

  // Validate selected faculty against authorized faculties
  const facultyCode = useMemo<FacultyCode>(() => {
    const isAllowed = availableFaculties.some((f) => f.code === selectedCode);
    if (isAllowed) return selectedCode;
    return availableFaculties[0]?.code ?? DEFAULT_FACULTY_CODE;
  }, [availableFaculties, selectedCode]);

  useEffect(() => {
    if (facultyCode !== selectedCode) {
      setSelectedCode(facultyCode);
      try {
        window.localStorage.setItem(FACULTY_STORAGE_KEY, facultyCode);
      } catch {
        // Ignore storage errors
      }
    }
  }, [facultyCode, selectedCode]);

  const theme = useMemo(() => getFacultyTheme(facultyCode), [facultyCode]);

  const activeFacultyId = useMemo(() => {
    if (facultyCode === 'ALL') return null;
    const match = availableFaculties.find((f) => f.code === facultyCode);
    return match?.id ?? facultyIdByCode.get(facultyCode) ?? null;
  }, [facultyCode, availableFaculties, facultyIdByCode]);

  const isRestricted = useMemo(() => {
    return Boolean(user && !user.allFacultiesAccess && availableFaculties.length <= 1);
  }, [user, availableFaculties]);

  useEffect(() => {
    applyThemeToDocument(theme, mode);
  }, [theme, mode]);

  const setFacultyCode = useCallback(
    (code: FacultyCode) => {
      const normalized = normalizeFacultyCode(code);
      if (!availableFaculties.some((f) => f.code === normalized)) return;
      setSelectedCode(normalized);
      try {
        window.localStorage.setItem(FACULTY_STORAGE_KEY, normalized);
      } catch {
        // Ignore storage errors
      }
    },
    [availableFaculties],
  );

  const setMode = useCallback((nextMode: ThemeMode) => {
    setModeState(nextMode);
    try {
      window.localStorage.setItem(MODE_STORAGE_KEY, nextMode);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const toggleMode = useCallback(() => {
    setMode(mode === 'light' ? 'dark' : 'light');
  }, [mode, setMode]);

  const value = useMemo<FacultyThemeContextValue>(
    () => ({
      facultyCode,
      activeFacultyId,
      theme,
      availableFaculties,
      isRestricted,
      setFacultyCode,
      mode,
      setMode,
      toggleMode,
      colorMode: mode,
      setColorMode: setMode,
      toggleColorMode: toggleMode,
    }),
    [
      facultyCode,
      activeFacultyId,
      theme,
      availableFaculties,
      isRestricted,
      setFacultyCode,
      mode,
      setMode,
      toggleMode,
    ],
  );

  return (
    <FacultyThemeContext.Provider value={value}>
      {children}
    </FacultyThemeContext.Provider>
  );
}

export function useFacultyTheme(): FacultyThemeContextValue {
  const ctx = useContext(FacultyThemeContext);
  if (!ctx) {
    throw new Error('useFacultyTheme must be used within a FacultyThemeProvider');
  }
  return ctx;
}
