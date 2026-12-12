import { act, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as eventsApi from '../src/api/events';
import type { EventItem } from '../src/api/types';
import { SOLD_OUT_REFRESH_MS, useEvent } from '../src/hooks/queries';
import { renderWithProviders } from './test-utils';

function Seats() {
  const { data } = useEvent('e1');
  return <p>{data ? `${data.seatsLeft} left` : 'loading'}</p>;
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('a sold-out event page', () => {
  it('keeps checking until a seat comes back, then stops', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const get = vi
      .spyOn(eventsApi, 'getEvent')
      .mockResolvedValueOnce({ id: 'e1', seatsLeft: 0 } as EventItem)
      .mockResolvedValue({ id: 'e1', seatsLeft: 1 } as EventItem);
    renderWithProviders(<Seats />);
    expect(await screen.findByText('0 left')).toBeInTheDocument();

    await act(() => vi.advanceTimersByTimeAsync(SOLD_OUT_REFRESH_MS));
    expect(await screen.findByText('1 left')).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(SOLD_OUT_REFRESH_MS * 3));
    expect(get).toHaveBeenCalledTimes(2);
  });
});
