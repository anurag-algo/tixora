import { PageContainer } from '../components/layout/PageContainer';
import { ButtonLink } from '../components/ui/Button';

export interface PlaceholderPageProps {
  title: string;
  description: string;
  isNotFound?: boolean;
}

export function PlaceholderPage({ title, description, isNotFound = false }: PlaceholderPageProps) {
  return (
    <section className="py-section bg-light-surface">
      <PageContainer>
        <div className="max-w-xl mx-auto rounded-xl bg-light-surface-container-lowest border border-light-outline-variant/60 p-gutter-xl text-center shadow-sm flex flex-col items-center gap-gutter-md">
          <div className="w-14 h-14 rounded-full bg-light-secondary-container text-light-primary flex items-center justify-center">
            <span className="material-symbols-outlined text-[28px]" aria-hidden="true">
              {isNotFound ? 'search_off' : 'upcoming'}
            </span>
          </div>
          <h1 className="font-display text-display-md-mobile md:text-display-md text-light-on-surface text-balance">
            {title}
          </h1>
          <p className="font-body text-body-lg text-light-on-surface-variant text-pretty">
            {description}
          </p>
          <ButtonLink to="/" variant="primary" size="lg">
            Back to Events Home
          </ButtonLink>
        </div>
      </PageContainer>
    </section>
  );
}
