import { useNavigate } from 'react-router-dom';
import { EventForm } from '../../components/EventForm';
import { useCreateEvent } from '../../hooks/queries';
import { useTitle } from '../../hooks/useTitle';

export function EventCreate() {
  useTitle('New event');
  const navigate = useNavigate();
  const create = useCreateEvent();

  return (
    <div className="page">
      <h1>New event</h1>
      <EventForm
        submitLabel="Create event"
        busy={create.isPending}
        error={create.error}
        onSubmit={(input, photos) =>
          create.mutate(
            { input, photos },
            {
              onSuccess: ({ event, photoErrors }) => {
                if (photoErrors.length === 0) return navigate('/organizer');
                // The event exists now: continue on its edit page rather than create it twice.
                navigate(`/organizer/events/${event.id}/edit`, { replace: true, state: { photoErrors } });
              },
            },
          )
        }
      />
    </div>
  );
}
