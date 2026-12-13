import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as eventsApi from '../src/api/events';
import { CITIES } from '../src/config';
import { Home } from '../src/pages/Home';
import { renderWithProviders } from './test-utils';

const nothing = { events: [], page: 1, limit: 20, hasMore: false };
const [jabalpur, delhi] = CITIES;

describe('sample cities', () => {
  afterEach(() => vi.restoreAllMocks());

  it('starts in Jabalpur and searches the city you pick', async () => {
    const search = vi.spyOn(eventsApi, 'searchEvents').mockResolvedValue(nothing);
    const user = userEvent.setup();
    renderWithProviders(<Home />);
    expect(screen.getByRole('button', { name: 'Jabalpur' })).toHaveAttribute('aria-pressed', 'true');

    await user.click(screen.getByRole('button', { name: 'Delhi' }));
    expect(screen.getByRole('button', { name: 'Delhi' })).toHaveAttribute('aria-pressed', 'true');
    await waitFor(() => expect(search.mock.lastCall![0]).toMatchObject({ lat: delhi.lat, lng: delhi.lng }));
  });

  it('offers the sample events when there is nothing where you are', async () => {
    const search = vi.spyOn(eventsApi, 'searchEvents').mockResolvedValue(nothing);
    const user = userEvent.setup();
    renderWithProviders(<Home />, { route: '/?lat=19.07&lng=72.87' });

    await user.click(await screen.findByRole('button', { name: 'See sample events in Jabalpur' }));
    await waitFor(() => expect(search.mock.lastCall![0]).toMatchObject({ lat: jabalpur.lat, lng: jabalpur.lng }));
    expect(screen.queryByRole('button', { name: /See sample events/ })).not.toBeInTheDocument();
  });
});
