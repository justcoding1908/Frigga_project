import { z } from 'zod';
import { CATEGORIES } from '../models/Event';

// Query strings: reject empty values instead of letting `lat=` coerce to 0.
const queryNumber = z.union([z.number(), z.string().trim().min(1, 'Required').pipe(z.coerce.number())]);
const lat = queryNumber.pipe(z.number().min(-90).max(90));
const lng = queryNumber.pipe(z.number().min(-180).max(180));

const eventFields = {
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().max(2000).default(''),
  category: z.enum(CATEGORIES),
  startsAt: z.coerce.date(),
  endsAt: z.coerce.date(),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  address: z.string().trim().max(200).default(''),
  capacity: z.number().int().min(1).max(100_000),
  price: z.number().int().min(0).max(100_000),
};

export const createEventBody = z
  .object({ ...eventFields, price: eventFields.price.default(0) })
  .strict()
  .refine((e) => e.endsAt > e.startsAt, { message: 'endsAt must be after startsAt', path: ['endsAt'] })
  .refine((e) => e.startsAt > new Date(), { message: 'startsAt must be in the future', path: ['startsAt'] });
export type CreateEventBody = z.infer<typeof createEventBody>;

export const updateEventBody = z
  .object({
    title: eventFields.title,
    description: z.string().trim().max(2000),
    category: eventFields.category,
    startsAt: eventFields.startsAt,
    endsAt: eventFields.endsAt,
    lat: eventFields.lat,
    lng: eventFields.lng,
    address: z.string().trim().max(200),
    capacity: eventFields.capacity,
    price: eventFields.price,
  })
  .partial()
  .strict()
  .refine((e) => Object.keys(e).length > 0, { message: 'No fields to update' })
  .refine((e) => (e.lat === undefined) === (e.lng === undefined), {
    message: 'lat and lng must be updated together',
    path: ['lat'],
  });
export type UpdateEventBody = z.infer<typeof updateEventBody>;

export const listEventsQuery = z
  .object({
    lat,
    lng,
    radiusKm: z.coerce.number().min(0.1).max(100).default(10),
    category: z.enum(CATEGORIES).optional(),
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .refine((q) => !q.from || !q.to || q.to >= q.from, { message: 'to must be on or after from', path: ['to'] });
export type ListEventsQuery = z.infer<typeof listEventsQuery>;
