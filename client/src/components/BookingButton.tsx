import { Link, useLocation } from 'react-router-dom';
import { errorMessage } from '../api/client';
import type { EventItem } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { useBookSeat, useCancelBooking, useMyBookings } from '../hooks/queries';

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
  const book = useBookSeat();
  const cancel = useCancelBooking();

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
    return (
      <Link className="btn btn-secondary" to={`/organizer/events/${event.id}/edit`}>
        Manage event
      </Link>
    );
  }

  if (new Date(event.startsAt) <= new Date()) {
    return (
      <button type="button" className="btn btn-secondary" disabled>
        This event has started
      </button>
    );
  }

  if (bookings.isPending) {
    return (
      <button type="button" className="btn btn-secondary is-loading" disabled>
        Checking your booking
      </button>
    );
  }

  // Without the list we can't tell whether this is booked, so offer a retry, not "Book a Seat".
  if (bookings.isError && !bookings.data) {
    return (
      <div className="booking-area">
        <p className="field-error" role="alert">
          Could not check your booking: {errorMessage(bookings.error)}
        </p>
        <button type="button" className="btn btn-secondary" onClick={() => void bookings.refetch()}>
          Try again
        </button>
      </div>
    );
  }

  const booked = bookings.data?.some((b) => b.event.id === event.id) ?? false;
  const error = book.error ?? cancel.error;

  let button;
  if (booked) {
    button = (
      <button
        type="button"
        className={`btn btn-danger${cancel.isPending ? ' is-loading' : ''}`}
        disabled={cancel.isPending}
        onClick={() => {
          book.reset();
          cancel.mutate(event.id);
        }}
      >
        Cancel Booking
      </button>
    );
  } else if (event.seatsLeft <= 0) {
    button = (
      <button type="button" className="btn btn-secondary" disabled>
        No seats left
      </button>
    );
  } else {
    button = (
      <button
        type="button"
        className={`btn btn-primary${book.isPending ? ' is-loading' : ''}`}
        disabled={book.isPending}
        onClick={() => {
          cancel.reset();
          book.mutate(event.id);
        }}
      >
        Book a Seat
      </button>
    );
  }

  return (
    <div className="booking-area">
      {button}
      {error && (
        <p className="field-error" role="alert">
          {errorMessage(error)}
        </p>
      )}
    </div>
  );
}
