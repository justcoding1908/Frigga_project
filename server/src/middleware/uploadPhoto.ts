import type { RequestHandler } from 'express';
import multer from 'multer';
import { MAX_PHOTO_BYTES } from '../models/EventPhoto';
import { badRequest, HttpError } from '../utils/HttpError';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_PHOTO_BYTES, files: 1, fields: 0, parts: 1 },
}).single('photo');

/** Reads one file from the multipart field "photo" into memory. */
export const uploadPhoto: RequestHandler = (req, res, next) => {
  upload(req, res, (err: unknown) => {
    if (!err) return next();
    if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
      return next(new HttpError(413, 'Photo must be 2 MB or smaller'));
    }
    // Everything else here is a malformed or unexpected multipart body.
    next(badRequest('Send a single image in the "photo" field'));
  });
};
