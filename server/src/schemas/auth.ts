import { z } from 'zod';
import { ROLES } from '../models/User';

export const registerBody = z.object({
  name: z.string().trim().min(1, 'Name is required').max(80),
  email: z.string().trim().toLowerCase().email(),
  // bcrypt only uses the first 72 bytes, so longer passwords would be silently truncated.
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .refine((v) => Buffer.byteLength(v, 'utf8') <= 72, 'Password must be at most 72 bytes'),
  role: z.enum(ROLES).default('user'),
});
export type RegisterBody = z.infer<typeof registerBody>;

export const loginBody = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1).max(128),
});
export type LoginBody = z.infer<typeof loginBody>;
