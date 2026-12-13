import { describe, expect, it } from 'vitest';
import { formatDateRange, formatDateTime, quickDateRange } from '../src/lib/dates';

// Built from local time, so the expected text is the same in every time zone.
const at = (y: number, m: number, d: number, h: number, min = 0) => new Date(y, m - 1, d, h, min).toISOString();
const now = new Date(2027, 0, 1);

describe('date format', () => {
  it('reads like "Sun 3 Jan · 5:00 pm", without this year', () => {
    expect(formatDateTime(at(2027, 1, 3, 17), now)).toBe('Sun 3 Jan · 5:00 pm');
  });

  it('adds the year when it is not the current one', () => {
    expect(formatDateTime(at(2028, 1, 3, 17), now)).toBe('Mon 3 Jan 2028 · 5:00 pm');
  });

  it('handles midnight, noon and minutes', () => {
    expect(formatDateTime(at(2027, 3, 9, 0, 5), now)).toBe('Tue 9 Mar · 12:05 am');
    expect(formatDateTime(at(2027, 3, 9, 12), now)).toBe('Tue 9 Mar · 12:00 pm');
  });

  it('writes a same-day range once, and a longer one in full', () => {
    expect(formatDateRange(at(2027, 1, 3, 17), at(2027, 1, 3, 19), now)).toBe('Sun 3 Jan · 5:00 pm – 7:00 pm');
    expect(formatDateRange(at(2027, 1, 3, 22), at(2027, 1, 4, 1), now)).toBe(
      'Sun 3 Jan · 10:00 pm – Mon 4 Jan · 1:00 am',
    );
  });
});

describe('quickDateRange', () => {
  // 13 Dec 2026 is a Sunday.
  const at = (day: number) => new Date(2026, 11, day, 15, 0);

  it('covers today and the next seven days', () => {
    expect(quickDateRange('today', at(16))).toEqual({ from: '2026-12-16', to: '2026-12-16' });
    expect(quickDateRange('week', at(28))).toEqual({ from: '2026-12-28', to: '2027-01-03' });
  });

  it('picks the coming weekend, or what is left of the current one', () => {
    expect(quickDateRange('weekend', at(16))).toEqual({ from: '2026-12-19', to: '2026-12-20' });
    expect(quickDateRange('weekend', at(19))).toEqual({ from: '2026-12-19', to: '2026-12-20' });
    expect(quickDateRange('weekend', at(13))).toEqual({ from: '2026-12-13', to: '2026-12-13' });
  });
});
