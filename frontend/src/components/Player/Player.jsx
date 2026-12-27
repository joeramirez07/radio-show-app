// frontend/src/components/Player/Player.jsx
import { useRef, useState } from 'react';

export default function Player() {
  const audioRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [vol, setVol] = useState(0.9);
  const src = import.meta.env.VITE_STREAM_URL;

  const toggle = () => {
    const a = audioRef.current;
    if (!a) return;
    if (playing) { a.pause(); setPlaying(false); }
    else { a.play().then(() => setPlaying(true)).catch(console.error); }
  };

  const onVol = (e) => {
    const v = Number(e.target.value);
    setVol(v);
    if (audioRef.current) audioRef.current.volume = v;
  };

  return (
    <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
      <button onClick={toggle} disabled={!src}>
        {playing ? 'Pause' : 'Play'}
      </button>
      <input type="range" min="0" max="1" step="0.01" value={vol} onChange={onVol} />
      <span style={{ fontSize: 12 }}>{Math.round(vol * 100)}%</span>
      <audio ref={audioRef} src={src} preload="none" />
    </div>
  );
}
