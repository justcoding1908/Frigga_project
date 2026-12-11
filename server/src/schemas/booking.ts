import { z } from 'zod';
import { objectId } from './common';

/** Params for /events/:id/bookings routes. */
export const eventBookingParams = z.object({ id: objectId });
export type EventBookingParams = z.infer<typeof eventBookingParams>;
