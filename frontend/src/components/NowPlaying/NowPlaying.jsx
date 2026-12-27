// frontend/src/components/NowPlaying/NowPlaying.jsx
import { useEffect, useState } from 'react';

export default function NowPlaying() {
  const [data, setData] = useState(null);

  const load = () => {
    fetch(`${import.meta.env.VITE_API_BASE}/api/schedule/now-playing?tz=America/Los_Angeles`)
      .then(r => r.json()).then(setData).catch(console.error);
  };

  useEffect(() => {
    load();
    const id = setInterval(load, 20000); // refresh every 20s
    return () => clearInterval(id);
  }, []);

  if (!data) return <span>Loading…</span>;

  return data.onAir ? (
    <div>
      <strong>On Air:</strong> {data.onAir.title}
      {data.onAir.hosts?.length ? ` — ${data.onAir.hosts.join(', ')}` : ''}
      {' '}<span style={{ opacity: 0.7 }}>
        ({data.onAir.startedAt}–{data.onAir.endsAt} {data.onAir.timezone})
      </span>
    </div>
  ) : (
    <div><strong>Off Air:</strong> No scheduled show right now.</div>
  );
}
