import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getBookingsService } from '../services/serviceRegistry';
import type { BookingDetails, ListMyBookingsParams, PaginatedBookingsData } from '../types/booking';

export function useMyBookings(params: ListMyBookingsParams = {}) {
  return useQuery<PaginatedBookingsData>({
    queryKey: ['bookings', 'me', params],
    queryFn: () => getBookingsService().listMyBookings(params),
  });
}

export function useBookingDetails(bookingId: string | undefined) {
  return useQuery<BookingDetails>({
    queryKey: ['bookings', 'detail', bookingId],
    enabled: Boolean(bookingId),
    queryFn: () => getBookingsService().getBookingById(bookingId!),
  });
}

export interface CreateBookingMutationVariables {
  eventId: string;
  ticketCount: number;
  idempotencyKey?: string;
}

export function useCreateBooking() {
  const queryClient = useQueryClient();

  return useMutation<BookingDetails, unknown, CreateBookingMutationVariables>({
    mutationFn: ({ eventId, ticketCount, idempotencyKey }) =>
      getBookingsService().createBooking(eventId, ticketCount, idempotencyKey),
    onSuccess: (booking) => {
      void queryClient.invalidateQueries({ queryKey: ['events'] });
      void queryClient.invalidateQueries({ queryKey: ['bookings'] });
      queryClient.setQueryData(['bookings', 'detail', booking.id], booking);
    },
  });
}

export function useCancelBooking() {
  const queryClient = useQueryClient();

  return useMutation<BookingDetails, unknown, string>({
    mutationFn: (bookingId) => getBookingsService().cancelBooking(bookingId),
    onSuccess: (booking) => {
      void queryClient.invalidateQueries({ queryKey: ['events'] });
      void queryClient.invalidateQueries({ queryKey: ['bookings'] });
      queryClient.setQueryData(['bookings', 'detail', booking.id], booking);
    },
  });
}
