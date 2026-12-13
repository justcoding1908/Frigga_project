import type { Request, Response } from 'express';
import { Event } from '../models/Event';
import { EventPhoto, MAX_PHOTOS_PER_EVENT } from '../models/EventPhoto';
import type { IdParams } from '../schemas/common';
import type { PhotoParams } from '../schemas/photo';
import { invalidateSearchCache } from '../services/searchCache';
import { badRequest, conflict, forbidden, notFound } from '../utils/HttpError';
import { detectImageType } from '../utils/imageType';

async function assertOwner(eventId: string, userId: string) {
  const event = await Event.findById(eventId).select('organizer');
  if (!event) throw notFound('Event not found');
  if (String(event.organizer) !== userId) throw forbidden('You can only manage your own events');
}

/** POST /events/:id/photos */
export async function addPhoto(req: Request, res: Response) {
  const { id } = req.valid!.params as IdParams;
  await assertOwner(id, req.user!.id);

  if (!req.file) throw badRequest('Send a single image in the "photo" field');
  const contentType = detectImageType(req.file.buffer);
  if (!contentType) throw badRequest('Photo must be a JPEG, PNG or WebP image');

  // Store the image first, so an event never lists a photo that isn't there yet.
  const photo = await EventPhoto.create({ event: id, contentType, data: req.file.buffer });

  // The limit is part of the update filter: parallel uploads can't push past it.
  const updated = await Event.findOneAndUpdate(
    { _id: id, [`photoIds.${MAX_PHOTOS_PER_EVENT - 1}`]: { $exists: false } },
    { $push: { photoIds: photo._id } },
    { new: true },
  );
  if (!updated) {
    await EventPhoto.deleteOne({ _id: photo._id });
    if (!(await Event.exists({ _id: id }))) throw notFound('Event not found');
    throw conflict(`An event can have at most ${MAX_PHOTOS_PER_EVENT} photos`);
  }
  invalidateSearchCache();
  res.status(201).json({ event: updated });
}

/** DELETE /events/:id/photos/:photoId */
export async function removePhoto(req: Request, res: Response) {
  const { id, photoId } = req.valid!.params as PhotoParams;
  await assertOwner(id, req.user!.id);

  const updated = await Event.findOneAndUpdate(
    { _id: id, photoIds: photoId },
    { $pull: { photoIds: photoId } },
    { new: true },
  );
  if (!updated) throw notFound('Photo not found');
  await EventPhoto.deleteOne({ _id: photoId, event: id });
  invalidateSearchCache();
  res.json({ event: updated });
}

/** GET /events/:id/photos/:photoId — public. */
export async function getPhoto(req: Request, res: Response) {
  const { id, photoId } = req.valid!.params as PhotoParams;
  const photo = await EventPhoto.findOne({ _id: photoId, event: id });
  if (!photo) throw notFound('Photo not found');

  // helmet defaults to same-origin, which would stop the client (another origin) showing it.
  res.set('Cross-Origin-Resource-Policy', 'cross-origin');
  res.set('Cache-Control', 'public, max-age=86400');
  res.type(photo.contentType).send(photo.data);
}
