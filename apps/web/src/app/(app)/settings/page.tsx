'use client';

import * as React from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { PERMISSIONS } from '@nsbm/shared';
import { ApiError, apiGet, apiPatch, apiPost } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { formatDateTime } from '@/lib/utils';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/Tabs';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/Dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/Table';
import { useToast } from '@/components/ui/Toast';

interface SystemSetting {
  key: string;
  value: unknown;
  description?: string;
  updatedAt?: string;
}

interface GradeBand {
  grade: string;
  minMark: number;
  maxMark: number;
  gradePoint: number;
}

interface GradeScaleVersion {
  id: string;
  name: string;
  version?: number;
  isActive?: boolean;
  bands: GradeBand[];
  createdAt?: string;
}

const DEFAULT_BANDS: GradeBand[] = [
  { grade: 'A+', minMark: 85, maxMark: 100, gradePoint: 4.0 },
  { grade: 'A', minMark: 70, maxMark: 84, gradePoint: 4.0 },
  { grade: 'A-', minMark: 65, maxMark: 69, gradePoint: 3.7 },
  { grade: 'B+', minMark: 60, maxMark: 64, gradePoint: 3.3 },
  { grade: 'B', minMark: 55, maxMark: 59, gradePoint: 3.0 },
  { grade: 'C', minMark: 45, maxMark: 54, gradePoint: 2.0 },
  { grade: 'F', minMark: 0, maxMark: 44, gradePoint: 0.0 },
];

