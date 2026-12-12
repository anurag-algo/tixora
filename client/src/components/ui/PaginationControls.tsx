import type { PaginationMetadata } from '../../types/event';
import { Button } from './Button';

export interface PaginationControlsProps {
  pagination: PaginationMetadata;
  onPageChange: (nextPage: number) => void;
}

export function PaginationControls({ pagination, onPageChange }: PaginationControlsProps) {
  if (pagination.totalPages <= 1) {
    return null;
  }

  return (
    <div className="mt-gutter-xl flex items-center justify-between gap-gutter-md pt-gutter-lg border-t border-light-outline-variant/50">
      <Button
        variant="outline"
        size="sm"
        disabled={!pagination.hasPreviousPage}
        onClick={() => onPageChange(Math.max(1, pagination.page - 1))}
      >
        Previous
      </Button>
      <span className="font-label text-label-md text-light-on-surface-variant tabular-nums">
        Page {pagination.page} of {pagination.totalPages}
      </span>
      <Button
        variant="outline"
        size="sm"
        disabled={!pagination.hasNextPage}
        onClick={() => onPageChange(pagination.page + 1)}
      >
        Next
      </Button>
    </div>
  );
}
