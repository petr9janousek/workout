import { useEffect, useRef, useState } from 'react';
import BackButton from '../../components/ui/BackButton.tsx';
import CardTitle from '../../components/ui/CardTitle.tsx';
import Segmented from '../../components/ui/Segmented.tsx';
import Icon from '../../components/ui/Icon.tsx';
import PhotoCamera from '../../components/photos/PhotoCamera.tsx';
import PhotoView from '../../components/photos/PhotoView.tsx';
import { ask } from '../../components/ui/Dialog.tsx';
import { useData } from '../../data/DataProvider.tsx';
import { usePhotos, deletePhoto, updatePhoto } from '../../data/photos.ts';
import { weekLabel, weightNear, cleanAdjust, ADJUST, PHOTOS_HINT } from '../../model/photos.ts';
import { formatDate, formatNumber } from '../../model/format.ts';
import { go, back, switchTab } from '../../hooks/useRoute.ts';
import type { PointerEvent } from 'react';
import type { Photo, PhotoAdjust } from '../../model/types.ts';

// Progress photos (Progress → Photos): one big, the newest at first, and all
// of them small underneath, oldest on the left (scrolled to the newest); tap
// one to show it (or swipe the big one).
// Compare: tap a second one; both side by side, older on the left, with a
// line to drag across. Adjust: straighten, brightness, warmth (how it's
// shown; the photo stays as taken). The camera opens on top (#/progress/photos/camera).
export default function PhotosPage({ camera }: { camera: boolean }) {
  const { settings } = useData();
  const photos = usePhotos();
  const [mainId, setMainId] = useState<string | null>(null); // null: the newest
  const [otherId, setOtherId] = useState<string | null>(null); // compare with; null: the first
  const [mode, setMode] = useState<'one' | 'compare'>('one');
  const [split, setSplit] = useState(50); // compare: where the line is, % from the left
  const [draft, setDraft] = useState<PhotoAdjust | null>(null); // adjustments being changed (Adjust open)
  const swipe = useRef<number | null>(null);
  const strip = useRef<HTMLDivElement>(null);
  const count = photos?.length;
  useEffect(() => {
    strip.current?.scrollTo({ left: strip.current.scrollWidth }); // the newest in view
  }, [count]);

  if (!photos) return null;
  const n = photos.length;
  const first = photos[0];
  const main = photos.find((p) => p.id === mainId) || photos[n - 1];
  const index = photos.indexOf(main);
  const other = photos.find((p) => p.id === otherId && p !== main) || (main === first ? photos[n - 1] : first);
  const comparing = mode === 'compare' && n > 1 && !draft;
  const [left, right] = photos.indexOf(other) < index ? [other, main] : [main, other];
  const weight = main && weightNear(main, settings.bodyWeights);

  const cameraSheet = camera && (
    <PhotoCamera
      last={photos[n - 1] || null}
      onSaved={() => {
        setMainId(null);
        switchTab('progress', 'photos');
      }}
      onClose={() => back('progress', 'photos')}
    />
  );

  // Compare: the line follows the finger. One photo: a sideways swipe goes
  // to the one before or after.
  const down = (e: PointerEvent<HTMLElement>) => {
    swipe.current = e.clientX;
    if (comparing) move(e);
  };
  const move = (e: PointerEvent<HTMLElement>) => {
    if (!comparing || swipe.current === null) return;
    const box = e.currentTarget.getBoundingClientRect();
    setSplit(Math.max(0, Math.min(100, ((e.clientX - box.left) / box.width) * 100)));
  };
  const up = (e: PointerEvent<HTMLElement>) => {
    const dx = e.clientX - (swipe.current ?? e.clientX);
    swipe.current = null;
    if (comparing || draft || Math.abs(dx) < 40) return;
    setMainId(photos[Math.max(0, Math.min(n - 1, index + (dx < 0 ? 1 : -1)))].id);
  };

  const pick = (p: Photo) => (comparing ? p !== main && setOtherId(p.id) : setMainId(p.id));

  async function remove() {
    if (!(await ask(`Delete the photo from ${formatDate(main.takenAt)}? It can't be undone.`, { ok: 'Delete', danger: true }))) return;
    await deletePhoto(main.id);
    setMainId(null);
  }

  async function saveAdjust() {
    await updatePhoto(main.id, { adjust: cleanAdjust(draft) ?? undefined });
    setDraft(null);
  }

  return (
    <div>
      <BackButton label="Progress" fallback={['progress']} />
      <section className="card photos">
        <CardTitle title="Progress photos" hint={PHOTOS_HINT} />
        {n === 0 ? (
          <p className="muted">No photos yet. The first one is the one you'll compare everything with.</p>
        ) : (
          <>
            <div className="photo-stage" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => (swipe.current = null)}>
              {comparing ? (
                <>
                  <PhotoView photo={left} alt={`Photo from ${formatDate(left.takenAt)}`} />
                  <PhotoView photo={right} alt={`Photo from ${formatDate(right.takenAt)}`} style={{ clipPath: `inset(0 0 0 ${split}%)` }} />
                  <span className="photo-split" style={{ left: `${split}%` }} aria-hidden="true" />
                  <span className="photo-tag left">{weekLabel(left, first)}</span>
                  <span className="photo-tag right">{weekLabel(right, first)}</span>
                </>
              ) : (
                <PhotoView photo={main} adjust={draft || main.adjust} alt={`Photo from ${formatDate(main.takenAt)}`} />
              )}
            </div>

            <div className="photo-info">
              <span>
                <strong>{weekLabel(main, first)}</strong> · {formatDate(main.takenAt)}
                {weight != null && <span className="muted"> · {formatNumber(weight)} kg</span>}
              </span>
              {!draft && (
                <span className="photo-info-actions">
                  <button className="icon-btn subtle" onClick={() => setDraft({ ...main.adjust })} aria-label="Adjust this photo">
                    <Icon name="adjust" size={19} />
                  </button>
                  <button className="icon-btn subtle" onClick={remove} aria-label="Delete this photo">
                    <Icon name="trash" size={18} />
                  </button>
                </span>
              )}
            </div>

            {draft ? (
              <Adjust draft={draft} onChange={setDraft} onDone={saveAdjust} onCancel={() => setDraft(null)} />
            ) : (
              <>
                {n > 1 && (
                  <Segmented
                    label="Show"
                    value={mode}
                    onChange={setMode}
                    options={[
                      { value: 'one', label: 'One photo' },
                      { value: 'compare', label: 'Compare two' },
                    ]}
                  />
                )}
                {comparing && <p className="muted small photo-pick-tip">Tap the photo to compare with.</p>}
                <div className="photo-strip" role="list" ref={strip}>
                  {photos.map((p) => (
                    <button
                      key={p.id}
                      role="listitem"
                      className={p === main ? 'photo-thumb main' : comparing && p === other ? 'photo-thumb other' : 'photo-thumb'}
                      onClick={() => pick(p)}
                      aria-pressed={p === main || (comparing && p === other)}
                      aria-label={`${weekLabel(p, first)}, ${formatDate(p.takenAt)}`}
                    >
                      <PhotoView photo={p} />
                      <span>{weekLabel(p, first)}</span>
                    </button>
                  ))}
                </div>
              </>
            )}
          </>
        )}
        {!draft && (
          <button className="btn btn-primary btn-wide" onClick={() => go('progress', 'photos', 'camera')}>
            <Icon name="camera" size={20} /> {n ? 'Take a photo' : 'Take the first photo'}
          </button>
        )}
      </section>
      {cameraSheet}
    </div>
  );
}

