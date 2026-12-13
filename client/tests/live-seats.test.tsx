import { act, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import * as eventsApi from '../src/api/events';
import { renderWithProviders } from './test-utils';

class FakeSource {
  static last: FakeSource;
  onmessage?: (m: { data: string }) => void;
  onerror?: () => void;
  onopen?: () => void;
  close = vi.fn();
  constructor(public url: string) {
    FakeSource.last = this;
  }
}

const event = {
  id: 'e1', title: 'Jazz Night', description: '', category: 'music', startsAt: '2030-01-01T10:00:00.000Z',
  endsAt: '2030-01-01T12:00:00.000Z', lat: 0, lng: 0, address: '', capacity: 10, seatsBooked: 4, seatsLeft: 6, organizer: 'o1',
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('live seat counts', () => {
  it('updates cards on screen without fetching again, and refetches after a dropped connection', async () => {
    vi.stubGlobal('EventSource', FakeSource);
    const search = vi.spyOn(eventsApi, 'searchEvents').mockResolvedValue({ events: [event], page: 1, limit: 20, hasMore: false });
    const view = renderWithProviders(<App />, { route: '/events' });

    const before = await screen.findByText('6 seats left');
    expect(before).not.toHaveClass('seats-changed');
    expect(FakeSource.last.url).toMatch(/\/api\/live\/seats$/);

    act(() => FakeSource.last.onmessage!({ data: JSON.stringify({ eventId: 'e1', seatsBooked: 8, seatsLeft: 2 }) }));
    expect(await screen.findByText('2 seats left')).toHaveClass('seats-low', 'seats-changed');
    expect(search).toHaveBeenCalledTimes(1);

    act(() => {
      FakeSource.last.onerror!();
      FakeSource.last.onopen!();
    });
    expect(search).toHaveBeenCalledTimes(2);

    view.unmount();
    expect(FakeSource.last.close).toHaveBeenCalled();
  });
});
