// frontend/src/pages/Schedule.jsx
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getJson } from '../utils/api';

export default function Schedule() {
  const [week, setWeek] = useState([]);
  const [err, setErr] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const d = await getJson('/api/schedule/weekly');
        setWeek(d.week || []);
        setErr(null);
      } catch (e) {
        console.error(e);
        setErr('unavailable');
      }
    })();
  }, []);

  return (
    <div style={{ padding: '1rem' }}>
      <h2>Weekly Schedule</h2>
      {err && <p style={{color:'crimson'}}>Schedule unavailable</p>}
      <div style={{ display: 'grid', gap: 16, gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
        {week.map(day => (
          <div key={day.dayIndex} style={{ border: '1px solid #ddd', borderRadius: 8, padding: 12 }}>
            <h3 style={{ marginTop: 0 }}>{day.dayName}</h3>
            {!day.shows.length && <p style={{ opacity: 0.7 }}>No shows</p>}
            <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
              {day.shows.map(s => (
                <li key={s._id} style={{ marginBottom: 8 }}>
                  <div><strong>{s.startTime}–{s.endTime}</strong></div>
                  <div>
                    <Link to={`/shows/${s.slug}`}>{s.title}</Link>
                    {s.hosts?.length ? ` — ${s.hosts.join(', ')}` : ''}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
