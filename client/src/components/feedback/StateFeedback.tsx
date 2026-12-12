import type { ReactNode } from 'react';
import { Button } from '../ui/Button';

export interface EventGridSkeletonProps {
  count?: number;
}

export function EventGridSkeleton({ count = 6 }: EventGridSkeletonProps) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading events"
      className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch"
    >
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          data-testid="event-card-skeleton"
          className="h-full flex flex-col bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 shadow-sm overflow-hidden animate-pulse"
        >
          <div className="aspect-[16/10] bg-light-surface-container-high" />
          <div className="p-gutter-lg flex flex-col gap-gutter-sm flex-1">
            <div className="h-3.5 w-36 rounded-full bg-light-surface-container-high" />
            <div className="h-5 w-4/5 rounded-sm bg-light-surface-container-high" />
            <div className="h-4 w-2/3 rounded-sm bg-light-surface-container" />
            <div className="pt-gutter-sm mt-auto flex items-center justify-between border-t border-light-outline-variant/40">
              <div className="h-4 w-24 rounded-sm bg-light-surface-container-high" />
              <div className="h-4 w-20 rounded-sm bg-light-secondary-container" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export interface ErrorStateProps {
  title: string;
  description: string;
  onRetry?: () => void;
}

export function ErrorState({ title, description, onRetry }: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="rounded-lg bg-light-surface-container-lowest border border-light-error/30 p-gutter-xl text-center flex flex-col items-center gap-gutter-md shadow-sm"
    >
      <div className="w-12 h-12 rounded-full bg-light-error-container text-light-on-error-container flex items-center justify-center">
        <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
          error_outline
        </span>
      </div>
      <div className="max-w-md flex flex-col gap-gutter-xs">
        <h3 className="font-title text-title-lg text-light-on-surface">{title}</h3>
        <p className="font-body text-body-md text-light-on-surface-variant">{description}</p>
      </div>
      {onRetry && (
        <Button variant="primary" size="md" onClick={onRetry}>
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            refresh
          </span>
          <span>Try again</span>
        </Button>
      )}
    </div>
  );
}

export interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryAction?: ReactNode;
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  secondaryAction,
}: EmptyStateProps) {
  return (
    <div className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant/60 p-gutter-xl text-center flex flex-col items-center gap-gutter-md shadow-sm">
      <div className="w-12 h-12 rounded-full bg-light-secondary-container text-light-primary flex items-center justify-center">
        <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
          event_busy
        </span>
      </div>
      <div className="max-w-md flex flex-col gap-gutter-xs">
        <h3 className="font-title text-title-lg text-light-on-surface">{title}</h3>
        <p className="font-body text-body-md text-light-on-surface-variant">{description}</p>
      </div>
      {(actionLabel && onAction) || secondaryAction ? (
        <div className="flex flex-wrap items-center justify-center gap-gutter-sm">
          {actionLabel && onAction && (
            <Button variant="primary" size="md" onClick={onAction}>
              {actionLabel}
            </Button>
          )}
          {secondaryAction}
        </div>
      ) : null}
    </div>
  );
}
