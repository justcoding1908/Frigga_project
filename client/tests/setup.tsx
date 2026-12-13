import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

afterEach(() => cleanup());

// Leaflet doesn't render in jsdom: replace the map components with light test doubles.
vi.mock('../src/components/EventMap', () => ({
  EventMap: ({ events, activeId, onSelect }: { events: { id: string }[]; activeId?: string | null; onSelect?: (id: string) => void }) => (
    <div data-testid="event-map" data-active={activeId ?? ''}>
      {events.length} markers
      {events.map((e) => (
        <button key={e.id} type="button" aria-label={`pin ${e.id}`} onClick={() => onSelect?.(e.id)} />
      ))}
    </div>
  ),
}));

vi.mock('../src/components/LocationPicker', () => ({
  LocationPicker: ({ onChange }: { onChange: (p: { lat: number; lng: number }) => void }) => (
    <button type="button" onClick={() => onChange({ lat: 18.75, lng: 73.4 })}>
      Pick location
    </button>
  ),
}));
