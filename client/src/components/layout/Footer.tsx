import { Link } from 'react-router-dom';
import { PageContainer } from './PageContainer';

export function Footer() {
  return (
    <footer className="bg-light-surface-container-lowest border-t border-light-outline-variant/60 pt-section pb-gutter-xl">
      <PageContainer>
        <div className="grid grid-cols-1 md:grid-cols-12 gap-gutter-xl pb-gutter-xl border-b border-light-outline-variant/40">
          <div className="md:col-span-4 flex flex-col gap-gutter-md">
            <div className="flex items-center gap-gutter-sm">
              <div className="w-9 h-9 rounded-md bg-light-primary text-light-on-primary flex items-center justify-center">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  confirmation_number
                </span>
              </div>
              <span className="font-headline text-headline-sm text-light-on-surface">Tixora</span>
            </div>
            <p className="font-body text-body-md text-light-on-surface-variant max-w-xs text-pretty">
              Every Event. One Ticket Away. Discover live music, sports, theatre, and conferences
              with transparent INR pricing.
            </p>
          </div>

          <div className="md:col-span-2 flex flex-col gap-gutter-sm">
            <h3 className="font-label text-label-lg text-light-on-surface">Discover</h3>
            <ul className="flex flex-col gap-gutter-xs font-body text-body-md text-light-on-surface-variant">
              <li>
                <Link to="/#trending" className="hover:text-light-primary transition-colors">
                  Concerts
                </Link>
              </li>
              <li>
                <Link to="/#categories" className="hover:text-light-primary transition-colors">
                  Conferences
                </Link>
              </li>
              <li>
                <Link to="/#trending" className="hover:text-light-primary transition-colors">
                  Sports
                </Link>
              </li>
              <li>
                <Link to="/#trending" className="hover:text-light-primary transition-colors">
                  Festivals
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3 flex flex-col gap-gutter-sm">
            <h3 className="font-label text-label-lg text-light-on-surface">Account</h3>
            <ul className="flex flex-col gap-gutter-xs font-body text-body-md text-light-on-surface-variant">
              <li>
                <Link to="/my-bookings" className="hover:text-light-primary transition-colors">
                  My Bookings
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-light-primary transition-colors">
                  Sign In
                </Link>
              </li>
              <li>
                <Link to="/register" className="hover:text-light-primary transition-colors">
                  Create Account
                </Link>
              </li>
              <li>
                <Link to="/#top" className="hover:text-light-primary transition-colors">
                  Help Center
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3 flex flex-col gap-gutter-sm">
            <h3 className="font-label text-label-lg text-light-on-surface">Organizers</h3>
            <ul className="flex flex-col gap-gutter-xs font-body text-body-md text-light-on-surface-variant">
              <li>
                <Link to="/#featured" className="hover:text-light-primary transition-colors">
                  Featured Lineups
                </Link>
              </li>
              <li>
                <Link to="/#categories" className="hover:text-light-primary transition-colors">
                  Event Categories
                </Link>
              </li>
              <li>
                <Link to="/#top" className="hover:text-light-primary transition-colors">
                  Venue Partners
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-gutter-lg flex flex-col sm:flex-row items-center justify-between gap-gutter-md text-light-on-surface-variant font-body text-body-sm">
          <p>© 2026 Tixora. All rights reserved.</p>
          <div className="flex items-center gap-gutter-lg">
            <Link to="/#top" className="hover:text-light-on-surface transition-colors">
              Privacy
            </Link>
            <Link to="/#top" className="hover:text-light-on-surface transition-colors">
              Terms
            </Link>
            <Link to="/#top" className="hover:text-light-on-surface transition-colors">
              Accessibility
            </Link>
          </div>
        </div>
      </PageContainer>
    </footer>
  );
}
