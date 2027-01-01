import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { Check, ChevronDown, Lock } from 'lucide-react';
import { getFacultyTheme } from '@/lib/faculty-theme';
import { useFacultyTheme } from '@/lib/faculty-theme-context';
import { cn } from '@/lib/utils';

export function FacultySelector() {
  const {
    facultyCode,
    theme,
    availableFaculties,
    isRestricted,
    setFacultyCode,
  } = useFacultyTheme();

  if (isRestricted) {
    return (
      <div
        title={`Faculty scope locked to ${theme.name}`}
        aria-label={`Faculty scope locked to ${theme.name}`}
        className="flex h-9 items-center gap-2 rounded-control border border-border bg-surface px-2.5 text-[13px] font-medium text-ink-primary"
      >
        <span
          aria-hidden="true"
          className="h-2.5 w-2.5 shrink-0 rounded-full"
          style={{ backgroundColor: theme.primary }}
        />
        <span className="font-semibold tracking-tight">
          {theme.code === 'ALL' ? theme.name : theme.code}
        </span>
        {theme.code !== 'ALL' && (
          <span className="hidden xl:inline max-w-[120px] truncate text-ink-secondary">
            {theme.shortName}
          </span>
        )}
        <Lock className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
      </div>
    );
  }

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          aria-label={`Active faculty: ${theme.name}. Change faculty`}
          className="flex h-9 min-h-[44px] md:min-h-[36px] items-center gap-2 rounded-control border border-border bg-card px-2.5 text-[13px] font-medium text-ink-primary transition-colors duration-150 hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          <span
            aria-hidden="true"
            className="h-2 w-2 shrink-0 rounded-full"
            style={{ backgroundColor: theme.primary }}
          />
          <span className="font-semibold tracking-tight">
            {theme.code === 'ALL' ? theme.name : theme.code}
          </span>
          {theme.code !== 'ALL' && (
            <span className="hidden xl:inline max-w-[120px] truncate text-ink-secondary">
              {theme.shortName}
            </span>
          )}
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-ink-secondary" aria-hidden="true" />
        </button>
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={8}
          className="z-50 w-64 rounded-card border border-border bg-card p-1.5 text-ink-primary shadow-popover"
        >
          <div className="border-b border-border px-2.5 py-1.5">
            <p className="text-[11px] font-semibold tracking-[0.02em] text-ink-muted">
              Faculty Scope
            </p>
          </div>
          <div className="py-1">
            {availableFaculties.map((faculty) => {
              const itemTheme = getFacultyTheme(faculty.code);
              const isSelected = faculty.code === facultyCode;
              return (
                <DropdownMenu.Item
                  key={faculty.code}
                  onSelect={() => setFacultyCode(faculty.code)}
                  className={cn(
                    'flex cursor-pointer items-center justify-between gap-2.5 rounded-control px-2.5 py-2 text-[13px] outline-none transition-colors duration-150 hover:bg-surface',
                    isSelected && 'bg-surface font-semibold',
                  )}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      aria-hidden="true"
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: itemTheme.primary }}
                    />
                    <span className="shrink-0 font-semibold text-ink-primary">
                      {faculty.code}
                    </span>
                    <span className="truncate text-ink-secondary">{faculty.name}</span>
                  </div>
                  {isSelected && (
                    <Check
                      className="h-4 w-4 shrink-0 text-brand-primary dark:text-brand-blue"
                      aria-hidden="true"
                    />
                  )}
                </DropdownMenu.Item>
              );
            })}
          </div>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
