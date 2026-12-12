import { useState, type FormEvent } from 'react';
import { Button } from '../../components/ui/Button';

export interface EventSearchBarValues {
  q: string;
  name: string;
  venue: string;
}

export interface EventSearchBarProps {
  q: string;
  name: string;
  venue: string;
  onSubmit: (values: EventSearchBarValues) => void;
}

export function EventSearchBar({ q, name, venue, onSubmit }: EventSearchBarProps) {
  const [draftQ, setDraftQ] = useState(q);
  const [draftName, setDraftName] = useState(name);
  const [draftVenue, setDraftVenue] = useState(venue);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit({
      q: draftQ,
      name: draftName,
      venue: draftVenue,
    });
  };

  return (
    <form
      role="search"
      onSubmit={handleSubmit}
      className="p-gutter-md rounded-xl bg-light-surface-container-lowest border border-light-outline-variant shadow-sm grid grid-cols-1 md:grid-cols-12 gap-gutter-sm items-center focus-within:ring-2 focus-within:ring-light-primary"
    >
      <div className="md:col-span-4 flex items-center gap-gutter-xs px-3 py-2 rounded-lg bg-light-surface-container-low/70 border border-light-outline-variant/40">
        <span
          className="material-symbols-outlined text-light-on-surface-variant text-[20px] shrink-0"
          aria-hidden="true"
        >
          search
        </span>
        <input
          type="search"
          value={draftQ}
          onChange={(e) => setDraftQ(e.target.value)}
          aria-label="Search keyword"
          placeholder="Search keyword (artist, title, venue)..."
          className="w-full bg-transparent border-0 focus:outline-none font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant/70"
        />
      </div>

      <div className="md:col-span-3 flex items-center gap-gutter-xs px-3 py-2 rounded-lg bg-light-surface-container-low/70 border border-light-outline-variant/40">
        <span
          className="material-symbols-outlined text-light-on-surface-variant text-[18px] shrink-0"
          aria-hidden="true"
        >
          confirmation_number
        </span>
        <input
          type="search"
          value={draftName}
          onChange={(e) => setDraftName(e.target.value)}
          aria-label="Event name"
          placeholder="Filter by event name..."
          className="w-full bg-transparent border-0 focus:outline-none font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant/70"
        />
      </div>

      <div className="md:col-span-3 flex items-center gap-gutter-xs px-3 py-2 rounded-lg bg-light-surface-container-low/70 border border-light-outline-variant/40">
        <span
          className="material-symbols-outlined text-light-primary text-[18px] shrink-0"
          aria-hidden="true"
        >
          location_on
        </span>
        <input
          type="search"
          value={draftVenue}
          onChange={(e) => setDraftVenue(e.target.value)}
          aria-label="Venue or city"
          placeholder="Venue or city (e.g. Mumbai)..."
          className="w-full bg-transparent border-0 focus:outline-none font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant/70"
        />
      </div>

      <div className="md:col-span-2 flex justify-end">
        <Button type="submit" variant="primary" size="md" className="w-full py-2.5">
          Search
        </Button>
      </div>
    </form>
  );
}
