import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import * as eventsApi from '../src/api/events';
import { renderWithProviders } from './test-utils';

beforeEach(() => {
  vi.spyOn(eventsApi, 'searchEvents').mockResolvedValue({ events: [], page: 1, limit: 20, hasMore: false });
});
afterEach(() => vi.restoreAllMocks());

describe('page titles', () => {
  it.each([
    ['/', 'NearBuzz — events near you'],
    ['/events', 'Events near you · NearBuzz'],
    ['/login', 'Log in · NearBuzz'],
    ['/register', 'Sign up · NearBuzz'],
    ['/nowhere', 'Page not found · NearBuzz'],
  ])('%s is titled "%s"', (route, title) => {
    renderWithProviders(<App />, { route });
    expect(document.title).toBe(title);
  });
});

describe('footer and filter drawer', () => {
  it('every page has a footer', () => {
    renderWithProviders(<App />, { route: '/login' });
    expect(screen.getByRole('contentinfo')).toHaveTextContent('NearBuzz');
  });

  it('the drawer closes with "Show results" or Escape', async () => {
    const user = userEvent.setup();
    renderWithProviders(<App />, { route: '/events' });
    const toggle = screen.getByRole('button', { name: 'Filters' });

    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await user.click(screen.getByRole('button', { name: 'Show results' }));
    expect(toggle).toHaveAttribute('aria-expanded', 'false');

    await user.click(toggle);
    await user.keyboard('{Escape}');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });
});
