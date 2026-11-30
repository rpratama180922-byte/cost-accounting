import type { ReactNode } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { Button } from './Button.tsx';
import { EmptyState, ErrorState, TableSkeleton } from './Feedback.tsx';

export interface DataColumn<T> {
  key: string;
  header: string;
  align?: 'left' | 'right';
  render: (row: T) => ReactNode;
  widthClass?: string;
  sortable?: boolean;
  hidden?: boolean;
}

export interface DataTableProps<T> {
  columns: DataColumn<T>[];
  rows: T[];
  getRowKey: (row: T) => string;
  isLoading?: boolean;
  errorMessage?: string | null;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
  page?: number;
  totalPages?: number;
  onPageChange?: (nextPage: number) => void;
  sortKey?: string;
  sortDirection?: 'asc' | 'desc';
  onSort?: (key: string) => void;
  onRowClick?: (row: T) => void;
}

export function DataTable<T>({
  columns,
  rows,
  getRowKey,
  isLoading = false,
  errorMessage = null,
  onRetry,
  emptyTitle = 'No records available',
  emptyDescription = 'Records will populate here once configured or ingested.',
  page,
  totalPages,
  onPageChange,
  sortKey,
  sortDirection,
  onSort,
  onRowClick,
}: DataTableProps<T>) {
  const visibleColumns = columns.filter((c) => !c.hidden);

  if (isLoading) {
    return <TableSkeleton rows={5} columns={Math.max(visibleColumns.length, 4)} />;
  }

  if (errorMessage) {
    return <ErrorState message={errorMessage} onRetry={onRetry} />;
  }

  if (rows.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  return (
    <div className="w-full">
      <div className="w-full overflow-x-auto border border-subtle rounded-md">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-subtle bg-elevated/60">
              {visibleColumns.map((col) => {
                const isSortable = Boolean(col.sortable && onSort);
                const isActiveSort = sortKey === col.key;
                return (
                  <th
                    key={col.key}
                    scope="col"
                    className={`py-2.5 px-3.5 text-xs font-medium text-ink-secondary whitespace-nowrap ${
                      col.align === 'right' ? 'text-right' : 'text-left'
                    } ${col.widthClass ?? ''}`}
                  >
                    {isSortable ? (
                      <button
                        type="button"
                        onClick={() => onSort?.(col.key)}
                        className={`inline-flex items-center gap-1.5 hover:text-ink-primary transition-colors ${
                          col.align === 'right' ? 'flex-row-reverse' : ''
                        }`}
                      >
                        <span>{col.header}</span>
                        {isActiveSort ? (
                          sortDirection === 'asc' ? (
                            <ArrowUp className="w-3 h-3 text-accent" aria-hidden="true" />
                          ) : (
                            <ArrowDown className="w-3 h-3 text-accent" aria-hidden="true" />
                          )
                        ) : (
                          <ArrowUpDown className="w-3 h-3 text-ink-muted" aria-hidden="true" />
                        )}
                      </button>
                    ) : (
                      col.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-subtle">
            {rows.map((row) => (
              <tr
                key={getRowKey(row)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={`hover:bg-elevated/40 transition-colors duration-100 ${
                  onRowClick ? 'cursor-pointer' : ''
                }`}
              >
                {visibleColumns.map((col) => (
                  <td
                    key={col.key}
                    className={`py-2.5 px-3.5 text-xs text-ink-primary ${
                      col.align === 'right'
                        ? 'text-right font-mono tabular-nums'
                        : 'text-left'
                    }`}
                  >
                    {col.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {page !== undefined && totalPages !== undefined && totalPages > 1 && onPageChange && (
        <div className="flex items-center justify-between pt-3 text-xs text-ink-secondary">
          <span className="tabular-nums">
            Page {page} of {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              disabled={page <= 1}
              onClick={() => onPageChange(page - 1)}
            >
              Previous
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={page >= totalPages}
              onClick={() => onPageChange(page + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
