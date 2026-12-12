import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ButtonLink } from '../ui/Button';
import { PageContainer } from './PageContainer';

const NAV_LINKS = [
  { label: 'Explore', to: '/#featured' },
  { label: 'Categories', to: '/#categories' },
  { label: 'My Bookings', to: '/my-bookings' },
] as const;

export function Navbar() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const closeMobileMenu = () => setIsMobileMenuOpen(false);

  return (
    <header className="sticky top-0 z-40 bg-light-surface-container-lowest/95 backdrop-blur-sm border-b border-light-outline-variant/50">
      <PageContainer className="h-20 flex items-center justify-between gap-gutter-lg">
        {/* Brand Logo */}
        <Link
          to="/"
          onClick={closeMobileMenu}
          className="flex items-center gap-gutter-sm group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded-sm"
        >
          <div className="w-10 h-10 rounded-md bg-light-primary text-light-on-primary flex items-center justify-center shadow-sm">
            <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
              confirmation_number
            </span>
          </div>
          <div className="flex flex-col">
            <span className="font-headline text-headline-sm text-light-on-surface leading-none tracking-tight">
              Tixora
            </span>
            <span className="font-label text-label-sm text-light-on-surface-variant hidden sm:block">
              Every Event. One Ticket Away.
            </span>
          </div>
        </Link>

        {/* Desktop Navigation Links */}
        <nav aria-label="Primary" className="hidden lg:flex items-center gap-gutter-xl">
          {NAV_LINKS.map((item, index) => (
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
          <ButtonLink to="/login" variant="tertiary" size="md">
            Login
          </ButtonLink>
          <ButtonLink to="/register" variant="primary" size="md" className="px-gutter-lg">
            Sign Up
          </ButtonLink>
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
          {NAV_LINKS.map((item, index) => (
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
          <ButtonLink to="/login" variant="outline" size="md" onClick={closeMobileMenu}>
            Login
          </ButtonLink>
          <ButtonLink to="/register" variant="primary" size="md" onClick={closeMobileMenu}>
            Sign Up
          </ButtonLink>
        </div>
      </div>
    </header>
  );
}
