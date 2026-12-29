import { lazy, Suspense } from 'react';
import FoldCard from '../ui/FoldCard.jsx';
import { usePhotoCount } from '../../data/photos.js';
import { PHOTOS_HINT } from '../../model/photos.js';

const Photos = lazy(() => import('./PhotosCardBody.jsx')); // loaded when opened

// Progress photos on your Progress page, folded shut each time the app opens
// (nobody glancing at the phone sees them, and they load only when opened).
export default function PhotosCard() {
  const count = usePhotoCount();
  return (
    <FoldCard id="photos" title="Progress photos" count={count || null} hint={PHOTOS_HINT} private>
      <Suspense fallback={null}>
        <Photos />
      </Suspense>
    </FoldCard>
  );
}
