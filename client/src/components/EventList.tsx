import { useState } from 'react';
import { Link } from 'react-router-dom';
import { photoUrl } from '../api/events';
import type { EventItem } from '../api/types';
import { formatDateTime } from '../lib/dates';
import { formatPrice } from '../lib/money';
import { CategoryIcon } from './CategoryIcon';

export function SeatsLabel({ seatsLeft }: { seatsLeft: number }) {
  // Flashes when the number changes under the reader's eyes, not when it first appears.
  const [first] = useState(seatsLeft);
  const [changed, setChanged] = useState(false);
  if (!changed && seatsLeft !== first) setChanged(true);
  const flash = changed ? ' seats-changed' : '';

  // The key restarts the animation on every change.
  if (seatsLeft <= 0) return <span key={seatsLeft} className={`seats seats-none${flash}`}>No seats left</span>;
  return (
    <span key={seatsLeft} className={`seats${seatsLeft <= 5 ? ' seats-low' : ''}${flash}`}>
      {seatsLeft} {seatsLeft === 1 ? 'seat' : 'seats'} left
    </span>
  );
}

interface CardProps {
  event: EventItem;
  active?: boolean;
  /** Called with the event's id while the card is hovered or focused, then with null. */
  onHover?: (id: string | null) => void;
  /** Shows an event that is still being typed into the form: no link, and gaps are named. */
  preview?: { cover?: string };
}

export const cardId = (eventId: string) => `event-card-${eventId}`;

export function EventCard({ event, active, onHover, preview }: CardProps) {
  const photoId = event.photoIds?.[0];
  const cover = preview ? preview.cover : photoId && photoUrl(event.id, photoId);
  return (
    <li
      id={cardId(event.id)}
      className={`card event-card${active ? ' is-active' : ''}`}
      onMouseEnter={() => onHover?.(event.id)}
      onMouseLeave={() => onHover?.(null)}
      onFocus={() => onHover?.(event.id)}
      onBlur={() => onHover?.(null)}
    >
      {cover ? (
        <img className="event-cover" src={cover} alt="" loading="lazy" />
      ) : (
        <div className={`event-cover event-cover-empty badge-${event.category}`} aria-hidden="true">
          <CategoryIcon category={event.category} />
        </div>
      )}
      <span className={`badge badge-${event.category}`}>{event.category}</span>
      <h3>
        {preview ? event.title : <Link to={`/events/${event.id}`}>{event.title}</Link>}
      </h3>
      <span className="meta">{event.startsAt ? formatDateTime(event.startsAt) : 'Date and time'}</span>
      {event.distanceKm !== undefined && <span className="meta">{event.distanceKm} km away</span>}
      <div className="event-card-foot">
        <span className="price">{formatPrice(event.price)}</span>
        {preview && !event.capacity ? <span className="muted">Set a capacity</span> : <SeatsLabel seatsLeft={event.seatsLeft} />}
      </div>
    </li>
  );
}

export function EventList({ events, activeId, onHover }: { events: EventItem[] } & Pick<CardProps, 'onHover'> & { activeId?: string | null }) {
  return (
    <ul className="event-grid">
      {events.map((e) => (
        <EventCard key={e.id} event={e} active={e.id === activeId} onHover={onHover} />
      ))}
    </ul>
  );
}
