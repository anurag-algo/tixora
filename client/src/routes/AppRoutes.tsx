import { Route, Routes } from 'react-router-dom';
import { RequireAuth, RequireRole } from '../components/auth/ProtectedRoute';
import { MainLayout } from '../layouts/MainLayout';
import { AuthPage } from '../pages/AuthPage';
import { BookingConfirmationPage } from '../pages/BookingConfirmationPage';
import { BookingPage } from '../pages/BookingPage';
import { EventDetailsPage } from '../pages/EventDetailsPage';
import { EventsPage } from '../pages/EventsPage';
import { HomePage } from '../pages/HomePage';
import { PlaceholderPage } from '../pages/PlaceholderPage';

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
          path="/my-bookings"
          element={
            <RequireAuth>
              <PlaceholderPage
                title="My Bookings"
                description="Customer booking history and cancellation management will be enabled in Phase D."
              />
            </RequireAuth>
          }
        />
        <Route
          path="/profile"
          element={
            <RequireAuth>
              <PlaceholderPage
                title="Account Profile"
                description="Profile and active session management will be enabled in Phase D."
              />
            </RequireAuth>
          }
        />
        <Route
          path="/admin/*"
          element={
            <RequireAuth>
              <RequireRole allowedRoles={['ADMIN']}>
                <PlaceholderPage
                  title="Admin Console"
                  description="Admin management dashboards will be enabled in Phase E."
                />
              </RequireRole>
            </RequireAuth>
          }
        />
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
