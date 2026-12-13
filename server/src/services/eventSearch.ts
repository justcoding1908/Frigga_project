import type { FilterQuery } from 'mongoose';
import type { EventAttrs } from '../models/Event';
import type { ListEventsQuery } from '../schemas/event';

/** The database filter behind GET /events. Shared with `npm run explain`. */
export function searchFilter(q: Pick<ListEventsQuery, 'lat' | 'lng' | 'radiusKm' | 'category' | 'from' | 'to'>) {
  const startsAt: { $gte: Date; $lte?: Date } = { $gte: q.from ?? new Date() };
  if (q.to) startsAt.$lte = q.to;

  const filter: FilterQuery<EventAttrs> = {
    location: {
      $near: {
        $geometry: { type: 'Point', coordinates: [q.lng, q.lat] },
        $maxDistance: q.radiusKm * 1000,
      },
    },
    startsAt,
  };
  if (q.category) filter.category = q.category;
  return filter;
}
