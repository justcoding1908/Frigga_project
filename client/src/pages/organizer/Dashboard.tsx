import { Link } from 'react-router-dom';
import { errorMessage } from '../../api/client';
import type { EventItem } from '../../api/types';
import { Analytics } from '../../components/Analytics';
import { ConfirmButton } from '../../components/ConfirmButton';
import { EmptyState, ErrorState, SkeletonCards } from '../../components/States';
import { useDeleteEvent, useMyEvents } from '../../hooks/queries';
import { formatDateTime } from '../../lib/dates';
import { formatPrice } from '../../lib/money';
import { useTitle } from '../../hooks/useTitle';

const startTime = (e: EventItem) => new Date(e.startsAt).getTime();

/** Upcoming soonest first; past most recent first. "Past" means the event has started. */
export function splitEvents(events: EventItem[], now = Date.now()) {
  return {
    upcoming: events.filter((e) => startTime(e) > now).sort((a, b) => startTime(a) - startTime(b)),
    past: events.filter((e) => startTime(e) <= now).sort((a, b) => startTime(b) - startTime(a)),
  };
}

/** Totals across every event, past and upcoming. Each event counts equally towards the fill rate. */
export function summarize(events: EventItem[]) {
  const bookings = events.reduce((sum, e) => sum + e.seatsBooked, 0);
  const fill = events.reduce((sum, e) => sum + (e.capacity > 0 ? e.seatsBooked / e.capacity : 0), 0);
  return { events: events.length, bookings, fillPercent: events.length ? Math.round((fill / events.length) * 100) : 0 };
}

function Summary({ events }: { events: EventItem[] }) {
  const totals = summarize(events);
  return (
    <dl className="summary">
      {[
        ['Total events', totals.events],
        ['Total bookings', totals.bookings],
        ['Average fill rate', `${totals.fillPercent}%`],
      ].map(([label, value]) => (
        <div key={label} className="card summary-item">
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function ManagedEvent({ event, started }: { event: EventItem; started: boolean }) {
  const remove = useDeleteEvent();

  return (
    <li className="card booking-card">
      <span className={`badge badge-${event.category}`}>{event.category}</span>
      <h3>
        <Link to={`/events/${event.id}`}>{event.title}</Link>
      </h3>
      <span className="meta">{formatDateTime(event.startsAt)}</span>
      <span className="meta">
        {event.seatsBooked} of {event.capacity} seats booked
      </span>
      <progress className="seat-bar" max={event.capacity} value={event.seatsBooked} aria-label={`Seats booked for ${event.title}`} />
      <span className="meta">{formatPrice(event.price)}</span>
      <div className="card-actions">
        <Link className="btn btn-secondary btn-sm" to={`/organizer/events/${event.id}/edit`}>
          {started ? 'View' : 'Edit'}
        </Link>
        <Link className="btn btn-secondary btn-sm" to={`/organizer/events/${event.id}/attendees`}>
          Attendees
        </Link>
        {new Date(event.endsAt) > new Date() && (
          <Link className="btn btn-secondary btn-sm" to={`/organizer/events/${event.id}/checkin`}>
            Check in
          </Link>
        )}
        {!started && (
          <ConfirmButton
            label="Delete"
            question="Delete this event and its bookings? Paid tickets are refunded."
            confirmLabel="Yes, delete"
            busy={remove.isPending}
            onConfirm={() => remove.mutate(event.id)}
          />
        )}
      </div>
      {remove.error && (
        <p className="field-error" role="alert">
          {errorMessage(remove.error)}
        </p>
      )}
    </li>
  );
}

function Section({ title, events, started }: { title: string; events: EventItem[]; started: boolean }) {
  if (events.length === 0) return null;
  return (
    <section aria-label={title}>
      <h2>{title}</h2>
      <ul className="event-grid">
        {events.map((e) => (
          <ManagedEvent key={e.id} event={e} started={started} />
        ))}
      </ul>
    </section>
  );
}

export function Dashboard() {
  useTitle('My events');
  const { data, isPending, error, refetch } = useMyEvents();
  const { upcoming, past } = splitEvents(data ?? []);

  return (
    <div className="page">
      <div className="page-header">
        <h1>My events</h1>
        <Link className="btn btn-primary" to="/organizer/events/new">
          New event
        </Link>
      </div>
      {error && <ErrorState title="Could not load your events" error={error} onRetry={() => void refetch()} />}
      {isPending && <SkeletonCards label="Loading your events…" />}
      {data && data.length === 0 && (
        <EmptyState title="You haven't created any events yet" icon="market">
          <p>List your first one and people nearby can book it.</p>
          <Link className="btn btn-primary" to="/organizer/events/new">
            Create your first event
          </Link>
        </EmptyState>
      )}
      {data && data.length > 0 && (
        <>
          <Summary events={data} />
          <Analytics events={data} />
        </>
      )}
      <Section title="Upcoming" events={upcoming} started={false} />
      <Section title="Past" events={past} started />
    </div>
  );
}
