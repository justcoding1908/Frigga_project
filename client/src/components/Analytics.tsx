import type { EventItem } from '../api/types';

export interface Bar {
  key: string;
  label: string;
  value: number;
  /** Shown when hovering the row. */
  detail: string;
}

const seats = (n: number) => `${n} ${n === 1 ? 'seat' : 'seats'}`;

/** Most booked first; ties keep a stable, readable order. */
const ranked = (bars: Bar[]) => bars.sort((a, b) => b.value - a.value || a.label.localeCompare(b.label));

export function bookingsByEvent(events: EventItem[]): Bar[] {
  return ranked(
    events.map((e) => ({ key: e.id, label: e.title, value: e.seatsBooked, detail: `${e.title}: ${e.seatsBooked} of ${seats(e.capacity)} booked` })),
  );
}

export function bookingsByCategory(events: EventItem[]): Bar[] {
  const totals = new Map<string, { booked: number; count: number }>();
  for (const e of events) {
    const t = totals.get(e.category) ?? { booked: 0, count: 0 };
    totals.set(e.category, { booked: t.booked + e.seatsBooked, count: t.count + 1 });
  }
  const all = events.reduce((sum, e) => sum + e.seatsBooked, 0);
  return ranked(
    [...totals].map(([category, { booked, count }]) => ({
      key: category,
      label: category.charAt(0).toUpperCase() + category.slice(1),
      value: booked,
      detail: `${category}: ${seats(booked)} booked (${all ? Math.round((booked / all) * 100) : 0}%) across ${count} ${count === 1 ? 'event' : 'events'}`,
    })),
  );
}

const SHOWN = 10;

/**
 * One measure, so one colour and no legend. Every bar starts at zero and carries its value, and
 * the same numbers are available as a table.
 */
function BarChart({ title, column, bars }: { title: string; column: string; bars: Bar[] }) {
  const max = Math.max(1, ...bars.map((b) => b.value));
  return (
    <section className="card chart" aria-label={title}>
      <h2>{title}</h2>
      <ul className="bars">
        {bars.slice(0, SHOWN).map((b) => (
          <li key={b.key} className="bar-row" title={b.detail}>
            <span className="bar-label">{b.label}</span>
            <svg className="bar" aria-hidden="true">
              {b.value > 0 && (
                <>
                  <rect className="bar-fill" width={`${(b.value / max) * 100}%`} height="100%" rx="4" />
                  {/* Squares off the end that sits on the baseline. */}
                  <rect className="bar-fill" width={`${(b.value / max) * 50}%`} height="100%" />
                </>
              )}
            </svg>
            <span className="bar-value">{b.value}</span>
          </li>
        ))}
      </ul>
      {bars.length > SHOWN && <p className="muted">Top {SHOWN} of {bars.length}. The table lists all of them.</p>}
      <details>
        <summary>Show as table</summary>
        <table>
          <thead>
            <tr>
              <th scope="col">{column}</th>
              <th scope="col">Seats booked</th>
            </tr>
          </thead>
          <tbody>
            {bars.map((b) => (
              <tr key={b.key}>
                <td>{b.label}</td>
                <td>{b.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}

export function Analytics({ events }: { events: EventItem[] }) {
  return (
    <div className="analytics">
      <BarChart title="Bookings per event" column="Event" bars={bookingsByEvent(events)} />
      <BarChart title="Bookings by category" column="Category" bars={bookingsByCategory(events)} />
    </div>
  );
}
