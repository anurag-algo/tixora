import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { isDemoModeEnabled } from '../../config/env';
import { useAuthActions } from '../../hooks/useAuthSession';
import { useAuthStore } from '../../store/authStore';
import { BrandLogo } from '../ui/BrandLogo';
import { Button, ButtonLink } from '../ui/Button';
import { PageContainer } from './PageContainer';

export function Navbar() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const user = useAuthStore((state) => state.user);
  const status = useAuthStore((state) => state.status);
  const isAuthenticated = status === 'authenticated' && Boolean(user);
  const isAdmin = user?.role === 'ADMIN';
  const { logoutMutation } = useAuthActions();
  const navigate = useNavigate();

  const closeMobileMenu = () => setIsMobileMenuOpen(false);

  const handleLogout = async () => {
    closeMobileMenu();
    await logoutMutation.mutateAsync();
    void navigate('/', { replace: true });
  };

  const navLinks = [
    { label: 'Explore', to: '/events' },
    { label: 'Categories', to: '/#categories' },
    ...(isAdmin
      ? [{ label: 'Admin Console', to: '/admin' }]
      : [{ label: 'My Bookings', to: '/my-bookings' }]),
  ];

  return (
    <header className="sticky top-0 z-40 bg-light-surface-container-lowest/95 backdrop-blur-sm border-b border-light-outline-variant/50">
      <PageContainer className="h-20 flex items-center justify-between gap-gutter-lg">
        <div className="flex items-center gap-gutter-sm">
          <BrandLogo showTagline onClick={closeMobileMenu} />
          {isDemoModeEnabled() && (
            <span className="px-2.5 py-0.5 rounded-full bg-accent-soft text-on-accent-soft font-label text-label-sm border border-accent/20">
              Demo Mode
            </span>
          )}
        </div>

        {/* Desktop Navigation Links */}
        <nav aria-label="Primary" className="hidden lg:flex items-center gap-gutter-xl">
          {navLinks.map((item, index) => (
            <Link
              key={item.label}
              to={item.to}
              className={
                index === 0
                  ? 'font-label text-label-lg text-light-primary transition-colors duration-state-change'
                  : 'font-label text-label-lg text-light-on-surface-variant hover:text-light-on-surface transition-colors duration-state-change'
              }
            >
              {item.label}
            </Link>
          ))}
        </nav>

        {/* Desktop Auth Actions */}
        <div className="hidden md:flex items-center gap-gutter-sm">
          {isAuthenticated && user ? (
            <>
              <ButtonLink to="/profile" variant="tertiary" size="md">
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  account_circle
                </span>
                <span>{user.name}</span>
                {isAdmin && (
                  <span className="px-2 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm">
                    ADMIN
                  </span>
                )}
              </ButtonLink>
              <Button
                variant="outline"
                size="sm"
                disabled={logoutMutation.isPending}
                onClick={() => {
                  void handleLogout();
                }}
              >
                {logoutMutation.isPending ? 'Signing out...' : 'Logout'}
              </Button>
            </>
          ) : (
            <>
              <ButtonLink to="/login" variant="tertiary" size="md">
                Login
              </ButtonLink>
              <ButtonLink to="/register" variant="primary" size="md" className="px-gutter-lg">
                Sign Up
              </ButtonLink>
            </>
          )}
        </div>

        {/* Mobile Menu Toggle */}
        <button
          id="mobile-menu-btn"
          type="button"
          aria-label="Toggle navigation menu"
          aria-expanded={isMobileMenuOpen}
          aria-controls="mobile-nav-drawer"
          onClick={() => setIsMobileMenuOpen((prev) => !prev)}
          className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary cursor-pointer"
        >
          <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
            {isMobileMenuOpen ? 'close' : 'menu'}
          </span>
        </button>
      </PageContainer>

      {/* Mobile Navigation Drawer */}
      <div
        id="mobile-nav-drawer"
        hidden={!isMobileMenuOpen}
        className="lg:hidden border-t border-light-outline-variant/50 bg-light-surface-container-lowest px-gutter-md py-gutter-lg"
      >
        <nav aria-label="Mobile" className="flex flex-col gap-gutter-sm mb-gutter-md">
          {navLinks.map((item, index) => (
            <Link
              key={item.label}
              to={item.to}
              onClick={closeMobileMenu}
              className={
                index === 0
                  ? 'px-gutter-md py-2.5 rounded-md bg-light-surface-container-low font-label text-label-lg text-light-primary'
                  : 'px-gutter-md py-2.5 rounded-md font-label text-label-lg text-light-on-surface hover:bg-light-surface-container-low'
              }
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="grid grid-cols-2 gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant/40">
          {isAuthenticated && user ? (
            <>
              <ButtonLink to="/profile" variant="outline" size="md" onClick={closeMobileMenu}>
                {user.name}
              </ButtonLink>
              <Button
                variant="primary"
                size="md"
                disabled={logoutMutation.isPending}
                onClick={() => {
                  void handleLogout();
                }}
              >
                Logout
              </Button>
            </>
          ) : (
            <>
              <ButtonLink to="/login" variant="outline" size="md" onClick={closeMobileMenu}>
                Login
              </ButtonLink>
              <ButtonLink to="/register" variant="primary" size="md" onClick={closeMobileMenu}>
                Sign Up
              </ButtonLink>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
