import { Route, Routes } from 'react-router-dom';
import { MainLayout } from '../layouts/MainLayout';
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
        <Route
          path="/events/:id/book"
          element={
            <PlaceholderPage
              title="Ticket Booking"
              description="Customer booking checkout and confirmation will be enabled in the next batch."
            />
          }
        />
        <Route
          path="/my-bookings"
          element={
            <PlaceholderPage
              title="My Bookings"
              description="Customer booking history and cancellation management will be available in an upcoming batch."
            />
          }
        />
        <Route
          path="/login"
          element={
            <PlaceholderPage
              title="Sign In to Tixora"
              description="Customer authentication will be connected in the upcoming batch."
            />
          }
        />
        <Route
          path="/register"
          element={
            <PlaceholderPage
              title="Create Your Tixora Account"
              description="Account registration will be connected in the upcoming batch."
            />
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
