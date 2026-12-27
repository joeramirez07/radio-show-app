import Rain from './Rain';
import './Sky.css';

const STARS = [[8, 12], [21, 6], [34, 9], [47, 5], [58, 13], [69, 7], [81, 10], [92, 5], [97, 22]];

export default function Sky({ sky }) {
  return (
    <div className="Sky" aria-hidden="true">
      {sky === 'sun' && <><div className="Sky-rays" /><div className="Sky-sun" /></>}
      {sky === 'cloud' && <i className="Sky-cloud" />}
      {sky === 'night' && STARS.map(([x, y]) => <i key={x} className="Sky-star" style={{ left: `${x}%`, top: `${y}%` }} />)}
      {sky === 'rain' && <Rain />}
    </div>
  );
}
