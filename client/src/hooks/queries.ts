import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as bookingsApi from '../api/bookings';
import * as eventsApi from '../api/events';
import type { EventInput, EventSearch } from '../api/types';

export type SearchParams = Omit<EventSearch, 'page'>;

export const queryKeys = {
  events: ['events'] as const,
  search: (params: SearchParams) => ['events', 'search', params] as const,
  event: (id: string) => ['events', 'detail', id] as const,
  myEvents: ['myEvents'] as const,
  myBookings: ['myBookings'] as const,
  attendees: (eventId: string) => ['attendees', eventId] as const,
};

export function useSearchEvents(params: SearchParams, enabled = true) {
  return useInfiniteQuery({
    queryKey: queryKeys.search(params),
    queryFn: ({ pageParam }) => eventsApi.searchEvents({ ...params, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.hasMore ? last.page + 1 : undefined),
    placeholderData: keepPreviousData,
    enabled,
  });
}

/** `fresh` refetches on mount, for forms that copy the data once. */
export function useEvent(id: string | undefined, { fresh = false }: { fresh?: boolean } = {}) {
  return useQuery({
    queryKey: queryKeys.event(id ?? ''),
    queryFn: () => eventsApi.getEvent(id!),
    enabled: !!id,
    ...(fresh ? { refetchOnMount: 'always' as const } : {}),
  });
}

export function useMyEvents(enabled = true) {
  return useQuery({ queryKey: queryKeys.myEvents, queryFn: eventsApi.listMyEvents, enabled });
}

export function useMyBookings(enabled = true) {
  return useQuery({ queryKey: queryKeys.myBookings, queryFn: bookingsApi.listMyBookings, enabled });
}

export function useAttendees(eventId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.attendees(eventId ?? ''),
    queryFn: () => bookingsApi.listAttendees(eventId!),
    enabled: !!eventId,
  });
}

/** Refreshes everything a booking or event change can affect. */
function useInvalidateAll() {
  const qc = useQueryClient();
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: queryKeys.events }),
      qc.invalidateQueries({ queryKey: queryKeys.myEvents }),
      qc.invalidateQueries({ queryKey: queryKeys.myBookings }),
      qc.invalidateQueries({ queryKey: ['attendees'] }),
    ]);
}

export function useBookSeat() {
  const invalidate = useInvalidateAll();
  return useMutation({ mutationFn: (eventId: string) => bookingsApi.bookSeat(eventId), onSettled: invalidate });
}

export function useCancelBooking() {
  const invalidate = useInvalidateAll();
  return useMutation({ mutationFn: (eventId: string) => bookingsApi.cancelBooking(eventId), onSettled: invalidate });
}

export function useCreateEvent() {
  const invalidate = useInvalidateAll();
  return useMutation({ mutationFn: (input: EventInput) => eventsApi.createEvent(input), onSuccess: invalidate });
}

export function useUpdateEvent(id: string) {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: (input: Partial<EventInput>) => eventsApi.updateEvent(id, input),
    onSuccess: invalidate,
  });
}

export function useDeleteEvent() {
  const invalidate = useInvalidateAll();
  return useMutation({ mutationFn: (id: string) => eventsApi.deleteEvent(id), onSuccess: invalidate });
}
