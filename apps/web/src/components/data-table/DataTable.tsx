'use client';

import * as React from 'react';
import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ArrowUpDown, AlertTriangle, ChevronLeft, ChevronRight, Inbox } from 'lucide-react';
import { cn, formatCount } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/Table';

export interface DataTableProps<TData> {
  columns: ColumnDef<TData, unknown>[];
  data: TData[];
  total: number;
  page: number;
  pageSize?: number;
  onPageChange: (page: number) => void;
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: React.ReactNode;
  getRowId?: (row: TData, index: number) => string;
  /** Optional mobile card renderer for viewports < 768px */
  renderMobileCard?: (row: TData) => React.ReactNode;
}

export function DataTable<TData>({
  columns,
  data,
  total,
  page,
  pageSize = 25,
  onPageChange,
  isLoading = false,
  error = null,
  onRetry,
  emptyTitle = 'No records found',
  emptyDescription = 'Try adjusting your filters or create a new record.',
  emptyAction,
  getRowId,
  renderMobileCard,
}: DataTableProps<TData>) {
  const [sorting, setSorting] = React.useState<SortingState>([]);

  const table = useReactTable({
    data,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    manualPagination: true,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
    getRowId,
  });

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const startRow = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const endRow = Math.min(total, page * pageSize);

  if (error) {
    return (
      <Card className="p-8 text-center">
        <div className="mx-auto flex max-w-md flex-col items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-status-rejected-bg text-status-rejected">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </div>
          <h3 className="text-[16px] font-semibold text-ink-primary">Unable to load records</h3>
          <p className="text-[13px] text-ink-secondary">{error}</p>
          {onRetry && (
            <Button variant="outline" onClick={onRetry} className="mt-1">
              Try again
            </Button>
          )}
        </div>
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden">
      {/* Desktop / Tablet Table */}
      <div className={cn(renderMobileCard ? 'hidden md:block' : 'block')}>
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id} className="hover:bg-surface">
                {headerGroup.headers.map((header) => {
                  const canSort = header.column.getCanSort();
                  const sorted = header.column.getIsSorted();
                  return (
                    <TableHead key={header.id}>
                      {header.isPlaceholder ? null : canSort ? (
                        <button
                          type="button"
                          onClick={header.column.getToggleSortingHandler()}
                          className="inline-flex items-center gap-1.5 font-semibold text-ink-secondary hover:text-ink-primary"
                        >
                          {flexRender(header.column.columnDef.header, header.getContext())}
                          {sorted === 'asc' ? (
                            <ArrowUp className="h-3.5 w-3.5 text-brand-primary" aria-hidden="true" />
                          ) : sorted === 'desc' ? (
                            <ArrowDown className="h-3.5 w-3.5 text-brand-primary" aria-hidden="true" />
                          ) : (
                            <ArrowUpDown className="h-3.5 w-3.5 opacity-50" aria-hidden="true" />
                          )}
                        </button>
                      ) : (
                        flexRender(header.column.columnDef.header, header.getContext())
                      )}
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 6 }).map((_, idx) => (
                <TableRow key={`skeleton-${idx}`}>
                  {columns.map((_, colIdx) => (
                    <TableCell key={`skeleton-cell-${colIdx}`}>
                      <div className="h-4 w-full max-w-[160px] animate-pulse rounded bg-surface" />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : table.getRowModel().rows.length === 0 ? (
              <TableRow className="hover:bg-card">
                <TableCell colSpan={columns.length} className="py-12 text-center">
                  <div className="mx-auto flex max-w-sm flex-col items-center gap-2">
                    <Inbox className="h-8 w-8 text-ink-muted" aria-hidden="true" />
                    <p className="text-[14px] font-semibold text-ink-primary">{emptyTitle}</p>
                    <p className="text-[13px] text-ink-secondary">{emptyDescription}</p>
                    {emptyAction && <div className="mt-2">{emptyAction}</div>}
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              table.getRowModel().rows.map((row) => (
                <TableRow key={row.id}>
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Mobile Stacked Cards */}
      {renderMobileCard && (
        <div className="divide-y divide-border md:hidden">
          {isLoading ? (
            Array.from({ length: 4 }).map((_, idx) => (
              <div key={`m-skeleton-${idx}`} className="space-y-2 p-4">
                <div className="h-4 w-2/3 animate-pulse rounded bg-surface" />
                <div className="h-3 w-1/2 animate-pulse rounded bg-surface" />
              </div>
            ))
          ) : data.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
              <Inbox className="h-8 w-8 text-ink-muted" aria-hidden="true" />
              <p className="text-[14px] font-semibold text-ink-primary">{emptyTitle}</p>
              <p className="text-[13px] text-ink-secondary">{emptyDescription}</p>
              {emptyAction && <div className="mt-2">{emptyAction}</div>}
            </div>
          ) : (
            data.map((row, idx) => (
              <div key={getRowId ? getRowId(row, idx) : idx} className="p-4">
                {renderMobileCard(row)}
              </div>
            ))
          )}
        </div>
      )}

      {/* Pagination Footer */}
      <div className="flex flex-col items-center justify-between gap-3 border-t border-border bg-card px-4 py-3 sm:flex-row">
        <p className="tabular-nums text-[12px] text-ink-secondary">
          Showing {formatCount(startRow)}–{formatCount(endRow)} of {formatCount(total)}
        </p>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onPageChange(page - 1)}
            disabled={page <= 1 || isLoading}
            aria-label="Previous page"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            <span>Previous</span>
          </Button>
          <span className="tabular-nums px-2 text-[12px] font-medium text-ink-primary">
            Page {formatCount(page)} of {formatCount(totalPages)}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onPageChange(page + 1)}
            disabled={page >= totalPages || isLoading}
            aria-label="Next page"
          >
            <span>Next</span>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </Card>
  );
}
