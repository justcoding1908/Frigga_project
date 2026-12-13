import { z } from 'zod';

export const checkInBody = z.object({ code: z.string().trim().min(1, 'Enter a ticket code').max(100) }).strict();
export type CheckInBody = z.infer<typeof checkInBody>;
