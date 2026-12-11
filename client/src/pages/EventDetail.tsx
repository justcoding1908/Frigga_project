import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api, errorMessage } from '../api/client';
import type { EventItem } from '../api/types';

/** Placeholder: shows the event. "Book a Seat" / "Cancel Booking" arrive with the full client pages. */
export function EventDetail() {
  const { id } = useParams();
  const [event, setEvent] = useState<EventItem | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<{ event: EventItem }>(`/events/${id}`)
      .then((res) => setEvent(res.data.event))
      .catch((err) => setError(errorMessage(err)));
  }, [id]);

  if (error) return <div className="page error">{error}</div>;
  if (!event) return <div className="page muted">Loading…</div>;

  const organizerName = typeof event.organizer === 'object' ? event.organizer.name : undefined;

  return (
    <div className="page">
      <div className="card">
        <h1>{event.title}</h1>
        <p className="muted">
          {event.category} · {new Date(event.startsAt).toLocaleString()} · {event.address}
          {organizerName && <> · by {organizerName}</>}
        </p>
        <p>{event.description}</p>
        <p>
          <strong>{event.seatsLeft > 0 ? `${event.seatsLeft} of ${event.capacity} seats left` : 'No seats left'}</strong>
        </p>
      </div>
    </div>
  );
}
