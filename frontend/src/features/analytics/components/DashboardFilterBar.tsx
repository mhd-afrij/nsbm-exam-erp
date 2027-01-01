import * as React from 'react';
import {
  Bookmark,
  Filter,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import type {
  DashboardFilterOptions,
  DashboardFilterState,
  SavedDashboardView,
} from '../types/analytics.types';

interface DashboardFilterBarProps {
  filters: DashboardFilterState;
  options: DashboardFilterOptions | null;
  savedViews: SavedDashboardView[];
  onUpdateFilter: <K extends keyof DashboardFilterState>(
    key: K,
    value: DashboardFilterState[K],
  ) => void;
  onReset: () => void;
  onSaveView: (name: string) => void;
  onApplyView: (view: SavedDashboardView) => void;
  onDeleteView: (id: string) => void;
}

export function DashboardFilterBar({
  filters,
  options,
  savedViews,
  onUpdateFilter,
  onReset,
  onSaveView,
  onApplyView,
  onDeleteView,
}: DashboardFilterBarProps) {
  const [expanded, setExpanded] = React.useState(false);
  const [viewName, setViewName] = React.useState('');
  const [showSaveInput, setShowSaveInput] = React.useState(false);

  const filteredDepartments = React.useMemo(() => {
    if (!options) return [];
    if (!filters.facultyId) return options.departments;
    return options.departments.filter((d) => d.facultyId === filters.facultyId);
  }, [options, filters.facultyId]);

  const filteredProgrammes = React.useMemo(() => {
    if (!options) return [];
    if (!filters.departmentId) return options.programmes;
    return options.programmes.filter(
      (p) => p.departmentId === filters.departmentId,
    );
  }, [options, filters.departmentId]);

  const activeChips = React.useMemo(() => {
    const chips: Array<{ key: keyof DashboardFilterState; label: string }> = [];
    if (filters.academicYearId) chips.push({ key: 'academicYearId', label: 'Academic Year' });
    if (filters.semesterId) chips.push({ key: 'semesterId', label: 'Semester' });
    if (filters.facultyId) chips.push({ key: 'facultyId', label: 'Faculty' });
    if (filters.departmentId) chips.push({ key: 'departmentId', label: 'Department' });
    if (filters.programmeId) chips.push({ key: 'programmeId', label: 'Programme' });
    if (filters.courseId) chips.push({ key: 'courseId', label: 'Course' });
    if (filters.examType) chips.push({ key: 'examType', label: `Exam: ${filters.examType}` });
    if (filters.gradeCategory) chips.push({ key: 'gradeCategory', label: `Grade: ${filters.gradeCategory}` });
    if (filters.registrationStatus) chips.push({ key: 'registrationStatus', label: `Reg: ${filters.registrationStatus}` });
    if (filters.appealStatus) chips.push({ key: 'appealStatus', label: `Appeal: ${filters.appealStatus}` });
    if (filters.dateFrom || filters.dateTo) chips.push({ key: 'dateFrom', label: 'Date Range' });
    return chips;
  }, [filters]);

  const selectCls =
    'h-8 rounded-lg border border-border bg-card px-2.5 text-[12px] text-ink-primary focus:outline-none focus:ring-2 focus:ring-brand-primary dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';

  return (
    <div className="rounded-xl border border-border bg-card p-3.5 shadow-sm dark:border-slate-800 dark:bg-slate-900/90">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-ink-secondary dark:text-slate-300">
            <Filter className="h-3.5 w-3.5 text-brand-primary" aria-hidden="true" />
            <span>Global filters</span>
          </div>

          <select
            aria-label="Academic Year"
            value={filters.academicYearId ?? ''}
            onChange={(e) => onUpdateFilter('academicYearId', e.target.value)}
            className={selectCls}
          >
            <option value="">All Academic Years</option>
            {options?.academicYears.map((y) => (
              <option key={y.id} value={y.id}>
                {y.yearLabel}
              </option>
            ))}
          </select>

          <select
            aria-label="Semester"
            value={filters.semesterId ?? ''}
            onChange={(e) => onUpdateFilter('semesterId', e.target.value)}
            className={selectCls}
          >
            <option value="">All Semesters</option>
            {options?.semesters.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Faculty"
            value={filters.facultyId ?? ''}
            onChange={(e) => {
              onUpdateFilter('facultyId', e.target.value);
              onUpdateFilter('departmentId', undefined);
              onUpdateFilter('programmeId', undefined);
            }}
            className={selectCls}
          >
            <option value="">All Faculties</option>
            {options?.faculties.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Department"
            value={filters.departmentId ?? ''}
            onChange={(e) => {
              onUpdateFilter('departmentId', e.target.value);
              onUpdateFilter('programmeId', undefined);
            }}
            className={selectCls}
          >
            <option value="">All Departments</option>
            {filteredDepartments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setExpanded((v) => !v)}
          >
            {expanded ? 'Fewer filters' : 'More filters (12)'}
          </Button>
        </div>

        {/* Saved Views & Reset */}
        <div className="flex flex-wrap items-center gap-2">
          {savedViews.length > 0 && (
            <select
              aria-label="Saved views"
              defaultValue=""
              onChange={(e) => {
                const view = savedViews.find((v) => v.id === e.target.value);
                if (view) onApplyView(view);
              }}
              className={selectCls}
            >
              <option value="" disabled>
                Saved views ({savedViews.length})
              </option>
              {savedViews.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
          )}

          {showSaveInput ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!viewName.trim()) return;
                onSaveView(viewName);
                setViewName('');
                setShowSaveInput(false);
              }}
              className="flex items-center gap-1"
            >
              <input
                type="text"
                value={viewName}
                onChange={(e) => setViewName(e.target.value)}
                placeholder="View name..."
                className="h-8 w-36 rounded-lg border border-border bg-card px-2 text-[12px] dark:border-slate-700 dark:bg-slate-900"
              />
              <Button type="submit" size="sm">
                Save
              </Button>
              <button
                type="button"
                onClick={() => setShowSaveInput(false)}
                className="p-1 text-ink-muted hover:text-ink-primary"
                aria-label="Cancel save view"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </form>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowSaveInput(true)}
            >
              <Bookmark className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
              Save view
            </Button>
          )}

          {activeChips.length > 0 && (
            <Button type="button" variant="ghost" size="sm" onClick={onReset}>
              <RotateCcw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
              Reset
            </Button>
          )}
        </div>
      </div>

      {/* Expanded 12-filter row */}
      {expanded && (
        <div className="mt-3 grid grid-cols-1 gap-2 border-t border-border/70 pt-3 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-6 dark:border-slate-800">
          <select
            aria-label="Programme"
            value={filters.programmeId ?? ''}
            onChange={(e) => onUpdateFilter('programmeId', e.target.value)}
            className={selectCls}
          >
            <option value="">All Programmes</option>
            {filteredProgrammes.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} — {p.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Course"
            value={filters.courseId ?? ''}
            onChange={(e) => onUpdateFilter('courseId', e.target.value)}
            className={selectCls}
          >
            <option value="">All Courses</option>
            {options?.courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} — {c.title}
              </option>
            ))}
          </select>

          <select
            aria-label="Exam Type"
            value={filters.examType ?? ''}
            onChange={(e) => onUpdateFilter('examType', e.target.value)}
            className={selectCls}
          >
            <option value="">All Exam Types</option>
            {options?.examTypes.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <select
            aria-label="Grade Category"
            value={filters.gradeCategory ?? ''}
            onChange={(e) => onUpdateFilter('gradeCategory', e.target.value)}
            className={selectCls}
          >
            <option value="">All Grades</option>
            {options?.gradeCategories.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>

          <select
            aria-label="Registration Status"
            value={filters.registrationStatus ?? ''}
            onChange={(e) => onUpdateFilter('registrationStatus', e.target.value)}
            className={selectCls}
          >
            <option value="">All Reg Statuses</option>
            {options?.registrationStatuses.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            aria-label="Appeal Status"
            value={filters.appealStatus ?? ''}
            onChange={(e) => onUpdateFilter('appealStatus', e.target.value)}
            className={selectCls}
          >
            <option value="">All Appeal Statuses</option>
            {options?.appealStatuses.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <input
            type="date"
            aria-label="Date From"
            value={filters.dateFrom ?? ''}
            onChange={(e) => onUpdateFilter('dateFrom', e.target.value)}
            className={selectCls}
          />
          <input
            type="date"
            aria-label="Date To"
            value={filters.dateTo ?? ''}
            onChange={(e) => onUpdateFilter('dateTo', e.target.value)}
            className={selectCls}
          />

          {savedViews.length > 0 && (
            <div className="col-span-full flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-[11px] text-ink-muted">Manage views:</span>
              {savedViews.map((v) => (
                <span
                  key={v.id}
                  className="inline-flex items-center gap-1 rounded-md border border-border bg-surface px-2 py-0.5 text-[11px] dark:border-slate-700 dark:bg-slate-800"
                >
                  <button
                    type="button"
                    onClick={() => onApplyView(v)}
                    className="hover:underline"
                  >
                    {v.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteView(v.id)}
                    aria-label={`Delete ${v.name}`}
                    className="text-ink-muted hover:text-red-500"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Active Cross-Filter Chips */}
      {activeChips.length > 0 && (
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          {activeChips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={() => {
                if (chip.key === 'dateFrom') {
                  onUpdateFilter('dateFrom', undefined);
                  onUpdateFilter('dateTo', undefined);
                } else {
                  onUpdateFilter(chip.key, undefined);
                }
              }}
              className="inline-flex items-center gap-1 rounded-full bg-brand-primary-light px-2.5 py-0.5 text-[11px] font-medium text-brand-primary hover:bg-brand-primary/20 dark:bg-brand-primary/20 dark:text-blue-300"
            >
              <span>{chip.label}</span>
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
