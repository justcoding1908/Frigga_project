// Mirrors the server's limits, so mistakes show up before uploading.
export const MAX_PHOTOS = 3;
export const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export interface PhotoChanges {
  add: File[];
  remove: string[];
}

/** Splits picked files into those that can be uploaded and a message for each that can't. */
export function checkPhotos(files: File[], alreadyHave: number): { accepted: File[]; errors: string[] } {
  const accepted: File[] = [];
  const errors: string[] = [];
  for (const file of files) {
    if (!PHOTO_TYPES.includes(file.type)) errors.push(`${file.name}: only JPEG, PNG or WebP images`);
    else if (file.size > MAX_PHOTO_BYTES) errors.push(`${file.name}: must be 2 MB or smaller`);
    else if (alreadyHave + accepted.length >= MAX_PHOTOS) errors.push(`${file.name}: at most ${MAX_PHOTOS} photos`);
    else accepted.push(file);
  }
  return { accepted, errors };
}
