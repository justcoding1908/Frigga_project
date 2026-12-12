import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useAuth } from '../src/auth/AuthContext';
import * as eventsApi from '../src/api/events';
import { useEvent } from '../src/hooks/queries';
import { makeUser, renderWithProviders } from './test-utils';

function Who() {
  const { user } = useAuth();
  return <p>{user ? user.name : 'nobody'}</p>;
}

function EventTitle() {
  const { data } = useEvent('e1');
  return <p>{data ? data.title : 'loading'}</p>;
}

describe('test harness', () => {
  it('renders with providers and a fake session', () => {
    renderWithProviders(<Who />, { user: makeUser({ name: 'Maya' }) });
    expect(screen.getByText('Maya')).toBeInTheDocument();
  });

  it('defaults to signed out', () => {
    renderWithProviders(<Who />);
    expect(screen.getByText('nobody')).toBeInTheDocument();
  });

  it('loads data through the query hooks with the API mocked', async () => {
    vi.spyOn(eventsApi, 'getEvent').mockResolvedValue({ id: 'e1', title: 'Jazz night' } as never);
    renderWithProviders(<EventTitle />);
    expect(await screen.findByText('Jazz night')).toBeInTheDocument();
  });
});
