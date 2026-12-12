import { Link } from 'react-router-dom';
import { errorMessage } from '../api/client';
import type { MyBooking } from '../api/types';
import { ConfirmButton } from '../components/ConfirmButton';
import { useCancelBooking, useMyBookings, useRefunds } from '../hooks/queries';
import { formatDateTime } from '../lib/dates';
import { formatPrice } from '../lib/money';

const startTime = (b: MyBooking) => new Date(b.event.startsAt).getTime();

/** Upcoming first (soonest at the top), then past ones (most recent first). */
export function sortBookings(bookings: MyBooking[], now = Date.now()): MyBooking[] {
  const upcoming = bookings.filter((b) => startTime(b) > now).sort((a, b) => startTime(a) - startTime(b));
  const past = bookings.filter((b) => startTime(b) <= now).sort((a, b) => startTime(b) - startTime(a));
  return [...upcoming, ...past];
}

function BookingCard({ booking }: { booking: MyBooking }) {
  const { event } = booking;
  const cancel = useCancelBooking();
  const started = startTime(booking) <= Date.now();

  return (
    <li className="card booking-card">
      <span className={`badge badge-${event.category}`}>{event.category}</span>
      <h3>
        <Link to={`/events/${event.id}`}>{event.title}</Link>
      </h3>
      <span className="meta">{formatDateTime(event.startsAt)}</span>
      {event.address && <span className="meta">{event.address}</span>}
      {!!booking.amountPaid && <span className="meta">Paid {formatPrice(booking.amountPaid)}</span>}
      <div className="booking-area">
        {started ? (
          // The server doesn't allow cancelling once an event has started.
          <span className="muted">This event has started</span>
        ) : booking.amountPaid ? (
          <ConfirmButton
            label="Cancel Booking"
            question={`Cancel and get ${formatPrice(booking.amountPaid)} back?`}
            confirmLabel="Yes, cancel and refund"
            busy={cancel.isPending}
            onConfirm={() => cancel.mutate(event.id)}
          />
        ) : (
          <button
            type="button"
            className={`btn btn-danger${cancel.isPending ? ' is-loading' : ''}`}
            disabled={cancel.isPending}
            onClick={() => cancel.mutate(event.id)}
          >
            Cancel Booking
          </button>
        )}
        {cancel.error && (
          <p className="field-error" role="alert">
            {errorMessage(cancel.error)}
          </p>
        )}
      </div>
    </li>
  );
}

function Refunds() {
  const { data, error } = useRefunds();
  if (error) {
    return (
      <p className="alert alert-error" role="alert">
        Could not load your refunds: {errorMessage(error)}
      </p>
    );
  }
  if (!data?.length) return null;
  return (
    <section aria-label="Refunds">
      <h2>Refunds</h2>
      <ul className="refund-list">
        {data.map((r) => (
          <li key={r.id} className="card">
            <strong>{r.eventTitle}</strong>
            <span>
              {formatPrice(r.amountPaid)} {r.refundStatus === 'refunded' ? 'refunded' : '— refund in progress'}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function MyBookings() {
  const { data, isPending, error } = useMyBookings();

  return (
    <div className="page">
      <h1>My Bookings</h1>
      {error && (
        <p className="alert alert-error" role="alert">
          {errorMessage(error)}
        </p>
      )}
      {isPending && <p className="muted">Loading…</p>}
      {data && data.length === 0 && (
        <p className="empty">
          You have no bookings yet. <Link to="/">Find an event</Link>
        </p>
      )}
      {data && data.length > 0 && (
        <ul className="event-grid">
          {sortBookings(data).map((b) => (
            <BookingCard key={b.id} booking={b} />
          ))}
        </ul>
      )}
      <Refunds />
    </div>
  );
}
