import { describe, expect, it } from 'vitest';
import { cn, formatCount, formatPercent } from './utils';

describe('utils', () => {
  it('merges conditional and conflicting Tailwind classes', () => {
    expect(cn('px-2 py-1', 'px-4')).toBe('py-1 px-4');
    expect(cn('text-sm', false && 'hidden', undefined, 'font-medium')).toBe(
      'text-sm font-medium',
    );
  });

  it('formats counts with grouping separators', () => {
    expect(formatCount(0)).toBe('0');
    expect(formatCount(1234)).toBe('1,234');
  });

  it('formats percentages safely', () => {
    expect(formatPercent(87.5)).toContain('87.5');
    expect(formatPercent(0)).toContain('0');
  });
});
