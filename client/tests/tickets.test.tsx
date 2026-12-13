import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, type AxiosResponse } from 'axios';
import { Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as ticketsApi from '../src/api/tickets';
import { QrScanner } from '../src/components/QrScanner';
import { Ticket } from '../src/components/Ticket';
import { CheckIn } from '../src/pages/organizer/CheckIn';
import { makeUser, renderWithProviders } from './test-utils';

const code = `${'a'.repeat(24)}.abcdefgh12345678`;
afterEach(() => vi.restoreAllMocks());

describe('ticket', () => {
  it('is fetched only when opened, and shows the QR code and the typed code', async () => {
    const get = vi.spyOn(ticketsApi, 'getTicket').mockResolvedValue({ code, checkedInAt: null });
    const user = userEvent.setup();
    renderWithProviders(<Ticket eventId="e1" />, { user: makeUser() });
    expect(get).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Show ticket' }));
    expect(await screen.findByText(code)).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole('img', { name: 'Your ticket as a QR code' }).getAttribute('src')).toMatch(/^data:image\/svg/),
    );
  });

  it('says when it has been used', async () => {
    vi.spyOn(ticketsApi, 'getTicket').mockResolvedValue({ code, checkedInAt: new Date().toISOString() });
    const user = userEvent.setup();
    renderWithProviders(<Ticket eventId="e1" />, { user: makeUser() });
    await user.click(screen.getByRole('button', { name: 'Show ticket' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Checked in');
  });
});

describe('check-in page', () => {
  const render = () =>
    renderWithProviders(
      <Routes>
        <Route path="/organizer/events/:id/checkin" element={<CheckIn />} />
      </Routes>,
      { route: '/organizer/events/e1/checkin', user: makeUser({ role: 'organizer' }) },
    );

  it('admits a typed code and updates the count', async () => {
    let arrived = 0;
    vi.spyOn(ticketsApi, 'getCheckIns').mockImplementation(async () => ({ title: 'Book Club', arrived, total: 3 }));
    const admit = vi.spyOn(ticketsApi, 'checkIn').mockImplementation(async () => ({ name: 'Ravi', arrived: ++arrived, total: 3 }));
    const user = userEvent.setup();
    render();

    await user.type(await screen.findByLabelText('Or type the ticket code'), code);
    await user.click(screen.getByRole('button', { name: 'Check in' }));
    expect(admit).toHaveBeenCalledWith('e1', code);
    expect(await screen.findByText('✓ Welcome, Ravi')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('progressbar', { name: 'Arrived' })).toHaveAttribute('value', '1'));
    expect(screen.getByLabelText('Or type the ticket code')).toHaveValue('');
  });

  it("shows why a ticket was refused", async () => {
    vi.spyOn(ticketsApi, 'getCheckIns').mockResolvedValue({ title: 'Book Club', arrived: 1, total: 3 });
    vi.spyOn(ticketsApi, 'checkIn').mockRejectedValue(
      new AxiosError('x', '409', undefined, undefined, { status: 409, data: { error: 'Ravi is already checked in' } } as AxiosResponse),
    );
    const user = userEvent.setup();
    render();
    await user.type(await screen.findByLabelText('Or type the ticket code'), code);
    await user.click(screen.getByRole('button', { name: 'Check in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Ravi is already checked in');
  });

  it('explains when the camera is not available', async () => {
    const user = userEvent.setup();
    renderWithProviders(<QrScanner onCode={() => {}} />);
    await user.click(screen.getByRole('button', { name: 'Scan with camera' }));
    expect(screen.getByRole('alert')).toHaveTextContent('secure (https) page');
  });
});
