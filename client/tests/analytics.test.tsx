import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { EventItem } from '../src/api/types';
import { Analytics, bookingsByCategory, bookingsByEvent } from '../src/components/Analytics';

function event(id: string, category: string, seatsBooked: number): EventItem {
  return {
    id, title: `Event ${id}`, description: '', category, startsAt: '', endsAt: '', lat: 0, lng: 0, address: '',
    capacity: 100, seatsBooked, seatsLeft: 100 - seatsBooked, organizer: 'u1',
  };
}
const events = [event('a', 'music', 10), event('b', 'food', 40), event('c', 'music', 50)];

describe('organizer analytics', () => {
  it('ranks events and adds up categories', () => {
    expect(bookingsByEvent(events).map((b) => [b.label, b.value])).toEqual([['Event c', 50], ['Event b', 40], ['Event a', 10]]);
    expect(bookingsByCategory(events).map((b) => [b.label, b.value])).toEqual([['Music', 60], ['Food', 40]]);
    expect(bookingsByCategory(events)[0]!.detail).toBe('music: 60 seats booked (60%) across 2 events');
  });

  it('draws bars in proportion and offers the numbers as a table', () => {
    const { container } = render(<Analytics events={events} />);
    const chart = screen.getByRole('region', { name: 'Bookings per event' });
    const widths = [...chart.querySelectorAll('.bar rect:first-child')].map((r) => r.getAttribute('width'));
    expect(widths).toEqual(['100%', '80%', '20%']);
    expect(within(chart).getAllByRole('row')).toHaveLength(4);
    expect(container.querySelectorAll('.chart')).toHaveLength(2);
  });

  it('draws no bar for no bookings, and shows only the ten busiest', () => {
    const many = Array.from({ length: 12 }, (_, i) => event(String(i), 'music', i));
    render(<Analytics events={many} />);
    const chart = screen.getByRole('region', { name: 'Bookings per event' });
    expect(chart.querySelectorAll('.bar-row')).toHaveLength(10);
    expect(within(chart).getByText(/Top 10 of 12/)).toBeInTheDocument();
    render(<Analytics events={[event('z', 'books', 0)]} />);
    expect(document.querySelectorAll('.chart')[2]!.querySelector('rect')).toBeNull();
  });
});
