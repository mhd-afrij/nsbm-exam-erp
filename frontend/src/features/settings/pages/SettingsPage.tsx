import * as React from 'react';
import { PERMISSIONS, type Permission, type Role } from '@nsbm/shared';
import { useAuth } from '@/lib/auth-context';
import { useToast } from '@/components/ui/Toast';
import { SkeletonBlock, SkeletonLine, SkeletonReveal } from '@/components/ui/SkeletonReveal';
import { SettingsCategoryNavigation } from '../components/SettingsCategoryNavigation';
import { SettingsHeader } from '../components/SettingsHeader';
import { SettingsHistoryDrawer } from '../components/SettingsHistoryDrawer';
import { SettingsSectionTabs } from '../components/SettingsSectionTabs';
import { UnsavedChangesBar } from '../components/UnsavedChangesBar';
import { SettingsSectionRenderer } from '../components/sections/SettingsSectionRenderer';
import {
  DEFAULT_CATEGORY_SETTINGS,
  DEFAULT_ROLES_DATA,
  SETTINGS_GROUPS,
  SETTINGS_SECTIONS,
} from '../data/settings-defaults';
import { settingsService } from '../services/settings.service';
import type {
  CategorySettingsMap,
  GradeScaleVersion,
  RoleDefinition,
  SettingsGroupId,
  SettingsSectionId,
} from '../types/settings.types';

function mergeWithDefaults(remote: CategorySettingsMap): CategorySettingsMap {
  const merged: CategorySettingsMap = {};
  for (const [cat, defaults] of Object.entries(DEFAULT_CATEGORY_SETTINGS)) {
    merged[cat] = { ...defaults, ...(remote[cat] ?? {}) };
  }
  for (const [cat, vals] of Object.entries(remote)) {
    if (!merged[cat]) merged[cat] = { ...vals };
  }
  return merged;
}

