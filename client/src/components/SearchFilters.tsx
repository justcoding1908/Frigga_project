import { useState } from 'react';
import { CATEGORIES } from '../api/types';
import { todayInput } from '../lib/dates';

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

  return (
    <section className="filters card" aria-label="Search filters">
      <button
        type="button"
        className="btn btn-secondary filters-toggle"
        aria-expanded={open}
        aria-controls="filters-panel"
        onClick={() => setOpen((o) => !o)}
      >
        Filters
      </button>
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
        <div className="field">
          <label htmlFor="category">Category</label>
          <select id="category" value={values.category} onChange={(e) => onChange({ category: e.target.value })}>
            <option value="">All categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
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
      </div>
    </section>
  );
}
