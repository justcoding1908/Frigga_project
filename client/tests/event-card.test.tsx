import { describe, expect, it } from 'vitest';
import { CATEGORIES, type EventItem } from '../src/api/types';
import { EventCard } from '../src/components/EventList';
import { renderWithProviders } from './test-utils';

const event = (overrides: Partial<EventItem> = {}): EventItem => ({
  id: 'e1',
  title: 'Jazz Night',
  description: '',
  category: 'music',
  startsAt: '2030-01-01T10:00:00.000Z',
  endsAt: '2030-01-01T12:00:00.000Z',
  lat: 23.18,
  lng: 79.98,
  address: '',
  capacity: 20,
  seatsBooked: 0,
  seatsLeft: 20,
  organizer: 'o1',
  ...overrides,
});

const card = (e: EventItem) => renderWithProviders(<ul><EventCard event={e} /></ul>).container;

describe('event card cover', () => {
  it('shows the first photo', () => {
    const container = card(event({ photoIds: ['p1', 'p2'] }));
    expect(container.querySelector('img.event-cover')!.getAttribute('src')).toMatch(/\/events\/e1\/photos\/p1$/);
    expect(container.querySelector('.category-icon')).toBeNull();
  });

  it('shows a different icon for each category when there is no photo', () => {
    const drawings = CATEGORIES.map((category) => {
      const container = card(event({ category }));
      expect(container.querySelector('img')).toBeNull();
      const cover = container.querySelector(`.event-cover-empty.badge-${category}`)!;
      expect(cover.getAttribute('aria-hidden')).toBe('true');
      return cover.querySelector('path')!.getAttribute('d');
    });
    expect(new Set(drawings).size).toBe(CATEGORIES.length);
  });
});

describe('event card details', () => {
  it('shows one distance line and no address', () => {
    const container = card(event({ address: '2.2 km from Jabalpur centre', distanceKm: 2.2, price: 99 }));
    expect(container).toHaveTextContent('2.2 km away');
    expect(container).not.toHaveTextContent('Jabalpur centre');
    expect(container).toHaveTextContent('₹99');
  });

  it.each([
    [20, '20 seats left', 'seats'],
    [5, '5 seats left', 'seats seats-low'],
    [1, '1 seat left', 'seats seats-low'],
    [0, 'No seats left', 'seats seats-none'],
  ])('marks %i seats', (seatsLeft, text, className) => {
    const container = card(event({ seatsLeft }));
    const label = container.querySelector('.seats')!;
    expect(label).toHaveTextContent(text);
    expect(label.className).toBe(className);
  });
});
