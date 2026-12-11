import { Router } from 'express';
import * as events from '../controllers/event.controller';
import { requireAuth } from '../middleware/requireAuth';
import { requireRole } from '../middleware/requireRole';
import { validate } from '../middleware/validate';
import { idParams } from '../schemas/common';
import { createEventBody, listEventsQuery, updateEventBody } from '../schemas/event';
import { asyncHandler } from '../utils/asyncHandler';

export const eventRouter = Router();

const organizerOnly = [requireAuth, requireRole('organizer')];

eventRouter.get('/', validate({ query: listEventsQuery }), asyncHandler(events.listEvents));
// Must come before /:id
eventRouter.get('/mine', ...organizerOnly, asyncHandler(events.listMyEvents));
eventRouter.get('/:id', validate({ params: idParams }), asyncHandler(events.getEvent));
eventRouter.post('/', ...organizerOnly, validate({ body: createEventBody }), asyncHandler(events.createEvent));
eventRouter.patch(
  '/:id',
  ...organizerOnly,
  validate({ params: idParams, body: updateEventBody }),
  asyncHandler(events.updateEvent),
);
eventRouter.delete('/:id', ...organizerOnly, validate({ params: idParams }), asyncHandler(events.deleteEvent));
