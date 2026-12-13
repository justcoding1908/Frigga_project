import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as bookingsApi from '../api/bookings';
import { errorMessage } from '../api/client';
import * as eventsApi from '../api/events';
import * as messagesApi from '../api/messages';
import type { EventInput, EventSearch, User } from '../api/types';
import { celebrate } from '../lib/confetti';
import type { PhotoChanges } from '../lib/photos';
import { openCheckout } from '../lib/razorpay';
import { openSimulatedCheckout } from '../lib/simulatedCheckout';

export type SearchParams = Omit<EventSearch, 'page'>;

export const queryKeys = {
  events: ['events'] as const,
  search: (params: SearchParams) => ['events', 'search', params] as const,
  event: (id: string) => ['events', 'detail', id] as const,
  myEvents: ['myEvents'] as const,
  myBookings: ['myBookings'] as const,
  attendees: (eventId: string) => ['attendees', eventId] as const,
  messages: (eventId: string) => ['messages', eventId] as const,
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

export const SOLD_OUT_REFRESH_MS = 30_000;

/** `fresh` refetches on mount, for forms that copy the data once. */
export function useEvent(id: string | undefined, { fresh = false }: { fresh?: boolean } = {}) {
  return useQuery({
    queryKey: queryKeys.event(id ?? ''),
    queryFn: () => eventsApi.getEvent(id!),
    enabled: !!id,
    refetchOnMount: fresh ? 'always' : true,
    // Holds expire and people cancel, so keep looking while a page shows no seats.
    refetchInterval: (query) => (!fresh && query.state.data?.seatsLeft === 0 ? SOLD_OUT_REFRESH_MS : false),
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

export const MESSAGE_REFRESH_MS = 5000;

/** Polls for new messages while the tab is visible. */
export function useMessages(eventId: string) {
  return useQuery({
    queryKey: queryKeys.messages(eventId),
    queryFn: () => messagesApi.listMessages(eventId),
    refetchInterval: MESSAGE_REFRESH_MS,
  });
}

export function usePostMessage(eventId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (text: string) => messagesApi.postMessage(eventId, text),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.messages(eventId) }),
  });
}

export function useDeleteMessage(eventId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (messageId: string) => messagesApi.deleteMessage(eventId, messageId),
    onSettled: () => qc.invalidateQueries({ queryKey: queryKeys.messages(eventId) }),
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
  return useMutation({
    mutationFn: (eventId: string) => bookingsApi.bookSeat(eventId),
    onSuccess: celebrate,
    onSettled: invalidate,
  });
}

export function useHolds(enabled = true) {
  return useQuery({
    queryKey: [...queryKeys.myBookings, 'holds'],
    queryFn: bookingsApi.listHolds,
    enabled,
    // Holds run out by themselves, so keep checking while there is one.
    refetchInterval: (query) => (query.state.data?.length ? 30_000 : false),
  });
}

export function useRefunds() {
  // Under the myBookings key, so it is refreshed and cleared along with the bookings.
  return useQuery({ queryKey: [...queryKeys.myBookings, 'refunds'], queryFn: bookingsApi.listRefunds });
}

/** Hold a seat, pay in Razorpay's window, then confirm. Closing the window gives the seat back. */
export function useBuyTicket() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: async ({ eventId, title, buyer }: { eventId: string; title: string; buyer: User }) => {
      const checkout = await bookingsApi.startCheckout(eventId);
      let proof;
      try {
        const details = { description: title, name: buyer.name, email: buyer.email };
        proof = checkout.simulated
          ? await openSimulatedCheckout(checkout, details, () => bookingsApi.simulatePayment(eventId))
          : await openCheckout(checkout, details);
      } catch (err) {
        await bookingsApi.abandonCheckout(eventId);
        throw err;
      }
      if (!proof) {
        await bookingsApi.abandonCheckout(eventId);
        return false;
      }
      try {
        await bookingsApi.confirmCheckout(eventId, proof);
      } catch (err) {
        throw new Error(
          `${errorMessage(err)}. If you were charged, your booking will be confirmed or refunded automatically.`,
        );
      }
      return true;
    },
    onSuccess: (booked) => {
      if (booked) celebrate();
    },
    onSettled: invalidate,
  });
}

/** Gives up a held seat without paying. */
export function useReleaseHold() {
  const invalidate = useInvalidateAll();
  return useMutation({ mutationFn: (eventId: string) => bookingsApi.abandonCheckout(eventId), onSettled: invalidate });
}

export function useCancelBooking() {
  const invalidate = useInvalidateAll();
  return useMutation({ mutationFn: (eventId: string) => bookingsApi.cancelBooking(eventId), onSettled: invalidate });
}

/**
 * Applies photo removals, then uploads. The event itself is already saved by now, so a
 * failure is returned as a message rather than thrown.
 */
async function savePhotos(eventId: string, { add, remove }: PhotoChanges): Promise<string[]> {
  const failures: string[] = [];
  for (const photoId of remove) {
    try {
      await eventsApi.removePhoto(eventId, photoId);
    } catch (err) {
      failures.push(`Could not remove a photo: ${errorMessage(err)}`);
    }
  }
  // One at a time, so the cover is the first photo picked.
  for (const file of add) {
    try {
      await eventsApi.uploadPhoto(eventId, file);
    } catch (err) {
      failures.push(`${file.name}: ${errorMessage(err)}`);
    }
  }
  return failures;
}

export function useCreateEvent() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: async ({ input, photos }: { input: EventInput; photos: PhotoChanges }) => {
      const event = await eventsApi.createEvent(input);
      return { event, photoErrors: await savePhotos(event.id, photos) };
    },
    onSuccess: invalidate,
  });
}

export function useUpdateEvent(id: string) {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: async ({ input, photos }: { input: Partial<EventInput>; photos: PhotoChanges }) => {
      const event = await eventsApi.updateEvent(id, input);
      return { event, photoErrors: await savePhotos(id, photos) };
    },
    onSuccess: invalidate,
  });
}

export function useDeleteEvent() {
  const invalidate = useInvalidateAll();
  return useMutation({ mutationFn: (id: string) => eventsApi.deleteEvent(id), onSuccess: invalidate });
}
