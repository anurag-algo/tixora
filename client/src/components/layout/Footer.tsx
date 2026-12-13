import { Link } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { BrandLogo } from '../ui/BrandLogo';
import { PageContainer } from './PageContainer';

export function Footer() {
  const user = useAuthStore((state) => state.user);
  const status = useAuthStore((state) => state.status);
  const isAuthenticated = status === 'authenticated' && Boolean(user);

  return (
    <footer className="bg-light-surface-container-lowest border-t border-light-outline-variant/60 pt-section pb-gutter-xl">
      <PageContainer>
        <div className="grid grid-cols-1 md:grid-cols-12 gap-gutter-xl pb-gutter-xl border-b border-light-outline-variant/40">
          <div className="md:col-span-4 flex flex-col gap-gutter-md">
            <BrandLogo size="sm" />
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
              {isAuthenticated && user ? (
                <>
                  <li>
                    <Link to="/profile" className="hover:text-light-primary transition-colors">
                      Profile
                    </Link>
                  </li>
                  <li>
                    <Link
                      to={user.role === 'ADMIN' ? '/admin' : '/my-bookings'}
                      className="hover:text-light-primary transition-colors"
                    >
                      {user.role === 'ADMIN' ? 'Admin Console' : 'My Bookings'}
                    </Link>
                  </li>
                </>
              ) : (
                <>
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
                </>
              )}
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
