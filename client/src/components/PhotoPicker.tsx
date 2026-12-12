import { useEffect, useState, type ChangeEvent } from 'react';
import { photoUrl } from '../api/events';
import { checkPhotos, MAX_PHOTOS, PHOTO_TYPES, type PhotoChanges } from '../lib/photos';

/** A preview of a file that hasn't been uploaded yet. */
function FilePreview({ file }: { file: File }) {
  const [src, setSrc] = useState<string>();
  useEffect(() => {
    if (typeof URL.createObjectURL !== 'function') return;
    const url = URL.createObjectURL(file);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return <img src={src} alt={file.name} />;
}

interface Props {
  eventId?: string;
  photoIds: string[];
  value: PhotoChanges;
  onChange: (changes: PhotoChanges) => void;
}

/** Choose, preview and remove photos. Nothing is uploaded or deleted until the form is saved. */
export function PhotoPicker({ eventId, photoIds, value, onChange }: Props) {
  const [errors, setErrors] = useState<string[]>([]);
  const kept = photoIds.filter((id) => !value.remove.includes(id));
  const count = kept.length + value.add.length;

  function pick(e: ChangeEvent<HTMLInputElement>) {
    const { accepted, errors: found } = checkPhotos(Array.from(e.target.files ?? []), count);
    setErrors(found);
    if (accepted.length > 0) onChange({ ...value, add: [...value.add, ...accepted] });
    // So choosing the same file again still fires a change.
    e.target.value = '';
  }

  return (
    <div className="field">
      <label htmlFor="event-photos">Photos</label>
      <p className="muted" id="event-photos-help">
        Up to {MAX_PHOTOS} JPEG, PNG or WebP images, 2 MB each. The first is the cover. Changes apply when you save.
      </p>
      {count > 0 && (
        <ul className="photo-list">
          {kept.map((id, i) => (
            <li key={id}>
              <img src={photoUrl(eventId!, id)} alt={`Photo ${i + 1}`} />
              <button
                type="button"
                className="btn btn-danger btn-sm"
                aria-label={`Remove photo ${i + 1}`}
                onClick={() => {
                  setErrors([]);
                  onChange({ ...value, remove: [...value.remove, id] });
                }}
              >
                Remove
              </button>
            </li>
          ))}
          {value.add.map((file, i) => (
            <li key={`${file.name}-${i}`}>
              <FilePreview file={file} />
              <button
                type="button"
                className="btn btn-danger btn-sm"
                aria-label={`Remove ${file.name}`}
                onClick={() => {
                  setErrors([]);
                  onChange({ ...value, add: value.add.filter((f) => f !== file) });
                }}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
      <input
        id="event-photos"
        type="file"
        accept={PHOTO_TYPES.join(',')}
        multiple
        disabled={count >= MAX_PHOTOS}
        aria-describedby="event-photos-help"
        onChange={pick}
      />
      {errors.length > 0 && (
        <div className="field-error" role="alert">
          {errors.map((message) => (
            <p key={message}>{message}</p>
          ))}
        </div>
      )}
    </div>
  );
}
