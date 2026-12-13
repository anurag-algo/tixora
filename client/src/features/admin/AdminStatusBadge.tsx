import type { BookingStatus } from '../../types/booking';

export interface AdminStatusBadgeProps {
  status: BookingStatus;
}

export function AdminStatusBadge({ status }: AdminStatusBadgeProps) {
  return (
    <span
      className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${
        status === 'CONFIRMED'
          ? 'bg-success text-on-success'
          : 'bg-light-error-container text-light-on-error-container'
      }`}
    >
      {status}
    </span>
  );
}
