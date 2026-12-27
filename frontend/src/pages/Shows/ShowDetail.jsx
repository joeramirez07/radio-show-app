import { useEffect, useState } from 'react';
import { useParams } from 'react-router';
import { getJson } from '../../utils/api';

export default function ShowDetail() {
  const { slug } = useParams();
  const [show, setShow] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    getJson(`/api/shows/${encodeURIComponent(slug)}`).then(setShow).catch(() => setFailed(true));
  }, [slug]);

  if (failed) return <p style={{ padding: '1rem' }}>Show not found.</p>;
  if (!show) return <p style={{ padding: '1rem' }}>Loading…</p>;

  const dow = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

  return (
    <div style={{ padding: '1rem' }}>
      <h2>{show.title}</h2>
      {show.description && <p>{show.description}</p>}
      {show.schedule && (
        <p>
          Airs {dow[show.schedule.dayOfWeek]} {show.schedule.startTime}–{show.schedule.endTime} {show.schedule.timezone}
        </p>
      )}
    </div>
  );
}
