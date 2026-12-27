import { apiBase } from '../utils/api';

export default function AudioTest() {
  const src = `${apiBase()}/api/stream/live`;
  return (
    <div style={{padding:16}}>
      <h2>Audio Test</h2>
      <p>Source: {src}</p>
      <audio controls src={src} preload="none" type="audio/mpeg" />
    </div>
  );
}
