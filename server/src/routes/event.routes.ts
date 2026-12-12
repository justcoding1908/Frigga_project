import { Router } from 'express';
import * as events from '../controllers/event.controller';
import * as photos from '../controllers/photo.controller';
import { requireAuth } from '../middleware/requireAuth';
import { requireRole } from '../middleware/requireRole';
import { uploadPhoto } from '../middleware/uploadPhoto';
import { validate } from '../middleware/validate';
import { idParams } from '../schemas/common';
import { createEventBody, listEventsQuery, updateEventBody } from '../schemas/event';
import { photoParams } from '../schemas/photo';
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

eventRouter.get('/:id/photos/:photoId', validate({ params: photoParams }), asyncHandler(photos.getPhoto));
eventRouter.post(
  '/:id/photos',
  ...organizerOnly,
  validate({ params: idParams }),
  uploadPhoto,
  asyncHandler(photos.addPhoto),
);
eventRouter.delete(
  '/:id/photos/:photoId',
  ...organizerOnly,
  validate({ params: photoParams }),
  asyncHandler(photos.removePhoto),
);
