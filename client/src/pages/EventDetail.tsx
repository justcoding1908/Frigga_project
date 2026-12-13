import { AxiosError } from 'axios';
import { Link, useParams } from 'react-router-dom';
import { BookingButton, organizerId } from '../components/BookingButton';
import { SeatsLabel } from '../components/EventList';
import { EventMap } from '../components/EventMap';
import { EventQuestions } from '../components/EventQuestions';
import { PhotoGallery } from '../components/PhotoGallery';
import { ShareButton } from '../components/ShareButton';
import { EmptyState, ErrorState, SkeletonDetail } from '../components/States';
import { useEvent } from '../hooks/queries';
import { formatDateRange } from '../lib/dates';
import { formatPrice } from '../lib/money';
import { useTitle } from '../hooks/useTitle';

export function EventDetail() {
  const { id } = useParams();
  const { data: event, isPending, error, refetch } = useEvent(id);
  useTitle(event?.title ?? 'Event');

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
      <div className="event-layout">
        <div className="event-gallery">
          <PhotoGallery key={event.id} eventId={event.id} photoIds={event.photoIds ?? []} title={event.title} />
        </div>
        <header className="event-head">
          <span className={`badge badge-${event.category}`}>{event.category}</span>
          <h1>{event.title}</h1>
          <p className="muted">
            {formatDateRange(event.startsAt, event.endsAt)}
            {organizerName && <> · by {organizerName}</>}
          </p>
        </header>
        <aside className="card booking-panel" aria-label="Booking">
          <p className="price">{formatPrice(event.price)}</p>
          <div>
            <p>
              <SeatsLabel seatsLeft={event.seatsLeft} /> <span className="muted">of {event.capacity}</span>
            </p>
            <progress className="seat-bar" max={event.capacity} value={event.capacity - event.seatsLeft} aria-label="Seats taken" />
          </div>
          <BookingButton event={event} />
          <ShareButton key={event.id} url={`${window.location.origin}/events/${event.id}`} />
        </aside>
        <div className="event-body">
          {event.description && <p>{event.description}</p>}
          <h2>Location</h2>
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
          <EventMap center={{ lat: event.lat, lng: event.lng }} zoom={16} events={[event]} />
          <EventQuestions key={event.id} eventId={event.id} organizerId={organizerId(event)} />
        </div>
      </div>
    </div>
  );
}
