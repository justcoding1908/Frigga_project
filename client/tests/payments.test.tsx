import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as bookingsApi from '../src/api/bookings';
import type { EventItem, MyBooking } from '../src/api/types';
import { BookingButton } from '../src/components/BookingButton';
import * as checkoutWindow from '../src/lib/razorpay';
import { MyBookings } from '../src/pages/MyBookings';
import { makeUser, renderWithProviders } from './test-utils';

const startsAt = new Date(Date.now() + 3 * 864e5).toISOString();
const event: EventItem = {
  id: 'e1',
  title: 'Jazz Night',
  description: '',
  category: 'music',
  startsAt,
  endsAt: startsAt,
  lat: 23.18,
  lng: 79.98,
  address: '',
  capacity: 20,
  seatsBooked: 0,
  seatsLeft: 20,
  price: 250,
  organizer: { id: 'org', name: 'Maya' },
};
const paid: MyBooking = {
  id: 'b1',
  user: 'u1',
  status: 'active',
  createdAt: startsAt,
  cancelledAt: null,
  amountPaid: 250,
  event,
};
const checkout = { orderId: 'order_1', amount: 25_000, currency: 'INR', keyId: 'rzp_test_x', expiresInSeconds: 600 };
const proof = { razorpay_order_id: 'order_1', razorpay_payment_id: 'pay_1', razorpay_signature: 'sig' };

function mockApi(bookings: MyBooking[] = []) {
  return {
    list: vi.spyOn(bookingsApi, 'listMyBookings').mockResolvedValue(bookings),
    refunds: vi.spyOn(bookingsApi, 'listRefunds').mockResolvedValue([]),
    holds: vi.spyOn(bookingsApi, 'listHolds').mockResolvedValue([]),
    start: vi.spyOn(bookingsApi, 'startCheckout').mockResolvedValue(checkout),
    confirm: vi.spyOn(bookingsApi, 'confirmCheckout').mockResolvedValue({ seatsLeft: 19 }),
    abandon: vi.spyOn(bookingsApi, 'abandonCheckout').mockResolvedValue(),
    free: vi.spyOn(bookingsApi, 'bookSeat').mockResolvedValue({ seatsLeft: 19 }),
    cancel: vi.spyOn(bookingsApi, 'cancelBooking').mockResolvedValue({ seatsLeft: 20 }),
  };
}

const bookButton = () => screen.findByRole('button', { name: 'Book a Seat · ₹250' });

afterEach(() => {
  vi.restoreAllMocks();
  document.querySelectorAll('.confetti').forEach((layer) => layer.remove());
});

const confetti = () => document.querySelector('.confetti');

