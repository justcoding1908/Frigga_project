import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { errorMessage } from '../api/client';
import { photoUrl, searchEvents } from '../api/events';
import type { EventItem } from '../api/types';
import { celebrate } from '../lib/confetti';
import { dateToIso, quickDateRange } from '../lib/dates';
import { EventCard } from './EventList';

interface Props {
  search: { lat: number; lng: number; radiusKm: number; category?: string };
}

/** Delays between names on the reel: quick at first, then slowing to a stop. */
const REEL_MS = [70, 70, 70, 80, 90, 100, 110, 130, 150, 180, 220, 270, 330];

type State =
  | { step: 'closed' }
  | { step: 'loading' }
  | { step: 'spinning'; name: string }
  | { step: 'picked'; event: EventItem; when: string }
  | { step: 'none' }
  | { step: 'failed'; message: string };

/** Events with a seat left, this weekend if there are any, otherwise in the next seven days. */
async function candidates(search: Props['search'], now = new Date()) {
  for (const [key, when] of [
    ['weekend', 'this weekend'],
    ['week', 'in the next 7 days'],
  ] as const) {
    const range = quickDateRange(key, now);
    const from = dateToIso(range.from, 'start');
    const result = await searchEvents({
      ...search,
      // As on the search page: a start in the past is left to the server, which uses "now".
      ...(from && new Date(from) > now ? { from } : {}),
      to: dateToIso(range.to, 'end'),
    });
    const open = result.events.filter((e) => e.seatsLeft > 0);
    if (open.length > 0) return { events: open, when };
  }
  return { events: [], when: '' };
}

const pickOne = <T,>(items: T[]) => items[Math.floor(Math.random() * items.length)]!;

/** A candy wheel with a pointer at the top. Purely decoration. */
const Wheel = ({ spinning = false }: { spinning?: boolean }) => (
  <span className={`wheel${spinning ? ' wheel-spinning' : ''}`} aria-hidden="true">
    <span className="wheel-disc" />
    <span className="wheel-hub">?</span>
  </span>
);

/** For people who can't decide: spins through nearby events and lands on one. */
export function SurpriseMe({ search }: Props) {
  const [state, setState] = useState<State>({ step: 'closed' });
  const timer = useRef<number>();
  // Each spin has a number, so a slow answer can't reopen a window that was closed.
  const run = useRef(0);
  const last = useRef<string>();
  const dialog = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const open = state.step !== 'closed';

  function stop() {
    run.current++;
    window.clearTimeout(timer.current);
  }

  function close() {
    stop();
    setState({ step: 'closed' });
    opener.current?.focus();
  }

  useEffect(() => stop, []);

  useEffect(() => {
    if (!open) return;
    dialog.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  async function spin() {
    stop();
    const mine = run.current;
    setState({ step: 'loading' });
    let found;
    try {
      found = await candidates(search);
    } catch (err) {
      if (mine === run.current) setState({ step: 'failed', message: errorMessage(err) });
      return;
    }
    if (mine !== run.current) return;
    const { events, when } = found;
    if (events.length === 0) return setState({ step: 'none' });

    // "Spin again" shouldn't land on the same one while there is a choice.
    const others = events.filter((e) => e.id !== last.current);
    const event = pickOne(others.length > 0 ? others : events);
    last.current = event.id;

    const land = () => {
      setState({ step: 'picked', event, when });
      celebrate();
    };
    if (events.length === 1 || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return land();

    let i = 0;
    const tick = () => {
      if (i === REEL_MS.length) return land();
      setState({ step: 'spinning', name: events[i % events.length]!.title });
      timer.current = window.setTimeout(tick, REEL_MS[i++]);
    };
    tick();
  }

  const cover = state.step === 'picked' ? state.event.photoIds?.[0] : undefined;

  return (
    <>
      {/* The whole banner is the button, so there is no small target to hunt for. */}
      <button
        ref={opener}
        type="button"
        className="surprise-banner"
        aria-labelledby="surprise-title"
        aria-describedby="surprise-hint"
        onClick={() => void spin()}
      >
        <Wheel />
        <span className="surprise-text">
          <span className="surprise-title" id="surprise-title">
            Surprise me
          </span>
          <span id="surprise-hint">Can't decide? Spin the wheel and we'll pick an event near you.</span>
        </span>
        <span className="surprise-cta" aria-hidden="true">
          Spin it →
        </span>
      </button>
      {open && (
        <div className="surprise-overlay" onClick={(e) => e.target === e.currentTarget && close()}>
          <div ref={dialog} className="card surprise" role="dialog" aria-modal="true" aria-label="Surprise me" tabIndex={-1}>
            {/* One wheel across both steps, so it doesn't restart when the answer arrives. */}
            {(state.step === 'loading' || state.step === 'spinning') && <Wheel spinning />}
            {state.step === 'loading' && <p role="status">Looking around…</p>}
            {state.step === 'spinning' && (
              <div className="surprise-reel" aria-hidden="true">
                <span key={state.name}>{state.name}</span>
              </div>
            )}
            {state.step === 'picked' && (
              <>
                <h2 role="status">
                  You're going to {state.event.title} {state.when}!
                </h2>
                <ul className="event-grid surprise-card">
                  <EventCard event={state.event} preview={{ cover: cover && photoUrl(state.event.id, cover) }} />
                </ul>
                <Link className="btn btn-primary" to={`/events/${state.event.id}`}>
                  View event
                </Link>
              </>
            )}
            {state.step === 'none' && <p role="status">Nothing with free seats in the next 7 days here. Try a wider radius.</p>}
            {state.step === 'failed' && (
              <p className="field-error" role="alert">
                {state.message}
              </p>
            )}
            <div className="surprise-actions">
              {(state.step === 'picked' || state.step === 'failed') && (
                <button type="button" className="btn btn-secondary" onClick={() => void spin()}>
                  Spin again
                </button>
              )}
              <button type="button" className="btn btn-ghost" onClick={close}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
