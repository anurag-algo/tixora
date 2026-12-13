export function BookingStepper() {
  return (
    <div className="flex items-center justify-between max-w-md mb-gutter-xl">
      <div className="flex items-center gap-gutter-xs text-light-primary font-label text-label-md">
        <span className="w-6 h-6 rounded-full bg-light-secondary-container text-light-primary flex items-center justify-center tabular-nums">
          1
        </span>
        <span>Tickets</span>
      </div>
      <div className="flex-1 h-px bg-light-outline-variant mx-3" />
      <div className="flex items-center gap-gutter-xs text-light-on-surface font-label text-label-md">
        <span className="w-6 h-6 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center tabular-nums">
          2
        </span>
        <span>Confirm</span>
      </div>
      <div className="flex-1 h-px bg-light-outline-variant mx-3" />
      <div className="flex items-center gap-gutter-xs text-light-on-surface-variant font-label text-label-md">
        <span className="w-6 h-6 rounded-full bg-light-surface-container-high text-light-on-surface-variant flex items-center justify-center tabular-nums">
          3
        </span>
        <span>Confirmed</span>
      </div>
    </div>
  );
}
