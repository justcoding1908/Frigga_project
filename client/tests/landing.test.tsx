import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import * as eventsApi from '../src/api/events';
import { makeUser, renderWithProviders } from './test-utils';

vi.mock('../src/components/EventMap', () => ({ EventMap: () => <div /> }));

beforeEach(() => {
  vi.spyOn(eventsApi, 'searchEvents').mockResolvedValue({ events: [], page: 1, limit: 20, hasMore: false });
});
afterEach(() => vi.restoreAllMocks());

const landing = () => screen.queryByRole('heading', { name: 'Something fun is happening nearby' });

describe('landing page', () => {
  it('offers signed-out visitors both kinds of account', () => {
    renderWithProviders(<App />);
    expect(landing()).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Log in as attendee' })).toHaveAttribute('href', '/login?next=%2Fevents');
    expect(screen.getByRole('link', { name: 'Log in as organizer' })).toHaveAttribute('href', '/login?next=%2Forganizer');
  });

  it('the organizer sign-up button preselects the account type', async () => {
    const user = userEvent.setup();
    renderWithProviders(<App />);
    await user.click(screen.getByRole('link', { name: 'Sign up as organizer' }));
    expect(screen.getByLabelText('Account type')).toHaveValue('organizer');
  });

  it('is skipped for signed-in users and for shared search links', () => {
    const first = renderWithProviders(<App />, { user: makeUser() });
    expect(landing()).not.toBeInTheDocument();
    first.unmount();

    renderWithProviders(<App />, { route: '/?category=music' });
    expect(screen.getByRole('heading', { name: 'Events near you' })).toBeInTheDocument();
  });
});
