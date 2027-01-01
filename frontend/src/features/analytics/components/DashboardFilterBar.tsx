import * as React from 'react';
import {
  Bookmark,
  ChevronDown,
  Filter,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import type {
  DashboardFilterOptions,
  DashboardFilterState,
  SavedDashboardView,
} from '../types/analytics.types';

export interface DashboardFilterBarProps {
  filters: DashboardFilterState;
  options: DashboardFilterOptions | null;
  savedViews: SavedDashboardView[];
  /** Read-only label synced from the global TopBar FacultySelector. */
  activeFacultyLabel?: string | null;
  onClearFacultyScope?: () => void;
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
  activeFacultyLabel,
  onClearFacultyScope,
  onUpdateFilter,
  onReset,
  onSaveView,
  onApplyView,
  onDeleteView,
}: DashboardFilterBarProps) {
  const [moreOpen, setMoreOpen] = React.useState(false);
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

  const activeAdvancedCount = React.useMemo(() => {
    let count = 0;
    if (filters.programmeId) count += 1;
    if (filters.courseId) count += 1;
    if (filters.examType) count += 1;
    if (filters.gradeCategory) count += 1;
    if (filters.registrationStatus) count += 1;
    if (filters.appealStatus) count += 1;
    if (filters.dateFrom || filters.dateTo) count += 1;
    return count;
  }, [filters]);

  const activeChips = React.useMemo(() => {
    const chips: Array<{ key: keyof DashboardFilterState; label: string }> = [];
    if (filters.academicYearId) {
      const year = options?.academicYears.find((y) => y.id === filters.academicYearId);
      chips.push({
        key: 'academicYearId',
        label: year ? `Year: ${year.yearLabel}` : 'Academic Year',
      });
    }
    if (filters.semesterId) {
      const sem = options?.semesters.find((s) => s.id === filters.semesterId);
      chips.push({
        key: 'semesterId',
        label: sem ? sem.label : 'Semester',
      });
    }
    if (filters.facultyId) {
      const fac = options?.faculties.find((f) => f.id === filters.facultyId);
      chips.push({
        key: 'facultyId',
        label: fac ? fac.name : 'Faculty',
      });
    }
    if (filters.departmentId) {
      const dept = options?.departments.find((d) => d.id === filters.departmentId);
      chips.push({
        key: 'departmentId',
        label: dept ? dept.name : 'Department',
      });
    }
    if (filters.programmeId) {
      const prog = options?.programmes.find((p) => p.id === filters.programmeId);
      chips.push({
        key: 'programmeId',
        label: prog ? prog.code : 'Programme',
      });
    }
    if (filters.courseId) {
      const course = options?.courses.find((c) => c.id === filters.courseId);
      chips.push({
        key: 'courseId',
        label: course ? course.code : 'Course',
      });
    }
    if (filters.examType) {
      chips.push({ key: 'examType', label: `Exam: ${filters.examType}` });
    }
    if (filters.gradeCategory) {
      chips.push({ key: 'gradeCategory', label: `Grade: ${filters.gradeCategory}` });
    }
    if (filters.registrationStatus) {
      chips.push({
        key: 'registrationStatus',
        label: `Reg: ${filters.registrationStatus}`,
      });
    }
    if (filters.appealStatus) {
      chips.push({ key: 'appealStatus', label: `Appeal: ${filters.appealStatus}` });
    }
    if (filters.dateFrom || filters.dateTo) {
      const from = filters.dateFrom ?? '...';
      const to = filters.dateTo ?? '...';
      chips.push({ key: 'dateFrom', label: `Dates: ${from} – ${to}` });
    }
    return chips;
  }, [filters, options]);

  const selectCls =
    'h-8 rounded-lg border border-border bg-card px-2.5 text-[12px] text-ink-primary transition-colors hover:border-border-strong focus:outline-none focus:ring-2 focus:ring-focus';

  return (
    <section
      aria-label="Dashboard filters"
      className="rounded-xl border border-border bg-card p-3 shadow-[0_1px_2px_rgba(23,43,77,0.04)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 pr-1 text-[12px] font-medium text-ink-secondary">
            <Filter className="h-3.5 w-3.5 text-brand-primary" aria-hidden="true" />
            <span>Filters</span>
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

          {activeFacultyLabel && (
            <button
              type="button"
              onClick={onClearFacultyScope}
              title="Scoped via header Faculty Selector. Click to reset to All Faculties."
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-brand-primary/25 bg-brand-primary-light px-2.5 text-[12px] font-medium text-[var(--faculty-dark,#0F2947)] transition-colors hover:opacity-90"
            >
              <span
                aria-hidden="true"
                className="h-2 w-2 rounded-full bg-brand-primary"
              />
              <span>Scope: {activeFacultyLabel}</span>
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          )}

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
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen((v) => !v)}
            className={cn(
              'h-8 border-border bg-card text-[12px] text-ink-primary hover:bg-surface',
              moreOpen && 'border-brand-primary/40 bg-brand-primary-light text-[var(--faculty-dark,#0F2947)]',
            )}
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-ink-secondary" aria-hidden="true" />
            <span>
              More filters
              {activeAdvancedCount > 0 ? ` (${activeAdvancedCount})` : ''}
            </span>
            <ChevronDown
              className={cn(
                'h-3.5 w-3.5 text-ink-secondary transition-transform',
                moreOpen && 'rotate-180',
              )}
              aria-hidden="true"
            />
          </Button>
        </div>

        {/* Saved Views & Reset */}
        <div className="flex flex-wrap items-center gap-2">
          {savedViews.length > 0 && (
            <select
              aria-label="Saved views"
              value=""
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
                onSaveView(viewName.trim());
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
                autoFocus
                className="h-8 w-36 rounded-lg border border-border bg-card px-2.5 text-[12px] text-ink-primary placeholder:text-ink-secondary focus:outline-none focus:ring-2 focus:ring-focus"
              />
              <Button
                type="submit"
                size="sm"
                className="h-8 bg-brand-primary text-white hover:bg-brand-primary-hover"
              >
                Save
              </Button>
              <button
                type="button"
                onClick={() => setShowSaveInput(false)}
                className="rounded-md p-1.5 text-ink-secondary hover:bg-surface hover:text-ink-primary"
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
              className="h-8 border-border bg-card text-[12px] text-ink-primary hover:bg-surface"
            >
              <Bookmark className="h-3.5 w-3.5 text-ink-secondary" aria-hidden="true" />
              <span>Save view</span>
            </Button>
          )}

          {activeChips.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onReset}
              className="h-8 text-[12px] text-ink-secondary hover:bg-surface hover:text-ink-primary"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset</span>
            </Button>
          )}
        </div>
      </div>

      {/* Expandable More Filters Panel */}
      {moreOpen && (
        <div className="mt-3 grid grid-cols-1 gap-2.5 border-t border-border pt-3 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-8">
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
              <span className="text-[11px] font-medium text-ink-secondary">
                Saved views:
              </span>
              {savedViews.map((v) => (
                <span
                  key={v.id}
                  className="inline-flex items-center gap-1 rounded-md border border-border bg-surface px-2 py-0.5 text-[11px] text-ink-primary"
                >
                  <button
                    type="button"
                    onClick={() => onApplyView(v)}
                    className="font-medium hover:text-[#2563EB] hover:underline"
                  >
                    {v.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteView(v.id)}
                    aria-label={`Delete ${v.name}`}
                    className="text-ink-secondary hover:text-status-rejected-text"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Active Filter Chips */}
      {activeChips.length > 0 && (
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-border/70 pt-2.5">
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
              className="inline-flex items-center gap-1 rounded-full border border-brand-primary/25 bg-brand-primary-light px-2.5 py-0.5 text-[11px] font-medium text-[var(--faculty-dark,#0F2947)] transition-colors hover:opacity-90"
            >
              <span>{chip.label}</span>
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
