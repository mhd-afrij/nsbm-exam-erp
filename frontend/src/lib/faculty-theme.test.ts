import { describe, expect, it } from 'vitest';
import {
  DEFAULT_FACULTY_CODE,
  FACULTY_THEME_LIST,
  FACULTY_THEMES,
  getFacultyTheme,
  isFacultyCode,
  normalizeFacultyCode,
} from './faculty-theme';

function srgbToLinear(channel: number): number {
  const c = channel / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function relativeLuminance(hex: string): number {
  const n = parseInt(hex.replace('#', ''), 16);
  const r = srgbToLinear((n >> 16) & 255);
  const g = srgbToLinear((n >> 8) & 255);
  const b = srgbToLinear(n & 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(fg: string, bg: string): number {
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

describe('faculty-theme', () => {
  it('defines ALL plus all four NSBM faculties', () => {
    expect(FACULTY_THEME_LIST.map((t) => t.code)).toEqual([
      'ALL',
      'FOB',
      'FOC',
      'FOE',
      'FOS',
    ]);
  });

  it('validates faculty codes case-insensitively', () => {
    expect(isFacultyCode('FOB')).toBe(true);
    expect(isFacultyCode('foc')).toBe(true);
    expect(isFacultyCode('UNKNOWN')).toBe(false);
    expect(isFacultyCode(null)).toBe(false);
  });

  it('normalizes unknown or empty codes to DEFAULT_FACULTY_CODE', () => {
    expect(normalizeFacultyCode(undefined)).toBe(DEFAULT_FACULTY_CODE);
    expect(normalizeFacultyCode('')).toBe(DEFAULT_FACULTY_CODE);
    expect(normalizeFacultyCode('invalid')).toBe(DEFAULT_FACULTY_CODE);
    expect(normalizeFacultyCode('foe')).toBe('FOE');
  });

  it('returns canonical theme metadata via getFacultyTheme', () => {
    expect(getFacultyTheme('FOS')).toBe(FACULTY_THEMES.FOS);
    expect(getFacultyTheme('missing')).toBe(FACULTY_THEMES.ALL);
  });

  it('passes WCAG AA contrast (4.5:1) for onPrimary text on every faculty primary fill', () => {
    for (const theme of FACULTY_THEME_LIST) {
      const ratio = contrastRatio(theme.onPrimary, theme.primary);
      expect(ratio, `${theme.code} (${theme.onPrimary} on ${theme.primary})`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('passes WCAG AA contrast (4.5:1) for dark accent text on every faculty light tint', () => {
    for (const theme of FACULTY_THEME_LIST) {
      const ratio = contrastRatio(theme.dark, theme.light);
      expect(ratio, `${theme.code} (${theme.dark} on ${theme.light})`).toBeGreaterThanOrEqual(4.5);
    }
  });
});
