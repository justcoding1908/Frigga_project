import { useQueryClient, type InfiniteData, type QueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { api } from '../api/client';
import type { EventItem, EventsPage } from '../api/types';
import { queryKeys } from './queries';

interface SeatUpdate {
  eventId: string;
  seatsBooked: number;
  seatsLeft: number;
}

/** Writes the new count into whatever is already on screen, without refetching. */
function apply(client: QueryClient, { eventId, seatsBooked, seatsLeft }: SeatUpdate) {
  const patch = (event: EventItem) => (event.id === eventId ? { ...event, seatsBooked, seatsLeft } : event);
  client.setQueryData<EventItem>(queryKeys.event(eventId), (event) => event && patch(event));
  client.setQueriesData<InfiniteData<EventsPage>>({ queryKey: ['events', 'search'] }, (data) =>
    data && { ...data, pages: data.pages.map((page) => ({ ...page, events: page.events.map(patch) })) },
  );
  client.setQueryData<EventItem[]>(queryKeys.myEvents, (events) => events?.map(patch));
}

/**
 * Normally the API's own address. A host that passes /api on to another server may cut long
 * connections, so VITE_LIVE_URL can point the stream straight at that server.
 */
export const liveSeatsUrl = () => `${import.meta.env.VITE_LIVE_URL || api.defaults.baseURL}/live/seats`;

/** Keeps seat counts current while the app is open. */
export function useLiveSeats() {
  const client = useQueryClient();
  useEffect(() => {
    if (typeof EventSource === 'undefined') return;
    const source = new EventSource(liveSeatsUrl());
    let dropped = false;
    source.onmessage = (message) => apply(client, JSON.parse(message.data as string) as SeatUpdate);
    source.onerror = () => (dropped = true);
    source.onopen = () => {
      // Changes made while disconnected were missed, so fetch afresh.
      if (dropped) void client.invalidateQueries({ queryKey: queryKeys.events });
      dropped = false;
    };
    return () => source.close();
  }, [client]);
}
