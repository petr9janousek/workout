import { lazy, Suspense } from 'react';
import FoldCard from '../ui/FoldCard.tsx';
import { usePhotoCount } from '../../data/photos.ts';
import { PHOTOS_HINT } from '../../model/photos.ts';

const Photos = lazy(() => import('./PhotosCardBody.tsx')); // loaded when opened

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
