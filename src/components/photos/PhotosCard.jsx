import FoldCard from '../ui/FoldCard.jsx';
import Icon from '../ui/Icon.jsx';
import PhotoView from './PhotoView.jsx';
import { usePhotos, usePhotoCount } from '../../data/photos.js';
import { weekLabel, PHOTOS_HINT } from '../../model/photos.js';
import { formatDate } from '../../model/format.js';
import { go } from '../../hooks/useRoute.js';

// Progress photos on your Progress page, folded shut each time the app opens
// (nobody glancing at the phone sees them, and they load only when opened):
// the first and the newest side by side (tap for all, PhotosPage), and Take a photo.
export default function PhotosCard() {
  const count = usePhotoCount();
  return (
    <FoldCard id="photos" title="Progress photos" count={count || null} hint={PHOTOS_HINT} private>
      <Photos />
    </FoldCard>
  );
}

function Photos() {
  const photos = usePhotos();
  if (!photos) return null;
  const first = photos[0];
  const shown = photos.length > 1 ? [first, photos.at(-1)] : photos;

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
