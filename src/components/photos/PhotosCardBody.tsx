import PhotoView from './PhotoView.tsx';
import Icon from '../ui/Icon.tsx';
import { usePhotos } from '../../data/photos.ts';
import { weekLabel } from '../../model/photos.ts';
import { formatDate } from '../../model/format.ts';
import { go } from '../../hooks/useRoute.ts';

// Inside the opened Progress photos card (PhotosCard): the first and the
// newest side by side (tap for all, PhotosPage), and Take a photo.
export default function Photos() {
  const photos = usePhotos();
  if (!photos) return null;
  const first = photos[0];
  const shown = photos.length > 1 ? [first, photos.at(-1)!] : photos;

  return (
    <>
      {shown.length ? (
        <button className="photo-thumbs" onClick={() => go('progress', 'photos')} aria-label={`All ${photos.length} progress photos`}>
          {shown.map((p) => (
            <figure key={p.id}>
              <PhotoView photo={p} />
              <figcaption>
                <strong>{weekLabel(p, first)}</strong> <span className="muted">{formatDate(p.takenAt)}</span>
              </figcaption>
            </figure>
          ))}
        </button>
      ) : (
        <p className="muted small">A photo every few weeks shows changes the scale and the mirror miss. Only on this phone.</p>
      )}
      <div className="photos-card-actions">
        <button className="btn btn-secondary" onClick={() => go('progress', 'photos', 'camera')}>
          <Icon name="camera" size={18} /> {photos.length ? 'Take a photo' : 'Take the first photo'}
        </button>
        {photos.length > 0 && (
          <button className="btn-text small-link" onClick={() => go('progress', 'photos')}>
            All {photos.length}
          </button>
        )}
      </div>
    </>
  );
}
