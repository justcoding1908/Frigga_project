import { AxiosError } from 'axios';
import { useState, type FormEvent, type ReactNode } from 'react';
import { errorMessage } from '../api/client';
import { CATEGORIES, type EventInput, type EventItem } from '../api/types';
import { photoUrl } from '../api/events';
import { useObjectUrl } from '../hooks/useObjectUrl';
import { isoToLocalInput, localInputToIso } from '../lib/dates';
import type { PhotoChanges } from '../lib/photos';
import { EventCard } from './EventList';
import { LocationPicker, type LatLng } from './LocationPicker';
import { PhotoPicker } from './PhotoPicker';

interface Values {
  title: string;
  description: string;
  category: string;
  startsAt: string;
  endsAt: string;
  address: string;
  capacity: string;
  price: string;
  location: LatLng | null;
}

export type FormErrors = Partial<Record<keyof Values, string>>;

function initialValues(event?: EventItem): Values {
  if (!event) {
    return {
      title: '',
      description: '',
      category: '',
      startsAt: '',
      endsAt: '',
      address: '',
      capacity: '',
      price: '0',
      location: null,
    };
  }
  return {
    title: event.title,
    description: event.description,
    category: event.category,
    startsAt: isoToLocalInput(event.startsAt),
    endsAt: isoToLocalInput(event.endsAt),
    address: event.address,
    capacity: String(event.capacity),
    price: String(event.price ?? 0),
    location: { lat: event.lat, lng: event.lng },
  };
}

/** The same rules the server enforces, so mistakes show up before submitting. */
export function validateEvent(v: Values, seatsBooked = 0, now = new Date()): FormErrors {
  const errors: FormErrors = {};
  const title = v.title.trim();
  if (title.length < 3 || title.length > 120) errors.title = 'Title must be 3 to 120 characters';
  if (v.description.trim().length > 2000) errors.description = 'Description must be at most 2000 characters';
  if (!v.category) errors.category = 'Choose a category';

  const starts = localInputToIso(v.startsAt);
  const ends = localInputToIso(v.endsAt);
  if (!starts) errors.startsAt = 'Start date and time are required';
  else if (new Date(starts) <= now) errors.startsAt = 'Start must be in the future';
  if (!ends) errors.endsAt = 'End date and time are required';
  else if (starts && new Date(ends) <= new Date(starts)) errors.endsAt = 'End must be after the start';

  if (v.address.trim().length > 300) errors.address = 'Address must be at most 300 characters';

  const capacity = Number(v.capacity);
  if (!v.capacity.trim() || !Number.isInteger(capacity) || capacity < 1 || capacity > 100_000) {
    errors.capacity = 'Capacity must be a whole number from 1 to 100000';
  } else if (capacity < seatsBooked) {
    errors.capacity = `Capacity cannot be lower than seats already booked (${seatsBooked})`;
  }

  const price = Number(v.price);
  if (!v.price.trim() || !Number.isInteger(price) || price < 0 || price > 100_000) {
    errors.price = 'Price must be a whole number of rupees from 0 to 100000';
  }

  if (!v.location) errors.location = 'Click the map to set the location';
  return errors;
}

function serverDetails(err: unknown): string[] {
  if (!(err instanceof AxiosError)) return [];
  const data = err.response?.data as { details?: { path: string; message: string }[] } | undefined;
  return data?.details?.map((d) => `${d.path}: ${d.message}`) ?? [];
}

function Field({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children}
      {error && (
        <p className="field-error" id={`${id}-error`}>
          {error}
        </p>
      )}
    </div>
  );
}

/** The search card for what has been typed so far. */
function Preview({ values, event, photos }: { values: Values; event?: EventItem; photos: PhotoChanges }) {
  const added = useObjectUrl(photos.add[0]);
  const kept = event?.photoIds?.find((id) => !photos.remove.includes(id));
  const cover = kept ? photoUrl(event!.id, kept) : added;
  const capacity = Math.max(0, Math.floor(Number(values.capacity) || 0));
  const card: EventItem = {
    id: 'preview',
    title: values.title.trim() || 'Your event title',
    description: '',
    category: values.category || 'other',
    startsAt: localInputToIso(values.startsAt),
    endsAt: '',
    lat: 0,
    lng: 0,
    address: '',
    capacity,
    seatsBooked: event?.seatsBooked ?? 0,
    seatsLeft: Math.max(0, capacity - (event?.seatsBooked ?? 0)),
    price: Math.max(0, Number(values.price) || 0),
    organizer: '',
  };
  return (
    <section aria-label="Preview">
      <p className="field-label">How attendees will see it</p>
      <ul className="event-grid form-preview">
        <EventCard event={card} preview={{ cover }} />
      </ul>
    </section>
  );
}

interface Props {
  /** Present when editing. */
  event?: EventItem;
  submitLabel: string;
  busy: boolean;
  error: unknown;
  readOnly?: boolean;
  onSubmit: (input: EventInput, photos: PhotoChanges) => void;
}

