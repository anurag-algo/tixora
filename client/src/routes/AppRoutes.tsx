import { Route, Routes } from 'react-router-dom';
import { RequireAuth, RequireRole } from '../components/auth/ProtectedRoute';
import { AdminLayout } from '../layouts/AdminLayout';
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
import { AdminBookingsPage } from '../pages/admin/AdminBookingsPage';
import { AdminDashboardPage } from '../pages/admin/AdminDashboardPage';
import { AdminEventReportPage } from '../pages/admin/AdminEventReportPage';
import { AdminEventsPage } from '../pages/admin/AdminEventsPage';

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/events" element={<EventsPage />} />
        <Route path="/events/:id" element={<EventDetailsPage />} />
        <Route path="/login" element={<AuthPage initialMode="login" />} />
        <Route path="/register" element={<AuthPage initialMode="register" />} />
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
                <AdminLayout />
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
