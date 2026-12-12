import { z } from 'zod';
import { objectId } from './common';

export const photoParams = z.object({ id: objectId, photoId: objectId });
export type PhotoParams = z.infer<typeof photoParams>;
