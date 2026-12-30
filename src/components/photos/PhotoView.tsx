import { urlOf } from '../../data/photos.ts';
import type { CSSProperties } from 'react';
import type { Photo, PhotoAdjust } from '../../model/types.ts';

// One progress photo with its adjustments (photo.adjust, or `adjust` while
// they're being changed): straightened, brighter or darker, warmer or cooler.
// The photo itself never changes; this only changes how it's shown.
// It fills its box (the box decides the size and shape).
export default function PhotoView({
  photo,
  adjust = photo.adjust,
  className = '',
  style,
  alt = '',
}: {
  photo: Photo;
  adjust?: PhotoAdjust | null;
  className?: string;
  style?: CSSProperties;
  alt?: string;
}) {
  const { tilt = 0, light = 1, warmth = 0 } = adjust || {};
  // zoomed in a little when turned, so no corners show
  const zoom = 1 + Math.abs(Math.sin((tilt * Math.PI) / 180)) * 1.4;
  return (
    <div className={`photo-view ${className}`.trim()} style={style}>
      <img
        src={urlOf(photo)}
        alt={alt}
        draggable={false}
        style={{
          filter: light !== 1 ? `brightness(${light})` : undefined,
          transform: tilt ? `rotate(${tilt}deg) scale(${zoom})` : undefined,
        }}
      />
      {warmth !== 0 && <span className={warmth > 0 ? 'photo-warmth warm' : 'photo-warmth cool'} style={{ opacity: Math.abs(warmth) }} />}
    </div>
  );
}