export function SettingsPage() {
  const { hasPermission } = useAuth();
  const toast = useToast();
  const canManage = hasPermission(PERMISSIONS.SETTINGS_MANAGE);

  const [activeSection, setActiveSection] = React.useState<SettingsSectionId>('general');
  const [searchQuery, setSearchQuery] = React.useState('');

  const [savedCategories, setSavedCategories] = React.useState<CategorySettingsMap>(() =>
    mergeWithDefaults({}),
  );
  const [draftCategories, setDraftCategories] = React.useState<CategorySettingsMap>(() =>
    mergeWithDefaults({}),
  );

  const [gradeScales, setGradeScales] = React.useState<GradeScaleVersion[]>([]);
  const [savedRoles, setSavedRoles] = React.useState<RoleDefinition[]>(DEFAULT_ROLES_DATA);
  const [draftRoles, setDraftRoles] = React.useState<RoleDefinition[]>(DEFAULT_ROLES_DATA);

  const [isLoading, setIsLoading] = React.useState(true);
  const [lastSyncedAt, setLastSyncedAt] = React.useState<Date | null>(null);
  const [loadWarning, setLoadWarning] = React.useState<string | null>(null);
  const [isSaving, setIsSaving] = React.useState(false);

  const [historyKey, setHistoryKey] = React.useState<string | null>(null);

  const loadAll = React.useCallback(async () => {
    setIsLoading(true);
    setLoadWarning(null);
    try {
      const [catRes, scalesRes, rolesRes] = await Promise.allSettled([
        settingsService.getCategories(),
        settingsService.listGradeScales(),
        settingsService.listRoles(),
      ]);

      if (catRes.status === 'fulfilled') {
        const merged = mergeWithDefaults(catRes.value);
        setSavedCategories(merged);
        setDraftCategories(merged);
        setLastSyncedAt(new Date());
      } else {
        setLoadWarning(
          'Some settings endpoints returned defaults because the server configuration API is not yet seeded.',
        );
      }

      if (scalesRes.status === 'fulfilled') {
        setGradeScales(scalesRes.value);
      }

      if (rolesRes.status === 'fulfilled' && rolesRes.value.length > 0) {
        setSavedRoles(rolesRes.value);
        setDraftRoles(rolesRes.value);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const refreshScales = React.useCallback(async () => {
    try {
      const list = await settingsService.listGradeScales();
      setGradeScales(list);
    } catch {
      // Keep existing scales if refresh fails
    }
  }, []);

  const handleFieldChange = React.useCallback(
    (category: string, key: string, value: unknown) => {
      setDraftCategories((prev) => ({
        ...prev,
        [category]: {
          ...(prev[category] ?? {}),
          [key]: value,
        },
      }));
    },
    [],
  );

  const handleToggleRolePermission = React.useCallback((role: Role, permission: Permission) => {
    setDraftRoles((prev) =>
      prev.map((r) => {
        if (r.role !== role) return r;
        const exists = r.permissions.includes(permission);
        return {
          ...r,
          permissions: exists
            ? r.permissions.filter((p) => p !== permission)
            : [...r.permissions, permission],
        };
      }),
    );
  }, []);

  const dirtySections = React.useMemo(() => {
    const dirty = new Set<SettingsSectionId>();
    for (const section of SETTINGS_SECTIONS) {
      if (section.id === 'roles-permissions') {
        if (JSON.stringify(draftRoles) !== JSON.stringify(savedRoles)) {
          dirty.add('roles-permissions');
        }
        continue;
      }
      if (!section.categoryKey) continue;
      const a = savedCategories[section.categoryKey] ?? {};
      const b = draftCategories[section.categoryKey] ?? {};
      if (JSON.stringify(a) !== JSON.stringify(b)) {
        dirty.add(section.id);
      }
    }
    return dirty;
  }, [savedCategories, draftCategories, savedRoles, draftRoles]);

  const dirtyGroups = React.useMemo(() => {
    const groups = new Set<SettingsGroupId>();
    for (const section of SETTINGS_SECTIONS) {
      if (dirtySections.has(section.id)) {
        groups.add(section.groupId);
      }
    }
    return groups;
  }, [dirtySections]);

  React.useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (dirtySections.size > 0) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [dirtySections.size]);

  const activeMeta = React.useMemo(
    () => SETTINGS_SECTIONS.find((s) => s.id === activeSection) ?? SETTINGS_SECTIONS[0],
    [activeSection],
  );

  const activeGroup = React.useMemo(
    () => SETTINGS_GROUPS.find((g) => g.id === activeMeta.groupId) ?? SETTINGS_GROUPS[0],
    [activeMeta],
  );

  const categorySections = React.useMemo(
    () => SETTINGS_SECTIONS.filter((s) => s.groupId === activeGroup.id),
    [activeGroup.id],
  );

  const handleSelectGroup = (groupId: SettingsGroupId) => {
    const first = SETTINGS_SECTIONS.find((s) => s.groupId === groupId);
    if (first) setActiveSection(first.id);
  };

  const activeChangedCount = React.useMemo(() => {
    if (activeSection === 'roles-permissions') {
      let count = 0;
      for (let i = 0; i < draftRoles.length; i++) {
        if (JSON.stringify(draftRoles[i]?.permissions) !== JSON.stringify(savedRoles[i]?.permissions)) {
          count += 1;
        }
      }
      return count;
    }
    if (!activeMeta.categoryKey) return 0;
    const saved = savedCategories[activeMeta.categoryKey] ?? {};
    const draft = draftCategories[activeMeta.categoryKey] ?? {};
    const keys = new Set([...Object.keys(saved), ...Object.keys(draft)]);
    let diff = 0;
    for (const k of keys) {
      if (JSON.stringify(saved[k]) !== JSON.stringify(draft[k])) diff += 1;
    }
    return diff;
  }, [activeSection, activeMeta, savedCategories, draftCategories, savedRoles, draftRoles]);

  const handleDiscard = () => {
    if (activeSection === 'roles-permissions') {
      setDraftRoles(savedRoles);
    } else if (activeMeta.categoryKey) {
      const catKey = activeMeta.categoryKey;
      setDraftCategories((prev) => ({
        ...prev,
        [catKey]: { ...(savedCategories[catKey] ?? {}) },
      }));
    }
    toast.info('Changes discarded', `Reverted unsaved edits in ${activeMeta.label}.`);
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      if (activeSection === 'roles-permissions') {
        const changedRoles = draftRoles.filter(
          (r, idx) => JSON.stringify(r.permissions) !== JSON.stringify(savedRoles[idx]?.permissions),
        );
        await Promise.all(
          changedRoles.map((r) => settingsService.updateRolePermissions(r.role, r.permissions)),
        );
        setSavedRoles(draftRoles);
        setLastSyncedAt(new Date());
        toast.success('Role permissions saved', `Updated ${changedRoles.length} role(s).`);
        return;
      }

      if (activeMeta.categoryKey) {
        const catKey = activeMeta.categoryKey;
        const payload = draftCategories[catKey] ?? {};
        await settingsService.updateCategory(catKey, payload);
        setSavedCategories((prev) => ({
          ...prev,
          [catKey]: { ...payload },
        }));
        setLastSyncedAt(new Date());
        toast.success('Settings saved', `${activeMeta.label} configuration updated.`);
      }
    } catch {
      toast.error(
        'Save failed',
        `Unable to persist ${activeMeta.label} changes. Check your permissions or network connection.`,
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-content">
      <SettingsHeader
        activeGroupLabel={activeGroup.label}
        activeSectionLabel={activeMeta.label}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onSelectSection={setActiveSection}
        canManage={canManage}
        isLoading={isLoading}
        lastSyncedAt={lastSyncedAt}
        totalDirtyCount={dirtySections.size}
        onSync={() => void loadAll()}
      />

      {loadWarning && (
        <div className="mb-4 rounded-control border border-status-review-border bg-status-review-bg px-4 py-2.5 text-[12px] text-status-review">
          {loadWarning}
        </div>
      )}

      {/* Horizontal 5-Category Navigation */}
      <SettingsCategoryNavigation
        activeGroupId={activeGroup.id}
        onSelectGroup={handleSelectGroup}
        dirtyGroups={dirtyGroups}
      />

      {/* Contextual Sub-Navigation Tabs for the Selected Category */}
      <SettingsSectionTabs
        sections={categorySections}
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        dirtySections={dirtySections}
      />

      {/* Full-Width Settings Content Area */}
      <main className="min-w-0 pb-14">
        <SkeletonReveal
          loading={isLoading}
          ariaLabel="Loading settings configuration"
          skeleton={
            <div className="space-y-4 rounded-card border border-border bg-card p-6">
              <SkeletonLine width="1/3" className="h-6" />
              <SkeletonLine width="2/3" className="h-4" />
              <div className="mt-6 space-y-3">
                {Array.from({ length: 5 }).map((_, i) => (
                  <SkeletonBlock key={i} className="h-12 w-full rounded-lg" />
                ))}
              </div>
            </div>
          }
        >
          <SettingsSectionRenderer
            sectionId={activeSection}
            categories={draftCategories}
            gradeScales={gradeScales}
            roles={draftRoles}
            canManage={canManage}
            onFieldChange={handleFieldChange}
            onToggleRolePermission={handleToggleRolePermission}
            onRefreshScales={refreshScales}
            onOpenHistory={(key) => setHistoryKey(key)}
          />
        </SkeletonReveal>

        <UnsavedChangesBar
          visible={canManage && dirtySections.has(activeSection)}
          sectionLabel={activeMeta.label}
          changedCount={activeChangedCount}
          highImpact={activeMeta.highImpact}
          isSaving={isSaving}
          onDiscard={handleDiscard}
          onSave={handleSave}
        />
      </main>

      <SettingsHistoryDrawer
        open={Boolean(historyKey)}
        onOpenChange={(o) => !o && setHistoryKey(null)}
        settingKey={historyKey}
        onRolledBack={() => void loadAll()}
      />
    </div>
  );
}
