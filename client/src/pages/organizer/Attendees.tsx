import { Link, useParams } from 'react-router-dom';
import { errorMessage } from '../../api/client';
import { useAttendees, useEvent } from '../../hooks/queries';
import { formatDateTime } from '../../lib/dates';
import { formatPrice } from '../../lib/money';

/** The server only returns this list to the event's own organizer (403 otherwise). */
export function Attendees() {
  const { id } = useParams();
  const event = useEvent(id);
  const { data, isPending, error } = useAttendees(id);

  return (
    <div className="page">
      <Link to="/organizer">Back to my events</Link>
      <h1>Attendees</h1>
      {event.data && !error && (
        <p className="muted">
          {event.data.title} · {event.data.seatsBooked} of {event.data.capacity} seats booked
        </p>
      )}
      {error && (
        <p className="alert alert-error" role="alert">
          {errorMessage(error)}
        </p>
      )}
      {isPending && <p className="muted">Loading…</p>}
      {data && data.length === 0 && <p className="empty">Nobody has booked this event yet.</p>}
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
