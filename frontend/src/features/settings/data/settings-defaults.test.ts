import { describe, expect, it } from 'vitest';
import {
  SETTINGS_GROUPS,
  SETTINGS_SECTIONS,
} from './settings-defaults';

describe('settings-defaults', () => {
  it('exposes all 21 enterprise settings sections', () => {
    expect(SETTINGS_SECTIONS.length).toBe(21);
  });

  it('organizes sections into 5 top-level categories with no duplicate section ids', () => {
    expect(SETTINGS_GROUPS.length).toBe(5);
    const ids = SETTINGS_SECTIONS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('maps every section to a valid category groupId', () => {
    const validGroups = new Set(SETTINGS_GROUPS.map((g) => g.id));
    for (const section of SETTINGS_SECTIONS) {
      expect(validGroups.has(section.groupId), section.id).toBe(true);
    }
  });
});
