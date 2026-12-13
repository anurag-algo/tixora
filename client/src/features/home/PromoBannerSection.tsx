import { PageContainer } from '../../components/layout/PageContainer';
import { ButtonLink } from '../../components/ui/Button';
import { useAuthStore } from '../../store/authStore';
import { STITCH_MEDIA } from '../../utils/eventMedia';

export interface PromoBannerSectionProps {
  exploreTo?: string;
}

export function PromoBannerSection({ exploreTo = '/events' }: PromoBannerSectionProps) {
  const user = useAuthStore((state) => state.user);
  const status = useAuthStore((state) => state.status);
  const isAuthenticated = status === 'authenticated' && Boolean(user);

  return (
    <section className="bg-light-surface py-section">
      <PageContainer>
        <div className="rounded-xl bg-light-primary text-light-on-primary overflow-hidden shadow-lg">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-center">
            <div className="lg:col-span-7 p-gutter-xl md:p-14 flex flex-col gap-gutter-lg">
              <div className="inline-flex items-center gap-gutter-xs self-start px-3.5 py-1.5 rounded-full bg-light-primary-container text-light-on-primary-container border border-light-on-primary/20">
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  auto_awesome
                </span>
                <span className="font-label text-label-md">Tixora Insider</span>
              </div>
              <h2 className="font-display text-display-md-mobile md:text-display-md text-light-on-primary text-balance">
                Never miss a live event in your city.
              </h2>
              <p className="font-body text-body-lg text-light-on-primary/85 max-w-prose text-pretty">
                Explore curated weekend concerts, tech summits, theatre premieres, and hands-on
                workshops across India with real-time seat availability and transparent INR pricing.
              </p>
              <div className="flex flex-wrap items-center gap-gutter-md pt-gutter-xs">
                <ButtonLink to={exploreTo} variant="accent" size="lg" className="py-3.5">
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    explore
                  </span>
                  <span>Explore All Events</span>
                </ButtonLink>
                {isAuthenticated && user ? (
                  user.role === 'ADMIN' ? (
                    <ButtonLink to="/admin" variant="secondary" size="lg" className="py-3.5">
                      Open Admin Console
                    </ButtonLink>
                  ) : (
                    <ButtonLink to="/my-bookings" variant="secondary" size="lg" className="py-3.5">
                      View My Bookings
                    </ButtonLink>
                  )
                ) : (
                  <ButtonLink to="/register" variant="secondary" size="lg" className="py-3.5">
                    Create Free Account
                  </ButtonLink>
                )}
              </div>
            </div>
            <div className="lg:col-span-5 h-full">
              <div className="h-full min-h-[260px] lg:min-h-[380px] relative">
                <img
                  src={STITCH_MEDIA.promoBanner.url}
                  alt={STITCH_MEDIA.promoBanner.alt}
                  loading="lazy"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </PageContainer>
    </section>
  );
}
