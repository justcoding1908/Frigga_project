import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as eventsApi from '../src/api/events';
import type { EventItem } from '../src/api/types';
import { SurpriseMe } from '../src/components/SurpriseMe';
import { renderWithProviders } from './test-utils';

function event(id: string, seatsLeft = 5): EventItem {
  return {
    id, title: `Event ${id}`, description: '', category: 'music', startsAt: '2030-01-01T10:00:00.000Z',
    endsAt: '2030-01-01T12:00:00.000Z', lat: 0, lng: 0, address: '', capacity: 10, seatsBooked: 0, seatsLeft, organizer: 'o1',
  };
}
const page = (...events: EventItem[]) => ({ events, page: 1, limit: 20, hasMore: false });
const where = { lat: 23, lng: 80, radiusKm: 15, category: 'music' };

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.querySelectorAll('.confetti').forEach((c) => c.remove());
});

const lessMotion = () => vi.stubGlobal('matchMedia', () => ({ matches: true }));

async function open() {
  const user = userEvent.setup();
  renderWithProviders(<SurpriseMe search={where} />);
  await user.click(screen.getByRole('button', { name: 'Surprise me' }));
  return user;
}

describe('Surprise me', () => {
  it('spins, then lands on a nearby event with seats left', async () => {
    const search = vi.spyOn(eventsApi, 'searchEvents').mockResolvedValue(page(event('a'), event('b'), event('full', 0)));
    await open();
    const link = await screen.findByRole('link', { name: 'View event' }, { timeout: 5000 });
    expect(link.getAttribute('href')).toMatch(/^\/events\/(a|b)$/);
    expect(screen.getByRole('status')).toHaveTextContent('this weekend');
    expect(search).toHaveBeenCalledWith(expect.objectContaining({ ...where, to: expect.any(String) }));
    expect(document.querySelector('.confetti')).not.toBeNull();
  });

  it('"Spin again" lands somewhere else, and Escape closes', async () => {
    lessMotion();
    vi.spyOn(eventsApi, 'searchEvents').mockResolvedValue(page(event('a'), event('b')));
    const user = await open();
    const first = (await screen.findByRole('link', { name: 'View event' })).getAttribute('href');
    await user.click(screen.getByRole('button', { name: 'Spin again' }));
    await waitFor(() => expect(screen.getByRole('link', { name: 'View event' }).getAttribute('href')).not.toBe(first));
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('looks at the next 7 days when the weekend is empty, and says so when both are', async () => {
    lessMotion();
    const search = vi.spyOn(eventsApi, 'searchEvents').mockResolvedValueOnce(page(event('full', 0))).mockResolvedValueOnce(page(event('a')));
    const user = await open();
    expect(await screen.findByRole('status')).toHaveTextContent('in the next 7 days');

    search.mockResolvedValue(page());
    await user.click(screen.getByRole('button', { name: 'Spin again' }));
    expect(await within(screen.getByRole('dialog')).findByText(/Nothing with free seats/)).toBeInTheDocument();
  });
});
