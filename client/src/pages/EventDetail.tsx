import { AxiosError } from 'axios';
import { Link, useParams } from 'react-router-dom';
import { BookingButton, organizerId } from '../components/BookingButton';
import { SeatsLabel } from '../components/EventList';
import { EventMap } from '../components/EventMap';
import { EventQuestions } from '../components/EventQuestions';
import { PhotoGallery } from '../components/PhotoGallery';
import { EmptyState, ErrorState, SkeletonDetail } from '../components/States';
import { useEvent } from '../hooks/queries';
import { formatDateRange } from '../lib/dates';
import { formatPrice } from '../lib/money';

export function EventDetail() {
  const { id } = useParams();
  const { data: event, isPending, error, refetch } = useEvent(id);

  // A deleted event, or a mistyped link: retrying won't help.
  const status = error instanceof AxiosError ? error.response?.status : undefined;
  if (status === 404 || status === 400) {
    return (
      <div className="page">
        <EmptyState title="We couldn't find that event">
          <p>It may have been removed, or the link is wrong.</p>
          <Link className="btn btn-primary" to="/events">
            Browse events
          </Link>
        </EmptyState>
      </div>
    );
  }
  if (isPending && !error) {
    return (
      <div className="page">
        <SkeletonDetail label="Loading event…" />
      </div>
    );
  }
  // A failed background refresh keeps showing the copy we already have.
  if (!event) {
    return (
      <div className="page">
        <ErrorState title="Could not load this event" error={error} onRetry={() => void refetch()} />
      </div>
    );
  }

  const organizerName = typeof event.organizer === 'object' ? event.organizer.name : undefined;

  return (
    <div className="page">
      <div className="card event-detail">
        <PhotoGallery key={event.id} eventId={event.id} photoIds={event.photoIds ?? []} title={event.title} />
        <span className={`badge badge-${event.category}`}>{event.category}</span>
        <h1>{event.title}</h1>
        <p className="muted">
          {formatDateRange(event.startsAt, event.endsAt)}
          {organizerName && <> · by {organizerName}</>}
        </p>
        {event.address && <p className="address">{event.address}</p>}
        <p>
          <a
            href={`https://www.google.com/maps/dir/?api=1&destination=${event.lat},${event.lng}`}
            target="_blank"
            rel="noreferrer"
          >
            Get directions
          </a>
        </p>
        {event.description && <p>{event.description}</p>}
        <p className="price">{formatPrice(event.price)}</p>
        <p>
          <SeatsLabel seatsLeft={event.seatsLeft} /> <span className="muted">of {event.capacity}</span>
        </p>
        <BookingButton event={event} />
      </div>
      <EventQuestions key={event.id} eventId={event.id} organizerId={organizerId(event)} />
      <h2 style={{ marginTop: 'var(--space-5)' }}>Location</h2>
      <EventMap center={{ lat: event.lat, lng: event.lng }} radiusKm={0.5} events={[event]} />
    </div>
  );
}
