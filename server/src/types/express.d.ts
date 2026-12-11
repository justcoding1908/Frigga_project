import type { Role } from '../models/User';

declare global {
  namespace Express {
    interface Request {
      /** Set by requireAuth. */
      user?: { id: string; role: Role };
      /** Set by validate(). */
      valid?: { body: unknown; query: unknown; params: unknown };
    }
  }
}

export {};
