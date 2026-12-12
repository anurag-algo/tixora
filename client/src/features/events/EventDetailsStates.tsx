import { PageContainer } from '../../components/layout/PageContainer';
import { ButtonLink } from '../../components/ui/Button';

export function EventDetailsSkeleton() {
  return (
    <section className="py-gutter-xl md:py-12 bg-light-surface">
      <PageContainer>
        <div
          role="status"
          aria-busy="true"
          aria-label="Loading event details"
          className="animate-pulse flex flex-col gap-gutter-xl"
        >
          <div className="h-5 w-64 rounded-sm bg-light-surface-container-high" />
          <div className="aspect-[16/7] min-h-[240px] rounded-xl bg-light-surface-container-high" />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl">
            <div className="lg:col-span-7 flex flex-col gap-gutter-md">
              <div className="h-10 w-3/4 rounded-sm bg-light-surface-container-high" />
              <div className="h-24 rounded-lg bg-light-surface-container" />
              <div className="h-32 rounded-lg bg-light-surface-container" />
            </div>
            <div className="lg:col-span-5 h-72 rounded-xl bg-light-surface-container-lowest border border-light-outline-variant/60" />
          </div>
        </div>
      </PageContainer>
    </section>
  );
}

export function EventNotFoundState() {
  return (
    <section className="py-section bg-light-surface">
      <PageContainer>
        <div className="max-w-xl mx-auto rounded-xl bg-light-surface-container-lowest border border-light-outline-variant/60 p-gutter-xl text-center shadow-sm flex flex-col items-center gap-gutter-md">
          <div className="w-14 h-14 rounded-full bg-light-secondary-container text-light-primary flex items-center justify-center">
            <span className="material-symbols-outlined text-[28px]" aria-hidden="true">
              event_busy
            </span>
          </div>
          <h1 className="font-display text-display-md-mobile md:text-display-md text-light-on-surface text-balance">
            Event not found
          </h1>
          <p className="font-body text-body-lg text-light-on-surface-variant text-pretty">
            This event may have ended, been removed, or the link may be invalid.
          </p>
          <ButtonLink to="/events" variant="primary" size="lg">
            Explore live events
          </ButtonLink>
        </div>
      </PageContainer>
    </section>
  );
}
