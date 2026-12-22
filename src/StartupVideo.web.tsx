import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Asset} from 'expo-asset';

const source = Asset.fromModule(require('../assets/brand/startup.mp4')).uri;

/** Web playback must start after the media element mounts, not in player setup. */
export default function StartupVideo({onDone}: {onDone: () => void}) {
  const video = useRef<HTMLVideoElement>(null);
  const [blocked, setBlocked] = useState(false);
  const [playing, setPlaying] = useState(false);
  const play = useCallback(() => {
    const element = video.current;
    if (!element) return;
    element.muted = true;
    element.defaultMuted = true;
    void element.play().catch(() => setBlocked(true));
  }, []);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onDone();
      return;
    }
    play();
    // A stalled download must never prevent access to the application.
    const timeout = window.setTimeout(onDone, 20000);
    return () => window.clearTimeout(timeout);
  }, [onDone, play]);

  const button: React.CSSProperties = {border: '1px solid #354338', borderRadius: 30,
    padding: '14px 22px', background: '#14171F', color: '#F5F7FA', cursor: 'pointer', font: '600 14px sans-serif'};
  return <div role="dialog" aria-label="PQFIT introduction" aria-modal="true"
    style={{position: 'fixed', inset: 0, zIndex: 1000, background: '#050807', display: 'grid', placeItems: 'center'}}>
    {!playing && <div style={{position: 'absolute', color: '#C4FF36', font: '600 24px sans-serif'}}>PQFIT</div>}
    <video ref={video} src={source} autoPlay muted playsInline preload="auto"
      aria-label="PQFIT launch film" onCanPlay={play}
      onPlaying={() => {setPlaying(true); setBlocked(false);}}
      onEnded={onDone} onError={onDone}
      style={{position: 'relative', width: '100%', height: '100%', maxHeight: '100dvh', objectFit: 'contain'}} />
    <div style={{position: 'absolute', bottom: 'max(24px, env(safe-area-inset-bottom))', right: 24, left: 24,
      display: 'flex', justifyContent: 'flex-end', gap: 12}}>
      {blocked && <button style={button} onClick={play}>Play introduction</button>}
      <button style={button} onClick={onDone}>Skip introduction →</button>
    </div>
  </div>;
}
