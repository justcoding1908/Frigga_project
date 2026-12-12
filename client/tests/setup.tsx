import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

afterEach(() => cleanup());

// Leaflet doesn't render in jsdom: replace the map components with light test doubles.
vi.mock('../src/components/EventMap', () => ({
  EventMap: ({ events }: { events: { id: string }[] }) => <div data-testid="event-map">{events.length} markers</div>,
}));
