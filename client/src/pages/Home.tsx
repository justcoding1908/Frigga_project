import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { errorMessage } from '../api/client';
import { EventList } from '../components/EventList';
import { EventMap } from '../components/EventMap';
import { SearchFilters, type FilterValues } from '../components/SearchFilters';
import { DEFAULT_CENTER, DEFAULT_RADIUS_KM } from '../config';
import { useSearchEvents } from '../hooks/queries';
import { dateToIso } from '../lib/dates';

function num(value: string | null, fallback: number): number {
  if (value === null || value.trim() === '') return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export function Home() {
  // The URL is the source of truth, so a search can be shared and survives a reload.
  const [params, setParams] = useSearchParams();
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  const lat = num(params.get('lat'), DEFAULT_CENTER.lat);
  const lng = num(params.get('lng'), DEFAULT_CENTER.lng);
  const radiusKm = Math.min(100, Math.max(1, num(params.get('radiusKm'), DEFAULT_RADIUS_KM)));
  const category = params.get('category') ?? '';
  const from = params.get('from') ?? '';
  const to = params.get('to') ?? '';

  const search = useMemo(
    () => ({
      lat,
      lng,
      radiusKm,
      ...(category ? { category } : {}),
      ...(dateToIso(from, 'start') ? { from: dateToIso(from, 'start') } : {}),
      ...(dateToIso(to, 'end') ? { to: dateToIso(to, 'end') } : {}),
    }),
    [lat, lng, radiusKm, category, from, to],
  );

  const query = useSearchEvents(search);
  const events = query.data?.pages.flatMap((p) => p.events) ?? [];

  function update(patch: Record<string, string | undefined>) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(patch)) {
      if (value === undefined || value === '') next.delete(key);
      else next.set(key, value);
    }
    setParams(next, { replace: true });
  }

  function onFilterChange(patch: Partial<FilterValues>) {
    // Only touch the keys that were actually changed ('' clears a filter).
    const changes: Record<string, string> = {};
    if (patch.radiusKm !== undefined) changes.radiusKm = String(patch.radiusKm);
    if (patch.category !== undefined) changes.category = patch.category;
    if (patch.from !== undefined) changes.from = patch.from;
    if (patch.to !== undefined) changes.to = patch.to;
    update(changes);
  }

  function useMyLocation() {
    if (!navigator.geolocation) {
      setLocationError('Your browser does not support location.');
      return;
    }
    setLocating(true);
    setLocationError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        update({ lat: pos.coords.latitude.toFixed(5), lng: pos.coords.longitude.toFixed(5) });
      },
      () => {
        setLocating(false);
        setLocationError('Could not get your location. Check your browser permissions.');
      },
      { timeout: 8000 },
    );
  }

  return (
    <div className="page">
      <h1>Events near you</h1>
      <div className="page-grid with-sidebar">
        <SearchFilters
          values={{ radiusKm, category, from, to }}
          onChange={onFilterChange}
          onUseLocation={useMyLocation}
          locating={locating}
          locationError={locationError}
        />
        <div className="results-grid">
          <EventMap center={{ lat, lng }} radiusKm={radiusKm} events={events} />
          <div>
            {query.isError && (
              <p className="alert alert-error" role="alert">
                {errorMessage(query.error)}
              </p>
            )}
            {query.isPending && <p className="muted">Loading events…</p>}
            {query.isSuccess && events.length === 0 && (
              <p className="empty">No upcoming events match these filters. Try a wider radius or different dates.</p>
            )}
            {events.length > 0 && <EventList events={events} />}
            {query.hasNextPage && (
              <p style={{ textAlign: 'center', marginTop: 'var(--space-4)' }}>
                <button
                  type="button"
                  className={`btn btn-secondary${query.isFetchingNextPage ? ' is-loading' : ''}`}
                  disabled={query.isFetchingNextPage}
                  onClick={() => void query.fetchNextPage()}
                >
                  Load more
                </button>
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
