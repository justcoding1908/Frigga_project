import { useNavigate } from 'react-router-dom';
import { EventForm } from '../../components/EventForm';
import { useCreateEvent } from '../../hooks/queries';

export function EventCreate() {
  const navigate = useNavigate();
  const create = useCreateEvent();

  return (
    <div className="page">
      <h1>New event</h1>
      <EventForm
        submitLabel="Create event"
        busy={create.isPending}
        error={create.error}
        onSubmit={(input) => create.mutate(input, { onSuccess: () => navigate('/organizer') })}
      />
    </div>
  );
}