// Straighten, brightness and warmth, so photos taken in different light
// look alike. Only how the photo is shown; Reset goes back to as taken.
const SLIDERS: { key: keyof PhotoAdjust; label: string; show: (value: number) => string }[] = [
  { key: 'tilt', label: 'Straighten', show: (v) => `${v > 0 ? '+' : ''}${formatNumber(v)}°` },
  { key: 'light', label: 'Brightness', show: (v) => `${v > 1 ? '+' : ''}${Math.round((v - 1) * 100)} %` },
  { key: 'warmth', label: 'Warmth', show: (v) => (v === 0 ? '0' : v > 0 ? `warmer ${Math.round(v * 100)}` : `cooler ${Math.round(-v * 100)}`) },
];

function Adjust({ draft, onChange, onDone, onCancel }: { draft: PhotoAdjust; onChange: (draft: PhotoAdjust) => void; onDone: () => void; onCancel: () => void }) {
  return (
    <div className="photo-adjust">
      {SLIDERS.map(({ key, label, show }) => {
        const { min, max, step, plain } = ADJUST[key];
        const value = draft[key] ?? plain;
        return (
          <label key={key} className="photo-adjust-row">
            <span className="photo-adjust-label">
              {label} <span className="muted">{show(value)}</span>
            </span>
            <input
              type="range"
              className={key === 'warmth' ? 'warmth' : ''}
              min={min}
              max={max}
              step={step}
              value={value}
              onChange={(e) => onChange({ ...draft, [key]: Number(e.target.value) })}
            />
          </label>
        );
      })}
      <div className="photo-adjust-actions">
        <button className="btn-text small-link muted" onClick={() => onChange({})}>Reset</button>
        <span>
          <button className="btn btn-secondary" onClick={onCancel}>Cancel</button>
          <button className="btn btn-primary" onClick={onDone}>Done</button>
        </span>
      </div>
    </div>
  );
}
