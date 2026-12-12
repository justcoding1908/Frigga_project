import { useParams } from 'react-router-dom';
import { errorMessage } from '../api/client';
import { BookingButton } from '../components/BookingButton';
import { SeatsLabel } from '../components/EventList';
import { EventMap } from '../components/EventMap';
import { useEvent } from '../hooks/queries';
import { formatDateTime } from '../lib/dates';

export function EventDetail() {
  const { id } = useParams();
  const { data: event, isPending, error } = useEvent(id);

  if (error) {
    return (
      <div className="page">
        <p className="alert alert-error" role="alert">
          {errorMessage(error)}
        </p>
      </div>
    );
  }
  if (isPending) return <div className="page muted">Loading…</div>;

  const organizerName = typeof event.organizer === 'object' ? event.organizer.name : undefined;

  return (
    <div className="page">
      <div className="card event-detail">
        <span className={`badge badge-${event.category}`}>{event.category}</span>
        <h1>{event.title}</h1>
        <p className="muted">
          {formatDateTime(event.startsAt)} – {formatDateTime(event.endsAt)}
          {organizerName && <> · by {organizerName}</>}
        </p>
        {event.address && <p>{event.address}</p>}
        {event.description && <p>{event.description}</p>}
        <p>
          <SeatsLabel seatsLeft={event.seatsLeft} /> <span className="muted">of {event.capacity}</span>
        </p>
        <BookingButton event={event} />
      </div>
      <h2 style={{ marginTop: 'var(--space-5)' }}>Location</h2>
      <EventMap center={{ lat: event.lat, lng: event.lng }} radiusKm={0.5} events={[event]} />
    </div>
  );
}
