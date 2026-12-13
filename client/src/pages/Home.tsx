import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { cardId, EventList } from '../components/EventList';
import { EventMap } from '../components/EventMap';
import { SearchFilters, type FilterValues } from '../components/SearchFilters';
import { SurpriseMe } from '../components/SurpriseMe';
import { EmptyState, ErrorState, SkeletonCards } from '../components/States';
import { CITIES, DEFAULT_CENTER, DEFAULT_RADIUS_KM } from '../config';
import { haversineKm } from '../lib/distance';
import { useSearchEvents } from '../hooks/queries';
import { dateToIso } from '../lib/dates';
import { useTitle } from '../hooks/useTitle';

function num(value: string | null, fallback: number): number {
  if (value === null || value.trim() === '') return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export function Home() {
  useTitle('Events near you');
  // The URL is the source of truth, so a search can be shared and survives a reload.
  const [params, setParams] = useSearchParams();
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  // A hovered card wins over the last clicked pin, so the two never light up at once.
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const activeId = hoveredId ?? selectedId;

  const lat = num(params.get('lat'), DEFAULT_CENTER.lat);
  const lng = num(params.get('lng'), DEFAULT_CENTER.lng);
  const radiusKm = Math.min(100, Math.max(1, num(params.get('radiusKm'), DEFAULT_RADIUS_KM)));
  const category = params.get('category') ?? '';
  const from = params.get('from') ?? '';
  const to = params.get('to') ?? '';

  const search = useMemo(() => {
    // Only a future start date is sent. Without it the server uses "now", so choosing today
    // (or a past date) can't bring back events that have already started.
    const fromIso = dateToIso(from, 'start');
    const toIso = dateToIso(to, 'end');
    return {
      lat,
      lng,
      radiusKm,
      ...(category ? { category } : {}),
      ...(fromIso && new Date(fromIso) > new Date() ? { from: fromIso } : {}),
      ...(toIso ? { to: toIso } : {}),
    };
  }, [lat, lng, radiusKm, category, from, to]);

  // The location callback can run long after the click, so it must read the latest URL
  // params, and must do nothing if the page has been left.
  const latestParams = useRef(params);
  latestParams.current = params;
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const query = useSearchEvents(search);
  const events = query.data?.pages.flatMap((p) => p.events) ?? [];

  function update(patch: Record<string, string | undefined>) {
    const next = new URLSearchParams(latestParams.current);
    for (const [key, value] of Object.entries(patch)) {
      if (value === undefined || value === '') next.delete(key);
      else next.set(key, value);
    }
    setParams(next, { replace: true });
  }

  const city = CITIES.find((c) => haversineKm(c, { lat, lng }) < 1);

  function showCity(to: (typeof CITIES)[number]) {
    update({ lat: String(to.lat), lng: String(to.lng) });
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

  function selectPin(id: string) {
    setSelectedId(id);
    // 'nearest' leaves the page still when the card is already on screen.
    document.getElementById(cardId(id))?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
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
        if (!mounted.current) return;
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
      <div className="chip-row city-row" role="group" aria-label="City">
        {CITIES.map((c) => (
          <button key={c.name} type="button" className="chip" aria-pressed={city === c} onClick={() => showCity(c)}>
            {c.name}
          </button>
        ))}
      </div>
      <SurpriseMe search={{ lat, lng, radiusKm, ...(category ? { category } : {}) }} />
      <div className="page-grid">
        <SearchFilters
          values={{ radiusKm, category, from, to }}
          onChange={onFilterChange}
          onUseLocation={useMyLocation}
          locating={locating}
          locationError={locationError}
        />
        {/* The map comes first so that it sits above the list on narrow screens. */}
        <div className="search-results">
          <div className="search-map">
            <EventMap center={{ lat, lng }} radiusKm={radiusKm} events={events} activeId={activeId} onSelect={selectPin} />
          </div>
          <div className="search-list">
            {query.isError && (
              <ErrorState title="Could not load events" error={query.error} onRetry={() => void query.refetch()} />
            )}
            {query.isPending && <SkeletonCards label="Loading events…" cover />}
            {query.isSuccess && events.length === 0 && (
              <EmptyState title="No upcoming events match these filters" icon="music">
                <p>Try a wider radius or different dates.</p>
                <div className="empty-actions">
                  {!city && (
                    <button type="button" className="btn btn-primary" onClick={() => showCity(CITIES[0])}>
                      See sample events in {CITIES[0].name}
                    </button>
                  )}
                  {(category || from || to) && (
                    <button type="button" className="btn btn-secondary" onClick={() => update({ category: '', from: '', to: '' })}>
                      Clear filters
                    </button>
                  )}
                  {radiusKm < 100 && (
                    <button type="button" className="btn btn-primary" onClick={() => update({ radiusKm: '100' })}>
                      Search within 100 km
                    </button>
                  )}
                </div>
              </EmptyState>
            )}
            {events.length > 0 && <EventList events={events} activeId={activeId} onHover={setHoveredId} />}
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
