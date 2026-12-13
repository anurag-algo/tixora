import { Suspense, lazy, type ReactNode } from 'react';
import { Route, Routes } from 'react-router-dom';
import { RequireAuth, RequireRole } from '../components/auth/ProtectedRoute';
import { MainLayout } from '../layouts/MainLayout';
import { AuthPage } from '../pages/AuthPage';
import { BookingConfirmationPage } from '../pages/BookingConfirmationPage';
import { BookingDetailsPage } from '../pages/BookingDetailsPage';
import { BookingPage } from '../pages/BookingPage';
import { EventDetailsPage } from '../pages/EventDetailsPage';
import { EventsPage } from '../pages/EventsPage';
import { HomePage } from '../pages/HomePage';
import { MyBookingsPage } from '../pages/MyBookingsPage';
import { PlaceholderPage } from '../pages/PlaceholderPage';
import { ProfilePage } from '../pages/ProfilePage';

const AdminLayout = lazy(() =>
  import('../layouts/AdminLayout').then((m) => ({ default: m.AdminLayout })),
);
const AdminDashboardPage = lazy(() =>
  import('../pages/admin/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage })),
);
const AdminEventsPage = lazy(() =>
  import('../pages/admin/AdminEventsPage').then((m) => ({ default: m.AdminEventsPage })),
);
const AdminEventReportPage = lazy(() =>
  import('../pages/admin/AdminEventReportPage').then((m) => ({
    default: m.AdminEventReportPage,
  })),
);
const AdminBookingsPage = lazy(() =>
  import('../pages/admin/AdminBookingsPage').then((m) => ({ default: m.AdminBookingsPage })),
);

function RouteSuspense({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div
          role="status"
          aria-busy="true"
          aria-label="Loading section"
          className="max-w-7xl mx-auto px-gutter-md sm:px-gutter-lg lg:px-gutter-xl py-gutter-xl"
        >
          <div className="h-48 rounded-xl bg-light-surface-container-lowest border border-light-outline-variant/60 animate-pulse" />
        </div>
      }
    >
      {children}
    </Suspense>
  );
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<AuthPage key="login" initialMode="login" />} />
      <Route path="/register" element={<AuthPage key="register" initialMode="register" />} />
      <Route element={<MainLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/events" element={<EventsPage />} />
        <Route path="/events/:id" element={<EventDetailsPage />} />
        <Route
          path="/events/:id/book"
          element={
            <RequireAuth>
              <RequireRole allowedRoles={['USER']}>
                <BookingPage />
              </RequireRole>
            </RequireAuth>
          }
        />
        <Route
          path="/bookings/:id/confirmation"
          element={
            <RequireAuth>
              <BookingConfirmationPage />
            </RequireAuth>
          }
        />
        <Route
          path="/bookings/:id"
          element={
            <RequireAuth>
              <BookingDetailsPage />
            </RequireAuth>
          }
        />
        <Route
          path="/my-bookings"
          element={
            <RequireAuth>
              <MyBookingsPage />
            </RequireAuth>
          }
        />
        <Route
          path="/profile"
          element={
            <RequireAuth>
              <ProfilePage />
            </RequireAuth>
          }
        />
        <Route
          path="/admin"
          element={
            <RequireAuth>
              <RequireRole allowedRoles={['ADMIN']}>
                <RouteSuspense>
                  <AdminLayout />
                </RouteSuspense>
              </RequireRole>
            </RequireAuth>
          }
        >
          <Route index element={<AdminDashboardPage />} />
          <Route path="events" element={<AdminEventsPage />} />
          <Route path="events/:id/bookings" element={<AdminEventReportPage />} />
          <Route path="bookings" element={<AdminBookingsPage />} />
        </Route>
        <Route
          path="*"
          element={
            <PlaceholderPage
              title="Page Not Found"
              description="The page you requested does not exist. Explore live events from the homepage instead."
              isNotFound
            />
          }
        />
      </Route>
    </Routes>
  );
}
