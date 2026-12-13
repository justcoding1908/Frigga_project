import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LocationPicker } from '../src/components/LocationPicker';

const setView = vi.fn();
let opened: { center: number[]; zoom: number };

// The real component, over a stand-in map.
vi.unmock('../src/components/LocationPicker');
vi.mock('react-leaflet', () => ({
  MapContainer: ({ center, zoom, children }: { center: number[]; zoom: number; children: ReactNode }) => {
    opened = { center, zoom };
    return <div>{children}</div>;
  },
  TileLayer: () => null,
  Marker: () => null,
  useMap: () => ({ setView }),
  useMapEvents: () => null,
}));

function geolocation(getCurrentPosition: (ok: PositionCallback, fail: PositionErrorCallback) => void) {
  Object.defineProperty(navigator, 'geolocation', { value: { getCurrentPosition }, configurable: true });
}
const here = (ok: PositionCallback) => ok({ coords: { latitude: 19.07, longitude: 72.87 } } as GeolocationPosition);

afterEach(() => setView.mockClear());

describe('LocationPicker', () => {
  it('moves a new map to the organizer, at zoom 12', () => {
    geolocation(here);
    render(<LocationPicker value={null} onChange={() => {}} />);
    expect(setView).toHaveBeenCalledWith([19.07, 72.87], 12);
  });

  it('stays on the default city when location is refused', () => {
    geolocation((_ok, fail) => fail({} as GeolocationPositionError));
    render(<LocationPicker value={null} onChange={() => {}} />);
    expect(opened).toEqual({ center: [23.1815, 79.9864], zoom: 12 });
    expect(setView).not.toHaveBeenCalled();
  });

  it('does not move away from a pin, including one dropped while waiting', () => {
    let answer!: PositionCallback;
    geolocation((ok) => (answer = ok));
    const view = render(<LocationPicker value={null} onChange={() => {}} />);
    view.rerender(<LocationPicker value={{ lat: 23.2, lng: 80 }} onChange={() => {}} />);
    here(answer);
    expect(setView).not.toHaveBeenCalled();
  });
});
