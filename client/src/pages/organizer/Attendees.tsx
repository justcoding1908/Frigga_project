import { Link, useParams } from 'react-router-dom';
import { EmptyState, ErrorState, SkeletonCards } from '../../components/States';
import { useAttendees, useEvent } from '../../hooks/queries';
import { formatDateTime } from '../../lib/dates';
import { formatPrice } from '../../lib/money';
import { useTitle } from '../../hooks/useTitle';

/** The server only returns this list to the event's own organizer (403 otherwise). */
export function Attendees() {
  const { id } = useParams();
  const event = useEvent(id);
  useTitle(event.data ? `Attendees: ${event.data.title}` : 'Attendees');
  const { data, isPending, error, refetch } = useAttendees(id);

  return (
    <div className="page">
      <Link to="/organizer">Back to my events</Link>
      <h1>Attendees</h1>
      {event.data && !error && (
        <p className="muted">
          {event.data.title} · {event.data.seatsBooked} of {event.data.capacity} seats booked
        </p>
      )}
      {error && <ErrorState title="Could not load the attendees" error={error} onRetry={() => void refetch()} />}
      {isPending && <SkeletonCards label="Loading attendees…" count={2} />}
      {data && data.length === 0 && (
        <EmptyState title="Nobody has booked this event yet." icon="community">
          <p>Bookings will appear here as they come in.</p>
        </EmptyState>
      )}
      {data && data.length > 0 && (
        <table className="card attendees">
          <thead>
            <tr>
              <th scope="col">Name</th>
              <th scope="col">Email</th>
              <th scope="col">Paid</th>
              <th scope="col">Booked at</th>
            </tr>
          </thead>
          <tbody>
            {data.map((b) => (
              <tr key={b.id}>
                {/* data-label supplies the column name in the stacked phone layout. */}
                <td data-label="Name">{b.user.name}</td>
                <td data-label="Email">
                  <a href={`mailto:${b.user.email}`}>{b.user.email}</a>
                </td>
                <td data-label="Paid">{formatPrice(b.amountPaid)}</td>
                <td data-label="Booked at">{formatDateTime(b.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
