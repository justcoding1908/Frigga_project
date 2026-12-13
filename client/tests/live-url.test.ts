import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '../src/api/client';
import { liveSeatsUrl } from '../src/hooks/useLiveSeats';

describe('live seat stream address', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('uses the API address unless told otherwise', () => {
    vi.stubEnv('VITE_LIVE_URL', '');
    expect(liveSeatsUrl()).toBe(`${api.defaults.baseURL}/live/seats`);
  });

  it('can go straight to the server', () => {
    vi.stubEnv('VITE_LIVE_URL', 'https://api.example.test/api');
    expect(liveSeatsUrl()).toBe('https://api.example.test/api/live/seats');
  });
});
