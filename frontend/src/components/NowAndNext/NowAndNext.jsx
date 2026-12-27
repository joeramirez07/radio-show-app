// frontend/src/components/NowAndNext/NowAndNext.jsx
import { useEffect, useState } from 'react';
import { getJson } from '../../utils/api';

function fmt(t) { return t || '--:--'; }
function minsUntil(hhmm) {
  if (!hhmm) return null;
  const [H, M] = hhmm.split(':').map(Number);
  const now = new Date();
  const target = new Date();
  target.setHours(H, M, 0, 0);
  const diff = Math.round((target - now) / 60000);
  return diff >= 0 ? diff : null;
}

export default function NowAndNext() {
  const [nowData, setNow] = useState(null);
  const [nextData, setNext] = useState(null);
  const [err, setErr] = useState(null);

  const load = async () => {
    try {
      const [np, nx] = await Promise.all([
        getJson(`/api/schedule/now-playing?tz=America/Los_Angeles`),
        getJson(`/api/schedule/up-next?tz=America/Los_Angeles`)
      ]);
      setNow(np); setNext(nx); setErr(null);
    } catch (e) { console.error('NowAndNext error:', e); setErr('unavailable'); }
  };

  useEffect(() => {
    load();
    const id = setInterval(load, 20000);
    return () => clearInterval(id);
  }, []);

  const onAir = nowData?.onAir;
  const upNext = nextData?.upNext;
  const mins = minsUntil(upNext?.startTime);

  return (
    <div style={{
      display:'flex', gap:16, alignItems:'center',
      border:'1px solid #ddd', borderRadius:10, padding:'10px 14px'
    }}>
      <div>
        <div style={{fontSize:12, opacity:.7}}>On Air</div>
        <div style={{fontWeight:600}}>
          {err ? 'Now Playing: unavailable'
               : onAir ? `${onAir.title}${onAir.hosts?.length ? ' — ' + onAir.hosts.join(', ') : ''}`
                       : 'Off Air'}
        </div>
        <div style={{fontSize:12, opacity:.7}}>
          {onAir ? `${fmt(onAir.startedAt)}–${fmt(onAir.endsAt)} ${onAir.timezone}`
                 : 'No scheduled show right now'}
        </div>
      </div>

      <div style={{opacity:.3}}>|</div>

      <div>
        <div style={{fontSize:12, opacity:.7}}>Up Next</div>
        <div style={{fontWeight:600}}>
          {upNext ? `${upNext.title}${upNext.hosts?.length ? ' — ' + upNext.hosts.join(', ') : ''}` : '—'}
        </div>
        <div style={{fontSize:12, opacity:.7}}>
          {upNext ? `${fmt(upNext.startTime)}–${fmt(upNext.endTime)} ${upNext.timezone}` : '—'}
          {mins != null ? ` · starts in ${mins} min` : ''}
        </div>
      </div>
    </div>
  );
}
