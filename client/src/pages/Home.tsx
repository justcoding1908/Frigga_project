import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, errorMessage } from '../api/client';
import type { EventItem, EventsPage } from '../api/types';
import { EventMap } from '../components/EventMap';
import { DEFAULT_CENTER, DEFAULT_RADIUS_KM } from '../config';

export function Home() {
  const [center, setCenter] = useState(DEFAULT_CENTER);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Use the browser's location if the person allows it.
  useEffect(() => {
    navigator.geolocation?.getCurrentPosition(
      (pos) => setCenter({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => undefined,
      { timeout: 5000 },
    );
  }, []);

  useEffect(() => {
    setError(null);
    api
      .get<EventsPage>('/events', { params: { ...center, radiusKm: DEFAULT_RADIUS_KM, limit: 50 } })
      .then((res) => setEvents(res.data.events))
      .catch((err) => setError(errorMessage(err)));
  }, [center]);

  return (
    <div className="page">
      <h1>Events near you</h1>
      <p className="muted">
        Upcoming events within {DEFAULT_RADIUS_KM} km. Search filters are coming in the next iteration.
      </p>
      {error && <p className="error">{error}</p>}
      <EventMap center={center} radiusKm={DEFAULT_RADIUS_KM} events={events} />
      <ul>
        {events.map((e) => (
          <li key={e.id}>
            <Link to={`/events/${e.id}`}>{e.title}</Link> · {e.category} · {e.distanceKm} km ·{' '}
            {e.seatsLeft > 0 ? `${e.seatsLeft} seats left` : 'No seats left'}
          </li>
        ))}
      </ul>
    </div>
  );
}
