export interface CategoryCardProps {
  category: string;
  icon: string;
  subtitle: string;
  accentTone?: 'indigo' | 'coral';
  isActive?: boolean;
  onSelect: (category: string) => void;
}

export function CategoryCard({
  category,
  icon,
  subtitle,
  accentTone = 'indigo',
  isActive = false,
  onSelect,
}: CategoryCardProps) {
  const iconBadgeClasses =
    accentTone === 'coral'
      ? 'bg-accent-soft text-accent'
      : 'bg-light-secondary-container text-light-primary';

  const cardStateClasses = isActive
    ? 'border-light-primary ring-2 ring-light-primary/20 shadow-md -translate-y-0.5'
    : 'border-light-outline-variant/60 shadow-sm hover:border-light-primary hover:-translate-y-0.5 hover:shadow-md';

  return (
    <button
      type="button"
      aria-pressed={isActive}
      onClick={() => onSelect(category)}
      className={`h-full w-full text-left flex flex-col items-start gap-gutter-sm p-gutter-lg rounded-lg bg-light-surface-container-lowest border transition-all duration-state-change ease-state-change cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary ${cardStateClasses}`}
    >
      <div className={`w-11 h-11 rounded-md flex items-center justify-center ${iconBadgeClasses}`}>
        <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
          {icon}
        </span>
      </div>
      <div>
        <h3 className="font-title text-title-md text-light-on-surface">{category}</h3>
        <p className="font-body text-body-sm text-light-on-surface-variant">{subtitle}</p>
      </div>
    </button>
  );
}
