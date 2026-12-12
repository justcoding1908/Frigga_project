import { Link } from 'react-router-dom';
import { photoUrl } from '../api/events';
import type { EventItem } from '../api/types';
import { formatDateTime } from '../lib/dates';
import { formatPrice } from '../lib/money';
import { CategoryIcon } from './CategoryIcon';

export function SeatsLabel({ seatsLeft }: { seatsLeft: number }) {
  if (seatsLeft <= 0) return <span className="seats seats-none">No seats left</span>;
  return (
    <span className={`seats${seatsLeft <= 5 ? ' seats-low' : ''}`}>
      {seatsLeft} {seatsLeft === 1 ? 'seat' : 'seats'} left
    </span>
  );
}

export function EventCard({ event }: { event: EventItem }) {
  const cover = event.photoIds?.[0];
  return (
    <li className="card event-card">
      {cover ? (
        <img className="event-cover" src={photoUrl(event.id, cover)} alt="" loading="lazy" />
      ) : (
        <div className={`event-cover event-cover-empty badge-${event.category}`} aria-hidden="true">
          <CategoryIcon category={event.category} />
        </div>
      )}
      <span className={`badge badge-${event.category}`}>{event.category}</span>
      <h3>
        <Link to={`/events/${event.id}`}>{event.title}</Link>
      </h3>
      <span className="meta">{formatDateTime(event.startsAt)}</span>
      {event.address && <span className="meta">{event.address}</span>}
      <span className="price">{formatPrice(event.price)}</span>
      <span className="meta">
        {event.distanceKm !== undefined && <>{event.distanceKm} km away · </>}
        <SeatsLabel seatsLeft={event.seatsLeft} />
      </span>
    </li>
  );
}

export function EventList({ events }: { events: EventItem[] }) {
  return (
    <ul className="event-grid">
      {events.map((e) => (
        <EventCard key={e.id} event={e} />
      ))}
    </ul>
  );
}