export default function SettingsPage() {
  const { hasPermission } = useAuth();
  const toast = useToast();
  const canManage = hasPermission(PERMISSIONS.SETTINGS_MANAGE);

  const [settings, setSettings] = React.useState<SystemSetting[]>([]);
  const [gradeScales, setGradeScales] = React.useState<GradeScaleVersion[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  // Edit setting dialog
  const [editingSetting, setEditingSetting] = React.useState<SystemSetting | null>(null);
  const [settingValue, setSettingValue] = React.useState('');
  const [savingSetting, setSavingSetting] = React.useState(false);

  // Create grade scale dialog
  const [scaleModalOpen, setScaleModalOpen] = React.useState(false);
  const [scaleName, setScaleName] = React.useState('');
  const [bands, setBands] = React.useState<GradeBand[]>(DEFAULT_BANDS);
  const [savingScale, setSavingScale] = React.useState(false);

  const loadAll = React.useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [settingsRes, scalesRes] = await Promise.allSettled([
        apiGet<{ items?: SystemSetting[] } | SystemSetting[]>('/api/v1/settings'),
        apiGet<{ items?: GradeScaleVersion[] } | GradeScaleVersion[]>('/api/v1/grade-scales'),
      ]);

      if (settingsRes.status === 'fulfilled') {
        const val = settingsRes.value;
        setSettings(Array.isArray(val) ? val : (val.items ?? []));
      } else {
        setError('Unable to load system settings.');
      }

      if (scalesRes.status === 'fulfilled') {
        const val = scalesRes.value;
        setGradeScales(Array.isArray(val) ? val : (val.items ?? []));
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const openEditSetting = (s: SystemSetting) => {
    setEditingSetting(s);
    setSettingValue(typeof s.value === 'string' ? s.value : JSON.stringify(s.value));
  };

  const saveSetting = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSetting) return;
    setSavingSetting(true);
    try {
      let parsed: unknown = settingValue;
      try {
        parsed = JSON.parse(settingValue);
      } catch {
        // Keep string value
      }
      await apiPatch(`/api/v1/settings/${encodeURIComponent(editingSetting.key)}`, {
        value: parsed,
      });
      toast.success('Setting updated');
      setEditingSetting(null);
      await loadAll();
    } catch (err) {
      toast.error('Update failed', err instanceof ApiError ? err.message : 'Try again.');
    } finally {
      setSavingSetting(false);
    }
  };

  const updateBand = (idx: number, field: keyof GradeBand, raw: string) => {
    setBands((prev) =>
      prev.map((b, i) =>
        i === idx
          ? {
              ...b,
              [field]: field === 'grade' ? raw : Number(raw),
            }
          : b,
      ),
    );
  };

  const saveGradeScale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scaleName.trim()) {
      toast.error('Validation error', 'Enter a grade scale name.');
      return;
    }
    setSavingScale(true);
    try {
      await apiPost('/api/v1/grade-scales', { name: scaleName.trim(), bands });
      toast.success('Grade scale version created');
      setScaleModalOpen(false);
      setScaleName('');
      await loadAll();
    } catch (err) {
      toast.error('Save failed', err instanceof ApiError ? err.message : 'Try again.');
    } finally {
      setSavingScale(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="System settings & grade scales"
        description="Review university configuration parameters and versioned grading scales."
      />

      <Tabs defaultValue="settings">
        <TabsList>
          <TabsTrigger value="settings">System settings</TabsTrigger>
          <TabsTrigger value="grade-scales">Grade scales</TabsTrigger>
        </TabsList>

        <TabsContent value="settings">
          <Card className="overflow-hidden">
            {error ? (
              <div className="p-6 text-center text-[13px] text-status-rejected">{error}</div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-surface">
                    <TableHead>Setting key</TableHead>
                    <TableHead>Value</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead>Last updated</TableHead>
                    {canManage && <TableHead className="text-right">Action</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoading ? (
                    Array.from({ length: 4 }).map((_, i) => (
                      <TableRow key={i}>
                        <TableCell colSpan={canManage ? 5 : 4}>
                          <div className="h-4 w-1/2 animate-pulse rounded bg-surface" />
                        </TableCell>
                      </TableRow>
                    ))
                  ) : settings.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={canManage ? 5 : 4} className="py-10 text-center text-ink-secondary">
                        No system settings configured yet.
                      </TableCell>
                    </TableRow>
                  ) : (
                    settings.map((s) => (
                      <TableRow key={s.key}>
                        <TableCell className="font-semibold text-ink-primary">{s.key}</TableCell>
                        <TableCell className="tabular-nums">
                          {typeof s.value === 'string' ? s.value : JSON.stringify(s.value)}
                        </TableCell>
                        <TableCell className="text-ink-secondary">{s.description ?? '—'}</TableCell>
                        <TableCell className="tabular-nums text-ink-secondary">
                          {formatDateTime(s.updatedAt)}
                        </TableCell>
                        {canManage && (
                          <TableCell className="text-right">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openEditSetting(s)}
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Edit</span>
                            </Button>
                          </TableCell>
                        )}
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            )}
          </Card>
        </TabsContent>

        <TabsContent value="grade-scales">
          <div className="mb-4 flex justify-end">
            {canManage && (
              <Button onClick={() => setScaleModalOpen(true)}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Create grade scale version</span>
              </Button>
            )}
          </div>

          {gradeScales.length === 0 ? (
            <Card className="p-8 text-center text-[13px] text-ink-secondary">
              No grade scale versions found.
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {gradeScales.map((scale) => (
                <Card key={scale.id}>
                  <CardHeader className="flex-row items-center justify-between">
                    <div>
                      <CardTitle>{scale.name}</CardTitle>
                      {scale.createdAt && (
                        <p className="text-[12px] text-ink-secondary">
                          Created {formatDateTime(scale.createdAt)}
                        </p>
                      )}
                    </div>
                    {scale.isActive && <Badge variant="approved">Active</Badge>}
                  </CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader>
                        <TableRow className="hover:bg-surface">
                          <TableHead>Grade</TableHead>
                          <TableHead>Marks range</TableHead>
                          <TableHead>Grade points</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {scale.bands?.map((b, idx) => (
                          <TableRow key={`${scale.id}-${idx}`}>
                            <TableCell className="font-semibold">{b.grade}</TableCell>
                            <TableCell className="tabular-nums">
                              {b.minMark}–{b.maxMark}
                            </TableCell>
                            <TableCell className="tabular-nums">{b.gradePoint.toFixed(2)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Edit Setting Dialog */}
      <Dialog
        open={Boolean(editingSetting)}
        onOpenChange={(open) => !open && setEditingSetting(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit setting</DialogTitle>
            <DialogDescription>{editingSetting?.key}</DialogDescription>
          </DialogHeader>
          <form onSubmit={saveSetting} className="space-y-4">
            <Input
              label="Value"
              required
              value={settingValue}
              onChange={(e) => setSettingValue(e.target.value)}
            />
            <DialogFooter>
              <Button variant="outline" onClick={() => setEditingSetting(null)}>
                Cancel
              </Button>
              <Button type="submit" isLoading={savingSetting}>
                Save changes
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Create Grade Scale Dialog */}
      <Dialog open={scaleModalOpen} onOpenChange={setScaleModalOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Create grade scale version</DialogTitle>
            <DialogDescription>
              Grade scales are versioned so historical transcripts keep their original calculation rules.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={saveGradeScale} className="space-y-4">
            <Input
              label="Scale name"
              placeholder="NSBM Standard 4.0 Scale (2027)"
              required
              value={scaleName}
              onChange={(e) => setScaleName(e.target.value)}
            />

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-[13px] font-medium text-ink-primary">Grade bands</p>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    setBands((prev) => [
                      ...prev,
                      { grade: '', minMark: 0, maxMark: 0, gradePoint: 0 },
                    ])
                  }
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add band</span>
                </Button>
              </div>
              <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                {bands.map((band, idx) => (
                  <div key={idx} className="grid grid-cols-12 items-end gap-2">
                    <div className="col-span-3">
                      <Input
                        label={idx === 0 ? 'Grade' : undefined}
                        value={band.grade}
                        onChange={(e) => updateBand(idx, 'grade', e.target.value)}
                      />
                    </div>
                    <div className="col-span-3">
                      <Input
                        label={idx === 0 ? 'Min mark' : undefined}
                        type="number"
                        value={band.minMark}
                        onChange={(e) => updateBand(idx, 'minMark', e.target.value)}
                      />
                    </div>
                    <div className="col-span-3">
                      <Input
                        label={idx === 0 ? 'Max mark' : undefined}
                        type="number"
                        value={band.maxMark}
                        onChange={(e) => updateBand(idx, 'maxMark', e.target.value)}
                      />
                    </div>
                    <div className="col-span-2">
                      <Input
                        label={idx === 0 ? 'GP' : undefined}
                        type="number"
                        step="0.1"
                        value={band.gradePoint}
                        onChange={(e) => updateBand(idx, 'gradePoint', e.target.value)}
                      />
                    </div>
                    <div className="col-span-1 flex justify-end">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setBands((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label="Remove grade band"
                        className="text-status-rejected"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setScaleModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" isLoading={savingScale}>
                Create grade scale
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