describe('paying for a ticket', () => {
  it('holds a seat, opens the payment window and confirms', async () => {
    const api = mockApi();
    const open = vi.spyOn(checkoutWindow, 'openCheckout').mockResolvedValue(proof);
    const user = userEvent.setup();
    renderWithProviders(<BookingButton event={event} />, { user: makeUser() });

    await user.click(await bookButton());

    await waitFor(() => expect(api.confirm).toHaveBeenCalledWith('e1', proof));
    expect(open).toHaveBeenCalledWith(checkout, expect.objectContaining({ description: 'Jazz Night' }));
    expect(api.free).not.toHaveBeenCalled();
    expect(api.abandon).not.toHaveBeenCalled();
    await waitFor(() => expect(confetti()).not.toBeNull());
  });

  it('gives the seat back when the window is closed', async () => {
    const api = mockApi();
    vi.spyOn(checkoutWindow, 'openCheckout').mockResolvedValue(null);
    const user = userEvent.setup();
    renderWithProviders(<BookingButton event={event} />, { user: makeUser() });

    await user.click(await bookButton());

    await waitFor(() => expect(api.abandon).toHaveBeenCalledWith('e1'));
    await bookButton();
    expect(confetti()).toBeNull();
    expect(api.confirm).not.toHaveBeenCalled();
  });

  it('gives the seat back when the payment window cannot load', async () => {
    const api = mockApi();
    vi.spyOn(checkoutWindow, 'openCheckout').mockRejectedValue(new Error('Could not load the payment window'));
    const user = userEvent.setup();
    renderWithProviders(<BookingButton event={event} />, { user: makeUser() });

    await user.click(await bookButton());

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the payment window');
    expect(api.abandon).toHaveBeenCalledWith('e1');
  });

  it('closes the payment window before the seat hold ends', () => {
    expect(checkoutWindow.windowTimeout(600)).toBe(480);
    expect(checkoutWindow.windowTimeout(200)).toBe(140);
    expect(checkoutWindow.windowTimeout(10)).toBe(30);
  });

  it('explains what happens to the money when confirming fails', async () => {
    const api = mockApi();
    api.confirm.mockRejectedValue(new Error('Network Error'));
    vi.spyOn(checkoutWindow, 'openCheckout').mockResolvedValue(proof);
    const user = userEvent.setup();
    renderWithProviders(<BookingButton event={event} />, { user: makeUser() });

    await user.click(await bookButton());

    expect(await screen.findByRole('alert')).toHaveTextContent('confirmed or refunded automatically');
  });

  it('asks before cancelling a paid ticket', async () => {
    const api = mockApi([paid]);
    const user = userEvent.setup();
    renderWithProviders(<MyBookings />, { user: makeUser() });

    expect(await screen.findByText('Paid ₹250')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancel Booking' }));
    expect(screen.getByText('Cancel and get ₹250 back?')).toBeInTheDocument();
    expect(api.cancel).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Yes, cancel and refund' }));
    await waitFor(() => expect(api.cancel).toHaveBeenCalledWith('e1'));
  });

  it('lists refunds, including ones still in progress', async () => {
    mockApi().refunds.mockResolvedValue([
      { id: 'r1', eventTitle: 'Old Gig', amountPaid: 199, refundStatus: 'refunded', cancelledAt: null },
      { id: 'r2', eventTitle: 'Food Walk', amountPaid: 99, refundStatus: 'pending', cancelledAt: null },
    ]);
    renderWithProviders(<MyBookings />, { user: makeUser() });

    expect(await screen.findByText('₹199 refunded')).toBeInTheDocument();
    expect(screen.getByText('₹99 — refund in progress')).toBeInTheDocument();
  });
});

describe('simulated payments', () => {
  const simulated = { ...checkout, simulated: true };

  async function openWindow() {
    const api = mockApi();
    api.start.mockResolvedValue(simulated);
    const pay = vi.spyOn(bookingsApi, 'simulatePayment').mockResolvedValue(proof);
    const razorpayWindow = vi.spyOn(checkoutWindow, 'openCheckout');
    const user = userEvent.setup();
    renderWithProviders(<BookingButton event={event} />, { user: makeUser() });
    await user.click(await bookButton());
    await screen.findByRole('dialog', { name: 'Test payment' });
    expect(razorpayWindow).not.toHaveBeenCalled();
    return { api, pay, user };
  }

  it('can fail and then pay, which confirms the booking', async () => {
    const { api, pay, user } = await openWindow();

    await user.click(screen.getByRole('button', { name: 'Fail payment' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Payment failed');
    expect(pay).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Pay ₹250' }));
    await waitFor(() => expect(api.confirm).toHaveBeenCalledWith('e1', proof));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(api.abandon).not.toHaveBeenCalled();
  });

  it('gives the seat back when closed', async () => {
    const { api, user } = await openWindow();

    await user.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(api.abandon).toHaveBeenCalledWith('e1'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(api.confirm).not.toHaveBeenCalled();
  });
});

describe('review fixes', () => {
  it('offers a retry when the held seats cannot be loaded', async () => {
    const api = mockApi();
    api.holds.mockRejectedValueOnce(new Error('Server is down'));
    const user = userEvent.setup();
    renderWithProviders(<BookingButton event={{ ...event, seatsLeft: 0 }} />, { user: makeUser() });

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not check your booking');
    expect(screen.queryByRole('button', { name: 'No seats left' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('button', { name: 'No seats left' })).toBeDisabled();
  });

  it('keeps the payment window while a payment is on its way, even on Back', async () => {
    const api = mockApi();
    api.start.mockResolvedValue({ ...checkout, simulated: true });
    let finish!: (p: typeof proof) => void;
    vi.spyOn(bookingsApi, 'simulatePayment').mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const user = userEvent.setup();
    renderWithProviders(<BookingButton event={event} />, { user: makeUser() });

    await user.click(await bookButton());
    await user.click(await screen.findByRole('button', { name: 'Pay ₹250' }));
    window.dispatchEvent(new PopStateEvent('popstate'));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(api.abandon).not.toHaveBeenCalled();

    finish(proof);
    await waitFor(() => expect(api.confirm).toHaveBeenCalledWith('e1', proof));
  });
});
