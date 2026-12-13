import { Link, useLocation } from 'react-router-dom';
import { errorMessage } from '../api/client';
import type { EventItem } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import {
  useBookSeat,
  useBuyTicket,
  useCancelBooking,
  useHolds,
  useMyBookings,
  useReleaseHold,
} from '../hooks/queries';
import { formatPrice } from '../lib/money';
import { ConfirmButton } from './ConfirmButton';
import { Ticket } from './Ticket';

export function organizerId(event: EventItem): string | undefined {
  const o = event.organizer;
  if (typeof o === 'string') return o;
  return o.id ?? o._id;
}

/** The booking area on the event page; see the state table in the plan. */
export function BookingButton({ event }: { event: EventItem }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  const isOwner = !!user && organizerId(event) === user.id;
  const bookings = useMyBookings(!!user && !isOwner);
  const holds = useHolds(!!user && !isOwner);
  const release = useReleaseHold();
  const book = useBookSeat();
  const buy = useBuyTicket();
  const cancel = useCancelBooking();
  const price = event.price ?? 0;

  if (loading) return null;

  if (!user) {
    const next = encodeURIComponent(location.pathname + location.search);
    return (
      <Link className="btn btn-primary" to={`/login?next=${next}`}>
        Log in to book
      </Link>
    );
  }

  if (isOwner) {
    // A started event can only be looked at, as on the dashboard.
    return (
      <div className="card-actions">
        <Link className="btn btn-primary" to={`/organizer/events/${event.id}/edit`}>
          {new Date(event.startsAt) <= new Date() ? 'View' : 'Edit'}
        </Link>
        <Link className="btn btn-secondary" to={`/organizer/events/${event.id}/attendees`}>
          Attendees
        </Link>
      </div>
    );
  }

  if (new Date(event.startsAt) <= new Date()) {
    return (
      <button type="button" className="btn btn-secondary" disabled>
        This event has started
      </button>
    );
  }

  if (bookings.isPending || holds.isPending) {
    return (
      <button type="button" className="btn btn-secondary is-loading" disabled>
        Checking your booking
      </button>
    );
  }

  // Without the list we can't tell whether this is booked, so offer a retry, not "Book a Seat".
  const failed = [bookings, holds].filter((q) => q.isError && !q.data);
  if (failed.length > 0) {
    return (
      <div className="booking-area">
        <p className="field-error" role="alert">
          Could not check your booking: {errorMessage(failed[0]!.error)}
        </p>
        <button type="button" className="btn btn-secondary" onClick={() => failed.forEach((q) => void q.refetch())}>
          Try again
        </button>
      </div>
    );
  }

  const booking = bookings.data?.find((b) => b.event.id === event.id);
  const hold = holds.data?.find((h) => h.eventId === event.id);
  const error = book.error ?? buy.error ?? cancel.error ?? release.error;
  const resetErrors = () => {
    book.reset();
    buy.reset();
    release.reset();
  };
  const cancelNow = () => {
    resetErrors();
    cancel.mutate(event.id);
  };
  const busy = book.isPending || buy.isPending;

  let button;
  // While paying, the seat is held: don't let a refresh turn this into "No seats left".
  if (booking?.amountPaid) {
    button = (
      <ConfirmButton
        label="Cancel Booking"
        question={`Cancel and get ${formatPrice(booking.amountPaid)} back?`}
        confirmLabel="Yes, cancel and refund"
        busy={cancel.isPending}
        onConfirm={cancelNow}
      />
    );
  } else if (booking) {
    button = (
      <button
        type="button"
        className={`btn btn-danger${cancel.isPending ? ' is-loading' : ''}`}
        disabled={cancel.isPending}
        onClick={cancelNow}
      >
        Cancel Booking
      </button>
    );
  } else if (hold) {
    // Their own held seat counts as taken, so this comes before "No seats left".
    button = (
      <>
        <p className="muted">A seat is held for you until you pay.</p>
        <button
          type="button"
          className={`btn btn-primary${busy ? ' is-loading' : ''}`}
          disabled={busy || release.isPending}
          onClick={() => {
            resetErrors();
            buy.mutate({ eventId: event.id, title: event.title, buyer: user });
          }}
        >
          Complete payment · {formatPrice(hold.amountPaid)}
        </button>
        <button
          type="button"
          className={`btn btn-secondary${release.isPending ? ' is-loading' : ''}`}
          disabled={busy || release.isPending}
          onClick={() => {
            resetErrors();
            release.mutate(event.id);
          }}
        >
          Release seat
        </button>
      </>
    );
  } else if (event.seatsLeft <= 0 && !busy) {
    button = (
      <button type="button" className="btn btn-secondary" disabled>
        No seats left
      </button>
    );
  } else {
    button = (
      <button
        type="button"
        className={`btn btn-primary${busy ? ' is-loading' : ''}`}
        disabled={busy}
        onClick={() => {
          cancel.reset();
          resetErrors();
          if (price > 0) buy.mutate({ eventId: event.id, title: event.title, buyer: user });
          else book.mutate(event.id);
        }}
      >
        {price > 0 ? `Book a Seat · ${formatPrice(price)}` : 'Book a Seat'}
      </button>
    );
  }

  return (
    <div className="booking-area">
      {booking && <Ticket key={event.id} eventId={event.id} />}
      {button}
      {error && (
        <p className="field-error" role="alert">
          {errorMessage(error)}
        </p>
      )}
    </div>
  );
}
