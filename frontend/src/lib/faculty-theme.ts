export type FacultyCode = 'ALL' | 'FOB' | 'FOC' | 'FOE' | 'FOS';

export interface FacultyTheme {
  code: FacultyCode;
  name: string;
  shortName: string;
  primary: string;
  dark: string;
  secondary: string;
  light: string;
  onPrimary: string;
  ring: string;
}

export const DEFAULT_FACULTY_CODE: FacultyCode = 'ALL';

export const FACULTY_THEMES: Record<FacultyCode, FacultyTheme> = {
  ALL: {
    code: 'ALL',
    name: 'All Faculties',
    shortName: 'NSBM',
    primary: '#163B65',
    dark: '#0F2947',
    secondary: '#2563EB',
    light: '#DBEAFE',
    onPrimary: '#FFFFFF',
    ring: '#2563EB',
  },
  FOB: {
    code: 'FOB',
    name: 'Faculty of Business',
    shortName: 'Business',
    primary: '#2563EB',
    dark: '#1E3A8A',
    secondary: '#60A5FA',
    light: '#DBEAFE',
    onPrimary: '#FFFFFF',
    ring: '#2563EB',
  },
  FOC: {
    code: 'FOC',
    name: 'Faculty of Computing',
    shortName: 'Computing',
    primary: '#0E7490',
    dark: '#164E63',
    secondary: '#22D3EE',
    light: '#CFFAFE',
    onPrimary: '#FFFFFF',
    ring: '#0E7490',
  },
  FOE: {
    code: 'FOE',
    name: 'Faculty of Engineering',
    shortName: 'Engineering',
    primary: '#C2410C',
    dark: '#9A3412',
    secondary: '#FB923C',
    light: '#FFEDD5',
    onPrimary: '#FFFFFF',
    ring: '#C2410C',
  },
  FOS: {
    code: 'FOS',
    name: 'Faculty of Science',
    shortName: 'Science',
    primary: '#047857',
    dark: '#064E3B',
    secondary: '#34D399',
    light: '#D1FAE5',
    onPrimary: '#FFFFFF',
    ring: '#047857',
  },
};

export const FACULTY_THEME_LIST: FacultyTheme[] = [
  FACULTY_THEMES.ALL,
  FACULTY_THEMES.FOB,
  FACULTY_THEMES.FOC,
  FACULTY_THEMES.FOE,
  FACULTY_THEMES.FOS,
];

export function isFacultyCode(value: string | null | undefined): value is FacultyCode {
  if (!value) return false;
  return value.toUpperCase() in FACULTY_THEMES;
}

export function normalizeFacultyCode(value: string | null | undefined): FacultyCode {
  if (!value) return DEFAULT_FACULTY_CODE;
  const upper = value.toUpperCase();
  return upper in FACULTY_THEMES ? (upper as FacultyCode) : DEFAULT_FACULTY_CODE;
}

export function getFacultyTheme(code?: string | null): FacultyTheme {
  return FACULTY_THEMES[normalizeFacultyCode(code)];
}
