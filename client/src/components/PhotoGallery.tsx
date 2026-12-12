import { useState } from 'react';
import { photoUrl } from '../api/events';

export function PhotoGallery({ eventId, photoIds, title }: { eventId: string; photoIds: string[]; title: string }) {
  const [selected, setSelected] = useState(0);
  if (photoIds.length === 0) return null;
  // A photo may have been removed since it was selected.
  const index = selected < photoIds.length ? selected : 0;

  return (
    <div className="gallery">
      <img
        className="gallery-main"
        src={photoUrl(eventId, photoIds[index]!)}
        alt={`${title}, photo ${index + 1} of ${photoIds.length}`}
      />
      {photoIds.length > 1 && (
        <div className="gallery-thumbs">
          {photoIds.map((id, i) => (
            <button
              key={id}
              type="button"
              aria-label={`Show photo ${i + 1}`}
              aria-pressed={i === index}
              onClick={() => setSelected(i)}
            >
              <img src={photoUrl(eventId, id)} alt="" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
