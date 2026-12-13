import { useEffect, useState } from 'react';
import { CATEGORIES } from '../api/types';
import { QUICK_DATES, quickDateRange, todayInput } from '../lib/dates';

export interface FilterValues {
  radiusKm: number;
  category: string;
  from: string;
  to: string;
}

interface Props {
  values: FilterValues;
  onChange: (patch: Partial<FilterValues>) => void;
  onUseLocation: () => void;
  locating: boolean;
  locationError: string | null;
}

export function SearchFilters({ values, onChange, onUseLocation, locating, locationError }: Props) {
  // Only used on phones, where the panel collapses behind a toggle.
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [open]);

  return (
    <section className="filters card" aria-label="Search filters">
      {/* Outside the collapsible panel, so categories stay one tap away on phones. */}
      <div className="chip-row chip-row-scroll" role="group" aria-label="Category">
        {['', ...CATEGORIES].map((c) => (
          <button
            key={c}
            type="button"
            className="chip"
            aria-pressed={values.category === c}
            onClick={() => onChange({ category: c })}
          >
            {c ? c.charAt(0).toUpperCase() + c.slice(1) : 'All'}
          </button>
        ))}
      </div>
      <button
        type="button"
        className="btn btn-secondary filters-toggle"
        aria-expanded={open}
        aria-controls="filters-panel"
        onClick={() => setOpen((o) => !o)}
      >
        Filters
      </button>
      {/* Phones: tapping outside the drawer closes it. */}
      {open && <div className="filters-backdrop" aria-hidden="true" onClick={() => setOpen(false)} />}
      <div id="filters-panel" className={`filters-panel${open ? ' is-open' : ''}`}>
        <div className="field">
          <label htmlFor="radius">Radius: {values.radiusKm} km</label>
          <input
            id="radius"
            type="range"
            min={1}
            max={100}
            step={1}
            value={values.radiusKm}
            onChange={(e) => onChange({ radiusKm: Number(e.target.value) })}
          />
        </div>
        <div className="chip-row filters-dates" role="group" aria-label="Quick dates">
          {QUICK_DATES.map(({ key, label }) => {
            const range = quickDateRange(key);
            const active = values.from === range.from && values.to === range.to;
            return (
              <button
                key={key}
                type="button"
                className="chip"
                aria-pressed={active}
                // A second tap on the active chip clears the dates again.
                onClick={() => onChange(active ? { from: '', to: '' } : range)}
              >
                {label}
              </button>
            );
          })}
        </div>
        <div className="field">
          <label htmlFor="from">From</label>
          <input
            id="from"
            type="date"
            value={values.from}
            min={todayInput()}
            max={values.to || undefined}
            onChange={(e) => onChange({ from: e.target.value })}
          />
        </div>
        <div className="field">
          <label htmlFor="to">To</label>
          <input
            id="to"
            type="date"
            value={values.to}
            min={values.from || todayInput()}
            onChange={(e) => onChange({ to: e.target.value })}
          />
        </div>
        <button type="button" className={`btn btn-secondary${locating ? ' is-loading' : ''}`} disabled={locating} onClick={onUseLocation}>
          Use my location
        </button>
        {locationError && (
          <p className="field-error" role="alert">
            {locationError}
          </p>
        )}
        <button type="button" className="btn btn-primary filters-done" onClick={() => setOpen(false)}>
          Show results
        </button>
      </div>
    </section>
  );
}