export function EventForm({ event, submitLabel, busy, error, readOnly = false, onSubmit }: Props) {
  const [values, setValues] = useState(() => initialValues(event));
  const [errors, setErrors] = useState<FormErrors>({});
  const [photos, setPhotos] = useState<PhotoChanges>({ add: [], remove: [] });

  const set = <K extends keyof Values>(key: K, value: Values[K]) => setValues((v) => ({ ...v, [key]: value }));

  const a11y = (key: keyof Values) => ({
    id: `event-${key}`,
    'aria-invalid': errors[key] ? true : undefined,
    'aria-describedby': errors[key] ? `event-${key}-error` : undefined,
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    const found = validateEvent(values, event?.seatsBooked);
    setErrors(found);
    if (Object.keys(found).length > 0 || !values.location) return;
    onSubmit(
      {
        title: values.title.trim(),
        description: values.description.trim(),
        category: values.category,
        startsAt: localInputToIso(values.startsAt),
        endsAt: localInputToIso(values.endsAt),
        address: values.address.trim(),
        capacity: Number(values.capacity),
        price: Number(values.price),
        lat: values.location.lat,
        lng: values.location.lng,
      },
      photos,
    );
  }

  const details = serverDetails(error);

  return (
    // noValidate: our own messages replace the browser's pop-ups.
    <form className="card event-form" onSubmit={submit} noValidate>
      <fieldset disabled={readOnly}>
        <div className="form-column">
          <Field id="event-title" label="Title" error={errors.title}>
            <input {...a11y('title')} value={values.title} onChange={(e) => set('title', e.target.value)} />
          </Field>
          <Field id="event-description" label="Description" error={errors.description}>
            <textarea
              {...a11y('description')}
              rows={4}
              value={values.description}
              onChange={(e) => set('description', e.target.value)}
            />
          </Field>
          <Field id="event-category" label="Category" error={errors.category}>
            <select {...a11y('category')} value={values.category} onChange={(e) => set('category', e.target.value)}>
              <option value="">Choose…</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </Field>
          <div className="field-row">
            <Field id="event-startsAt" label="Starts" error={errors.startsAt}>
              <input
                {...a11y('startsAt')}
                type="datetime-local"
                value={values.startsAt}
                onChange={(e) => set('startsAt', e.target.value)}
              />
            </Field>
            <Field id="event-endsAt" label="Ends" error={errors.endsAt}>
              <input
                {...a11y('endsAt')}
                type="datetime-local"
                value={values.endsAt}
                onChange={(e) => set('endsAt', e.target.value)}
              />
            </Field>
          </div>
          <Field id="event-address" label="Exact address" error={errors.address}>
            <textarea
              {...a11y('address')}
              rows={3}
              placeholder="Building or venue, street, area, nearby landmark"
              value={values.address}
              onChange={(e) => set('address', e.target.value)}
            />
          </Field>
          <p className="muted">People use this to reach you. Also drop the map pin at the entrance.</p>
          <Field id="event-capacity" label="Capacity" error={errors.capacity}>
            <input
              {...a11y('capacity')}
              type="number"
              min={1}
              step={1}
              value={values.capacity}
              onChange={(e) => set('capacity', e.target.value)}
            />
          </Field>
          <Field id="event-price" label="Ticket price (₹)" error={errors.price}>
            <input
              {...a11y('price')}
              type="number"
              min={0}
              step={1}
              value={values.price}
              onChange={(e) => set('price', e.target.value)}
            />
          </Field>
          <p className="muted">Enter 0 for a free event.</p>
        </div>

        <div className="form-column">
          <div className="field">
            <span className="field-label">Location</span>
            <LocationPicker value={values.location} onChange={(p) => set('location', p)} disabled={readOnly} />
            <p className="muted">
              {values.location
                ? `Lat ${values.location.lat}, lng ${values.location.lng}`
                : 'Click the map to drop the pin.'}
            </p>
            {errors.location && <p className="field-error">{errors.location}</p>}
          </div>

          <PhotoPicker eventId={event?.id} photoIds={event?.photoIds ?? []} value={photos} onChange={setPhotos} />
          {!readOnly && <Preview values={values} event={event} photos={photos} />}
        </div>
      </fieldset>

      {Object.keys(errors).length > 0 && (
        <p className="alert alert-error" role="alert">
          Please fix the highlighted fields.
        </p>
      )}
      {!!error && (
        <div className="alert alert-error" role="alert">
          {errorMessage(error)}
          {details.length > 0 && (
            <ul>
              {details.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          )}
        </div>
      )}
      {!readOnly && (
        <button type="submit" className={`btn btn-primary${busy ? ' is-loading' : ''}`} disabled={busy}>
          {submitLabel}
        </button>
      )}
    </form>
  );
}
