import { Link, useNavigate, useParams } from 'react-router-dom';
import { errorMessage } from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import { organizerId } from '../../components/BookingButton';
import { EventForm } from '../../components/EventForm';
import { useEvent, useUpdateEvent } from '../../hooks/queries';

export function EventEdit() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { data: event, isPending, isFetchedAfterMount, error } = useEvent(id, { fresh: true });
  const update = useUpdateEvent(id);

  if (error) {
    return (
      <div className="page">
        <p className="alert alert-error" role="alert">
          {errorMessage(error)}
        </p>
      </div>
    );
  }
  // Wait for a fresh copy: a cached one could overwrite changes made elsewhere.
  if (isPending || !isFetchedAfterMount) return <div className="page muted">Loading…</div>;

  if (organizerId(event) !== user?.id) {
    return (
      <div className="page">
        <p className="alert alert-error" role="alert">
          You can only edit your own events.
        </p>
        <Link to="/organizer">Back to my events</Link>
      </div>
    );
  }

  // The server refuses changes once an event has started.
  const started = new Date(event.startsAt) <= new Date();

  return (
    <div className="page">
      <h1>{started ? 'View event' : 'Edit event'}</h1>
      {started && <p className="alert alert-info">This event has started, so it can no longer be changed.</p>}
      <EventForm
        key={event.id}
        event={event}
        readOnly={started}
        submitLabel="Save changes"
        busy={update.isPending}
        error={update.error}
        onSubmit={(input) => update.mutate(input, { onSuccess: () => navigate('/organizer') })}
      />
    </div>
  );
}
