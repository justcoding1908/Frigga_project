const pad = (n: number) => String(n).padStart(2, '0');

/** ISO string -> value for <input type="datetime-local"> (local time). */
export function isoToLocalInput(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** <input type="datetime-local"> value -> ISO string; '' if invalid. */
export function localInputToIso(value: string): string {
  if (!value) return '';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString();
}

/** 'YYYY-MM-DD' -> ISO at the start (or end) of that local day; undefined if empty or invalid. */
export function dateToIso(value: string | null | undefined, edge: 'start' | 'end'): string | undefined {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const d = new Date(`${value}T${edge === 'start' ? '00:00:00.000' : '23:59:59.999'}`);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

/** Today's local date as 'YYYY-MM-DD', for <input type="date">. */
export function todayInput(now = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const clock = (d: Date) => `${d.getHours() % 12 || 12}:${pad(d.getMinutes())} ${d.getHours() < 12 ? 'am' : 'pm'}`;

/**
 * The one way dates are shown: "Sun 3 Jan · 5:00 pm", with the year only when it isn't the current
 * one. Spelled out rather than left to the browser's locale, so it reads the same everywhere.
 */
export function formatDateTime(iso: string, now = new Date()): string {
  const d = new Date(iso);
  const year = d.getFullYear() === now.getFullYear() ? '' : ` ${d.getFullYear()}`;
  return `${WEEKDAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}${year} · ${clock(d)}`;
}

/** Start to end; an end on the same day shows only its time. */
export function formatDateRange(startIso: string, endIso: string, now = new Date()): string {
  const start = new Date(startIso);
  const end = new Date(endIso);
  const sameDay = start.toDateString() === end.toDateString();
  return `${formatDateTime(startIso, now)} – ${sameDay ? clock(end) : formatDateTime(endIso, now)}`;
}

export const QUICK_DATES = [
  { key: 'today', label: 'Today' },
  { key: 'weekend', label: 'This weekend' },
  { key: 'week', label: 'Next 7 days' },
] as const;
export type QuickDate = (typeof QUICK_DATES)[number]['key'];

/** The From and To dates behind each date quick-chip. On a Sunday "this weekend" is what's left of it. */
export function quickDateRange(key: QuickDate, now = new Date()): { from: string; to: string } {
  const day = (offset: number) => todayInput(new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset));
  if (key === 'today') return { from: day(0), to: day(0) };
  if (key === 'week') return { from: day(0), to: day(6) };
  const weekday = now.getDay(); // 0 = Sunday
  if (weekday === 0) return { from: day(0), to: day(0) };
  return { from: day(6 - weekday), to: day(7 - weekday) };
}
