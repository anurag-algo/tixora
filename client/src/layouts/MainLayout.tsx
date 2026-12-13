import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Footer } from '../components/layout/Footer';
import { Navbar } from '../components/layout/Navbar';

function resolveRouteTitle(pathname: string): string {
  if (pathname === '/') return 'Tixora — Every Event. One Ticket Away.';
  if (pathname === '/events') return 'Explore Events | Tixora';
  if (/^\/events\/[^/]+\/book$/.test(pathname)) return 'Book Tickets | Tixora';
  if (/^\/events\/[^/]+$/.test(pathname)) return 'Event Details | Tixora';
  if (pathname === '/login') return 'Sign In | Tixora';
  if (pathname === '/register') return 'Create Account | Tixora';
  if (pathname === '/my-bookings') return 'My Bookings | Tixora';
  if (/^\/bookings\/[^/]+\/confirmation$/.test(pathname)) return 'Booking Confirmed | Tixora';
  if (/^\/bookings\/[^/]+$/.test(pathname)) return 'Booking Details | Tixora';
  if (pathname === '/profile') return 'Profile | Tixora';
  if (pathname === '/admin') return 'Admin Dashboard | Tixora';
  if (pathname === '/admin/events') return 'Manage Events | Tixora Admin';
  if (/^\/admin\/events\/[^/]+\/bookings$/.test(pathname)) return 'Event Report | Tixora Admin';
  if (pathname === '/admin/bookings') return 'Manage Bookings | Tixora Admin';
  return 'Tixora — Event Ticket Booking';
}

export function MainLayout() {
  const { hash, pathname } = useLocation();

  useEffect(() => {
    document.title = resolveRouteTitle(pathname);
  }, [pathname]);

  useEffect(() => {
    if (!hash) {
      return;
    }

    const targetId = hash.slice(1);
    const element = document.getElementById(targetId);
    element?.scrollIntoView?.({ behavior: 'smooth' });
  }, [hash]);

  return (
    <div className="min-h-screen flex flex-col overflow-x-hidden">
      <a
        href="#top"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-full focus:bg-light-primary focus:text-light-on-primary focus:font-label focus:text-label-md focus:shadow-lg"
      >
        Skip to main content
      </a>
      <Navbar />
      <main id="top" className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
