import type { Request, Response } from 'express';
import type { FilterQuery } from 'mongoose';
import { searchFilter } from '../services/eventSearch';
import { cachedSearch, invalidateSearchCache, normalizeSearch } from '../services/searchCache';
import { publishSeats } from '../services/liveSeats';
import { closeBookingsForDeletedEvent } from '../services/payment.service';
import { Event, type EventAttrs } from '../models/Event';
import { EventPhoto } from '../models/EventPhoto';
import { Message } from '../models/Message';
import type { IdParams } from '../schemas/common';
import type { CreateEventBody, ListEventsQuery, UpdateEventBody } from '../schemas/event';
import { haversineKm } from '../utils/geo';
import { badRequest, conflict, forbidden, notFound } from '../utils/HttpError';

const ORGANIZER_FIELDS = 'name';

/** GET /events — upcoming events within radiusKm of (lat, lng), nearest first. */
export async function listEvents(req: Request, res: Response) {
  const q = normalizeSearch(req.valid!.query as ListEventsQuery);
  const { body, hit } = await cachedSearch(q, () => runSearch(q));
  res.set('X-Cache', hit ? 'HIT' : 'MISS');
  res.json(body);
}

async function runSearch(q: ListEventsQuery) {
  const origin: [number, number] = [q.lng, q.lat];

  // $near can't be combined with countDocuments, so fetch one extra row to know if there's a next page.
  const docs = await Event.find(searchFilter(q))
    .skip((q.page - 1) * q.limit)
    .limit(q.limit + 1)
    .populate('organizer', ORGANIZER_FIELDS);

  const hasMore = docs.length > q.limit;
  const events = docs.slice(0, q.limit).map((doc) => ({
    ...doc.toJSON(),
    distanceKm: Math.round(haversineKm(origin, doc.location.coordinates as [number, number]) * 100) / 100,
  }));

  return { events, page: q.page, limit: q.limit, hasMore };
}

/** GET /events/mine — the organizer's own events, past and upcoming. */
export async function listMyEvents(req: Request, res: Response) {
  const events = await Event.find({ organizer: req.user!.id }).sort({ startsAt: 1 });
  res.json({ events });
}

export async function getEvent(req: Request, res: Response) {
  const { id } = req.valid!.params as IdParams;
  const event = await Event.findById(id).populate('organizer', ORGANIZER_FIELDS);
  if (!event) throw notFound('Event not found');
  res.json({ event });
}

export async function createEvent(req: Request, res: Response) {
  const { lat, lng, ...fields } = req.valid!.body as CreateEventBody;
  const event = await Event.create({
    ...fields,
    location: { type: 'Point', coordinates: [lng, lat] },
    organizer: req.user!.id,
  });
  invalidateSearchCache();
  res.status(201).json({ event });
}

async function findOwnedEvent(id: string, userId: string) {
  const event = await Event.findById(id);
  if (!event) throw notFound('Event not found');
  if (String(event.organizer) !== userId) throw forbidden('You can only manage your own events');
  return event;
}

export async function updateEvent(req: Request, res: Response) {
  const { id } = req.valid!.params as IdParams;
  const { lat, lng, ...fields } = req.valid!.body as UpdateEventBody;
  const event = await findOwnedEvent(id, req.user!.id);
  if (event.startsAt <= new Date()) throw badRequest('Events that have started cannot be edited');

  const startsAt = fields.startsAt ?? event.startsAt;
  const endsAt = fields.endsAt ?? event.endsAt;
  if (endsAt <= startsAt) throw badRequest('endsAt must be after startsAt');
  if (fields.startsAt && fields.startsAt <= new Date()) throw badRequest('startsAt must be in the future');

  const $set: Record<string, unknown> = { ...fields };
  if (lat !== undefined && lng !== undefined) $set.location = { type: 'Point', coordinates: [lng, lat] };

  // The capacity check is part of the update filter, so a booking that lands between the
  // read above and this write can't leave seatsBooked above capacity.
  const guard: FilterQuery<EventAttrs> = { _id: event._id };
  if (fields.capacity !== undefined) guard.seatsBooked = { $lte: fields.capacity };

  const updated = await Event.findOneAndUpdate(guard, { $set }, { new: true, runValidators: true });
  if (!updated) {
    const current = await Event.findById(id).select('seatsBooked');
    if (!current) throw notFound('Event not found');
    throw conflict(`Capacity cannot be lower than seats already booked (${current.seatsBooked})`);
  }
  invalidateSearchCache();
  if (fields.capacity !== undefined) publishSeats(updated);
  res.json({ event: updated });
}

export async function deleteEvent(req: Request, res: Response) {
  const { id } = req.valid!.params as IdParams;
  const event = await findOwnedEvent(id, req.user!.id);
  // Deleting refunds every ticket, so it closes at the same time as editing and cancelling.
  if (event.startsAt <= new Date()) throw badRequest('Events that have started cannot be deleted');
  await Event.deleteOne({ _id: event._id });
  invalidateSearchCache();
  // Money first: a failure in the tidy-up below must not strand paid bookings.
  await closeBookingsForDeletedEvent(event._id);
  await EventPhoto.deleteMany({ event: event._id });
  await Message.deleteMany({ event: event._id });
  res.status(204).end();
}
