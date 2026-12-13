import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { errorMessage } from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import { organizerId } from '../../components/BookingButton';
import { EventForm } from '../../components/EventForm';
import { useEvent, useUpdateEvent } from '../../hooks/queries';
import { useTitle } from '../../hooks/useTitle';

export function EventEdit() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { data: event, isPending, isFetchedAfterMount, error } = useEvent(id, { fresh: true });
  const update = useUpdateEvent(id);
  useTitle('Edit event');
  const location = useLocation();
  // Uploads that failed right after the event was created arrive in the navigation state.
  const [photoErrors, setPhotoErrors] = useState<string[]>(
    () => (location.state as { photoErrors?: string[] } | null)?.photoErrors ?? [],
  );
  const [attempt, setAttempt] = useState(0);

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
      {photoErrors.length > 0 && (
        <div className="alert alert-error" role="alert">
          Your event is saved, but not every photo change went through:
          <ul>
            {photoErrors.map((message) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
        </div>
      )}
      <EventForm
        // A new attempt starts the form again from what the server now has.
        key={`${event.id}-${attempt}`}
        event={event}
        readOnly={started}
        submitLabel="Save changes"
        busy={update.isPending}
        error={update.error}
        onSubmit={(input, photos) =>
          update.mutate(
            { input, photos },
            {
              onSuccess: (result) => {
                if (result.photoErrors.length === 0) return navigate('/organizer');
                setPhotoErrors(result.photoErrors);
                setAttempt((n) => n + 1);
              },
            },
          )
        }
      />
    </div>
  );
}
