import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getAdminService } from '../services/serviceRegistry';
import type {
  AdminBookingsQueryParams,
  AdminDashboardMetrics,
  AdminEventBookingReportData,
  AdminEventBookingsQueryParams,
  AdminEventsQueryParams,
  CreateAdminEventPayload,
  PaginatedAdminBookingsData,
  PaginatedAdminEventsData,
  UpdateAdminEventPayload,
} from '../types/admin';
import type { EventStatus } from '../types/event';

export function useAdminDashboard() {
  return useQuery<AdminDashboardMetrics>({
    queryKey: ['admin', 'dashboard'],
    queryFn: () => getAdminService().getDashboard(),
  });
}

export function useAdminEvents(params: AdminEventsQueryParams = {}) {
  return useQuery<PaginatedAdminEventsData>({
    queryKey: ['admin', 'events', params],
    queryFn: () => getAdminService().listEvents(params),
  });
}

export function useAdminBookings(params: AdminBookingsQueryParams = {}) {
  return useQuery<PaginatedAdminBookingsData>({
    queryKey: ['admin', 'bookings', params],
    queryFn: () => getAdminService().listBookings(params),
  });
}

export function useAdminEventBookingReport(
  eventId: string | undefined,
  params: AdminEventBookingsQueryParams = {},
) {
  return useQuery<AdminEventBookingReportData>({
    queryKey: ['admin', 'events', eventId, 'bookings', params],
    enabled: Boolean(eventId),
    queryFn: () => getAdminService().getEventBookingsReport(eventId!, params),
  });
}

export function useAdminEventMutations() {
  const queryClient = useQueryClient();

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin'] });
    void queryClient.invalidateQueries({ queryKey: ['events'] });
  };

  const createEventMutation = useMutation({
    mutationFn: (payload: CreateAdminEventPayload) => getAdminService().createEvent(payload),
    onSuccess: invalidateAll,
  });

  const updateEventMutation = useMutation({
    mutationFn: ({ eventId, payload }: { eventId: string; payload: UpdateAdminEventPayload }) =>
      getAdminService().updateEvent(eventId, payload),
    onSuccess: invalidateAll,
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ eventId, status }: { eventId: string; status: EventStatus }) =>
      getAdminService().updateEventStatus(eventId, status),
    onSuccess: invalidateAll,
  });

  const archiveEventMutation = useMutation({
    mutationFn: (eventId: string) => getAdminService().archiveEvent(eventId),
    onSuccess: invalidateAll,
  });

  const addSeatsMutation = useMutation({
    mutationFn: ({ eventId, additionalSeats }: { eventId: string; additionalSeats: number }) =>
      getAdminService().addSeats(eventId, additionalSeats),
    onSuccess: invalidateAll,
  });

  const updateCapacityMutation = useMutation({
    mutationFn: ({ eventId, totalSeats }: { eventId: string; totalSeats: number }) =>
      getAdminService().updateCapacity(eventId, totalSeats),
    onSuccess: invalidateAll,
  });

  return {
    createEventMutation,
    updateEventMutation,
    updateStatusMutation,
    archiveEventMutation,
    addSeatsMutation,
    updateCapacityMutation,
  };
}
