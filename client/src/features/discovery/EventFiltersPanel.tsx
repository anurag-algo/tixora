import { useState } from 'react';
import { Button } from '../../components/ui/Button';
import type { EventSortBy, SortOrder } from '../../types/event';
import { STITCH_EVENT_CATEGORIES } from '../../utils/eventMedia';
import {
  createDefaultDiscoveryFilters,
  validateDiscoveryFilters,
  type EventDiscoveryFilters,
} from './eventDiscoveryParams';

const FILTER_INPUT_CLASS =
  'rounded-md bg-light-surface-container-low/70 border border-light-outline-variant px-3 py-2 font-body text-body-md text-light-on-surface focus:outline-none focus:ring-2 focus:ring-light-primary';
const FILTER_LABEL_CLASS = 'font-label text-label-md text-light-on-surface-variant';

function hasResettableFilters(draft: EventDiscoveryFilters, hasActiveFilters: boolean): boolean {
  return Boolean(
    hasActiveFilters ||
    draft.sortBy !== 'eventDateTime' ||
    draft.sortOrder !== 'asc' ||
    draft.category !== 'all' ||
    draft.dateFrom ||
    draft.dateTo ||
    draft.minRupees ||
    draft.maxRupees,
  );
}

export interface EventFiltersPanelProps {
  filters: EventDiscoveryFilters;
  hasActiveFilters: boolean;
  onApply: (nextFilters: EventDiscoveryFilters) => void;
  onClear: () => void;
}

export function EventFiltersPanel({
  filters,
  hasActiveFilters,
  onApply,
  onClear,
}: EventFiltersPanelProps) {
  const [draft, setDraft] = useState<EventDiscoveryFilters>(filters);
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleApply = () => {
    const mergedDraft: EventDiscoveryFilters = {
      ...filters,
      category: draft.category,
      dateFrom: draft.dateFrom,
      dateTo: draft.dateTo,
      minRupees: draft.minRupees,
      maxRupees: draft.maxRupees,
      sortBy: draft.sortBy,
      sortOrder: draft.sortOrder,
      page: 1,
    };

    const validation = validateDiscoveryFilters(mergedDraft);
    if (!validation.valid) {
      setValidationError(
        validation.errors.dateRange ?? validation.errors.priceRange ?? 'Invalid filter values.',
      );
      return;
    }

    setValidationError(null);
    onApply(mergedDraft);
  };

  const handleClear = () => {
    setValidationError(null);
    setDraft(createDefaultDiscoveryFilters(filters.limit));
    onClear();
  };

  return (
    <div className="p-gutter-lg rounded-xl bg-light-surface-container-lowest border border-light-outline-variant/60 shadow-sm flex flex-col gap-gutter-md">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-gutter-sm items-end">
        <div className="flex flex-col gap-gutter-xs">
          <label htmlFor="filter-category" className={FILTER_LABEL_CLASS}>
            Category
          </label>
          <select
            id="filter-category"
            aria-label="Category"
            value={draft.category}
            onChange={(e) => setDraft((prev) => ({ ...prev, category: e.target.value }))}
            className={FILTER_INPUT_CLASS}
          >
            <option value="all">All Categories</option>
            {STITCH_EVENT_CATEGORIES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-gutter-xs">
          <label htmlFor="filter-date-from" className={FILTER_LABEL_CLASS}>
            From date
          </label>
          <input
            id="filter-date-from"
            type="date"
            aria-label="From date"
            value={draft.dateFrom}
            onChange={(e) => setDraft((prev) => ({ ...prev, dateFrom: e.target.value }))}
            className={FILTER_INPUT_CLASS}
          />
        </div>

        <div className="flex flex-col gap-gutter-xs">
          <label htmlFor="filter-date-to" className={FILTER_LABEL_CLASS}>
            To date
          </label>
          <input
            id="filter-date-to"
            type="date"
            aria-label="To date"
            value={draft.dateTo}
            onChange={(e) => setDraft((prev) => ({ ...prev, dateTo: e.target.value }))}
            className={FILTER_INPUT_CLASS}
          />
        </div>

        <div className="flex flex-col gap-gutter-xs">
          <label htmlFor="filter-min-price" className={FILTER_LABEL_CLASS}>
            Min price (₹)
          </label>
          <input
            id="filter-min-price"
            type="text"
            inputMode="decimal"
            aria-label="Minimum price (INR)"
            placeholder="0"
            value={draft.minRupees}
            onChange={(e) => setDraft((prev) => ({ ...prev, minRupees: e.target.value }))}
            className={`${FILTER_INPUT_CLASS} tabular-nums`}
          />
        </div>

        <div className="flex flex-col gap-gutter-xs">
          <label htmlFor="filter-max-price" className={FILTER_LABEL_CLASS}>
            Max price (₹)
          </label>
          <input
            id="filter-max-price"
            type="text"
            inputMode="decimal"
            aria-label="Maximum price (INR)"
            placeholder="10000"
            value={draft.maxRupees}
            onChange={(e) => setDraft((prev) => ({ ...prev, maxRupees: e.target.value }))}
            className={`${FILTER_INPUT_CLASS} tabular-nums`}
          />
        </div>

        <div className="flex flex-col gap-gutter-xs">
          <label htmlFor="filter-sort-by" className={FILTER_LABEL_CLASS}>
            Sort by
          </label>
          <select
            id="filter-sort-by"
            aria-label="Sort by"
            value={draft.sortBy}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, sortBy: e.target.value as EventSortBy }))
            }
            className={FILTER_INPUT_CLASS}
          >
            <option value="eventDateTime">Event Date</option>
            <option value="ticketPrice">Ticket Price</option>
            <option value="name">Event Name</option>
          </select>
        </div>

        <div className="flex flex-col gap-gutter-xs">
          <label htmlFor="filter-sort-order" className={FILTER_LABEL_CLASS}>
            Order
          </label>
          <select
            id="filter-sort-order"
            aria-label="Sort order"
            value={draft.sortOrder}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, sortOrder: e.target.value as SortOrder }))
            }
            className={FILTER_INPUT_CLASS}
          >
            <option value="asc">Ascending (ASC)</option>
            <option value="desc">Descending (DESC)</option>
          </select>
        </div>
      </div>

      {validationError && (
        <div
          role="alert"
          className="px-gutter-md py-2.5 rounded-md bg-light-error-container text-light-on-error-container font-label text-label-md"
        >
          {validationError}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-end gap-gutter-sm pt-gutter-xs border-t border-light-outline-variant/40">
        {hasResettableFilters(draft, hasActiveFilters) && (
          <Button variant="outline" size="sm" onClick={handleClear}>
            Clear filters
          </Button>
        )}
        <Button variant="primary" size="sm" onClick={handleApply}>
          Apply filters
        </Button>
      </div>
    </div>
  );
}
