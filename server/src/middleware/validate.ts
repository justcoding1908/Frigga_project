import type { RequestHandler } from 'express';
import type { ZodTypeAny, z } from 'zod';

interface Schemas {
  body?: ZodTypeAny;
  query?: ZodTypeAny;
  params?: ZodTypeAny;
}

/**
 * Validates and parses request parts with Zod. Parsed values (with defaults and coercions
 * applied) are stored on `req.valid`; a ZodError goes to the error handler as a 400.
 */
export const validate =
  (schemas: Schemas): RequestHandler =>
  (req, _res, next) => {
    try {
      req.valid = {
        body: schemas.body ? schemas.body.parse(req.body) : req.body,
        query: schemas.query ? schemas.query.parse(req.query) : req.query,
        params: schemas.params ? schemas.params.parse(req.params) : req.params,
      };
      next();
    } catch (err) {
      next(err);
    }
  };

/** Typed accessor for values parsed by `validate`. */
export function valid<T extends ZodTypeAny>(value: unknown, _schema: T): z.infer<T> {
  return value as z.infer<T>;
}
