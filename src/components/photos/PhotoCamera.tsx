import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Icon from '../ui/Icon.tsx';
import { useData } from '../../data/DataProvider.tsx';
import { useWakeLock } from '../../hooks/useWakeLock.ts';
import PhotoView from './PhotoView.tsx';
import { addPhoto } from '../../data/photos.ts';
import type { Photo } from '../../model/types.ts';

// Taking a progress photo, full screen. The front camera at first (prop the
// phone up and see yourself), with a timer so there's time to step back.
// Last time's photo shows faintly over the camera: stand where you were, and
// every photo has the same distance and framing. The first time, lines for
// head and feet instead. Then Retake or Save.
// The camera and timer chosen are remembered (settings photoCamera, photoTimer).
//   last: the newest photo or null; onSaved(); onClose()
const TIMERS = [0, 5, 10];
const MAX_SIDE = 1440; // pixels: sharp on any phone, ~200 kB

export default function PhotoCamera({ last, onSaved, onClose }: { last: Photo | null; onSaved: () => void; onClose: () => void }) {
  const { settings, actions } = useData();
  const facing = settings.photoCamera;
  const timer = settings.photoTimer;
  const video = useRef<HTMLVideoElement>(null);
  const [problem, setProblem] = useState('');
  const [count, setCount] = useState<number | null>(null); // seconds left on the timer
  const [shot, setShot] = useState<{ image: Blob; url: string } | null>(null); // taken, not saved yet
  useWakeLock(true);

  // The camera runs while there's no photo to look at.
  useEffect(() => {
    if (shot) return undefined;
    let stream: MediaStream | null = null;
    let stopped = false;
    navigator.mediaDevices
      ?.getUserMedia({ video: { facingMode: facing, width: { ideal: 1920 } }, audio: false })
      .then(async (media) => {
        stream = media;
        if (stopped) return stream.getTracks().forEach((t) => t.stop());
        video.current!.srcObject = stream;
        await video.current!.play();
      })
      .catch(() => setProblem('The camera can’t be opened. Allow the camera for this app in the phone’s settings, then try again.'));
    return () => {
      stopped = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [facing, shot]);

  // The timer: a short beep each second (you may be a few steps away).
  useEffect(() => {
    if (count === null) return undefined;
    beep(count <= 3 ? 880 : 660);
    const t = setTimeout(() => {
      setCount(count > 1 ? count - 1 : null);
      if (count === 1) take();
    }, 1000);
    return () => clearTimeout(t);
  }, [count]); // eslint-disable-line react-hooks/exhaustive-deps

  async function take() {
    const v = video.current;
    if (!v?.videoWidth) return;
    const scale = Math.min(1, MAX_SIDE / Math.max(v.videoWidth, v.videoHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(v.videoWidth * scale);
    canvas.height = Math.round(v.videoHeight * scale);
    const ctx = canvas.getContext('2d')!;
    if (facing === 'user') {
      ctx.translate(canvas.width, 0); // saved as you saw it (like a mirror)
      ctx.scale(-1, 1);
    }
    ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
    const image = await new Promise<Blob>((resolve) => canvas.toBlob((blob) => resolve(blob!), 'image/jpeg', 0.85));
    beep(1320, 0.15);
    setShot({ image, url: URL.createObjectURL(image) });
  }

  function shutter() {
    if (count !== null) return setCount(null); // tap again to stop the timer
    unlockSound();
    if (timer) setCount(timer);
    else take();
  }

  function retake() {
    URL.revokeObjectURL(shot!.url);
    setShot(null);
  }

  async function save() {
    await addPhoto(shot!.image);
    URL.revokeObjectURL(shot!.url);
    onSaved();
  }

  return createPortal(
    <div className="sheet camera" role="dialog" aria-label="Progress photo">
      <div className="camera-top">
        <button className="icon-btn" onClick={onClose} aria-label="Close">
          <Icon name="close" />
        </button>
        <span className="camera-title">{shot ? 'Keep this one?' : last ? 'Stand where you were last time' : 'Head and feet on the lines'}</span>
        {!shot ? (
          <button className="icon-btn" onClick={() => (setProblem(''), actions.setSetting('photoCamera', facing === 'user' ? 'environment' : 'user'))} aria-label="Switch camera">
            <Icon name="flip" />
          </button>
        ) : (
          <span className="icon-btn" />
        )}
      </div>

      <div className="camera-view">
        {shot ? (
          <img src={shot.url} alt="The photo just taken" />
        ) : (
          <>
            <video ref={video} playsInline muted className={facing === 'user' ? 'mirrored' : ''} />
            {last ? <PhotoView photo={last} className="camera-ghost" /> : <Guide />}
            {count !== null && <span className="camera-count" aria-live="assertive">{count}</span>}
            {problem && <p className="camera-problem">{problem}</p>}
          </>
        )}
      </div>

      <div className="camera-bottom">
        {shot ? (
          <>
            <div className="camera-actions">
              <button className="btn btn-big btn-secondary" onClick={retake}>Retake</button>
              <button className="btn btn-big btn-primary" onClick={save}>Save</button>
            </div>
          </>
        ) : (
          <>
            <div className="camera-timers" role="group" aria-label="Timer">
              {TIMERS.map((s) => (
                <button key={s} className={s === timer ? 'chip active' : 'chip'} onClick={() => actions.setSetting('photoTimer', s)} aria-pressed={s === timer}>
                  {s ? `${s} s` : 'No timer'}
                </button>
              ))}
            </div>
            <button className={count !== null ? 'shutter counting' : 'shutter'} onClick={shutter} disabled={Boolean(problem)} aria-label={count !== null ? 'Stop the timer' : 'Take the photo'} />
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}

// The first photo: where head and feet go, and the middle.
function Guide() {
  return (
    <svg className="camera-guide" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <line x1="20" x2="80" y1="10" y2="10" />
      <line x1="20" x2="80" y1="92" y2="92" />
      <line x1="50" x2="50" y1="4" y2="98" />
    </svg>
  );
}

// A short beep (phones allow sound only after a tap: unlockSound on the tap).
let audio: AudioContext | null = null;
function unlockSound() {
  try {
    audio ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    audio.resume();
  } catch {
    audio = null;
  }
}
function beep(frequency: number, seconds = 0.08) {
  if (!audio) return;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.frequency.value = frequency;
  gain.gain.value = 0.15;
  osc.connect(gain).connect(audio.destination);
  osc.start();
  osc.stop(audio.currentTime + seconds);
}
