import { Link } from 'react-router-dom';

export interface BrandLogoProps {
  size?: 'sm' | 'md';
  showTagline?: boolean;
  onClick?: () => void;
}

export function BrandLogo({ size = 'md', showTagline = false, onClick }: BrandLogoProps) {
  const iconContainerSize = size === 'sm' ? 'w-9 h-9' : 'w-10 h-10 shadow-sm';
  const iconTextSize = size === 'sm' ? 'text-[20px]' : 'text-[22px]';

  return (
    <Link
      to="/"
      onClick={onClick}
      className="flex items-center gap-gutter-sm group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded-sm"
    >
      <div
        className={`${iconContainerSize} rounded-md bg-light-primary text-light-on-primary flex items-center justify-center`}
      >
        <span className={`material-symbols-outlined ${iconTextSize}`} aria-hidden="true">
          confirmation_number
        </span>
      </div>
      <div className="flex flex-col">
        <span className="font-headline text-headline-sm text-light-on-surface leading-none tracking-tight">
          Tixora
        </span>
        {showTagline && (
          <span className="font-label text-label-sm text-light-on-surface-variant hidden sm:block">
            Every Event. One Ticket Away.
          </span>
        )}
      </div>
    </Link>
  );
}
