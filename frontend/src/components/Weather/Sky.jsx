import Rain from './Rain';
import './Sky.css';

export default function Sky({ sky }) {
  return (
    <div className={`Sky ${sky ? `is-${sky}` : ''}`} aria-hidden="true">
      {sky === 'sun' && <><div className="Sky-rays" /><div className="Sky-rays is-second" /><div className="Sky-sun" /></>}
      {(sky === 'cloud' || sky === 'night') && <div className="Sky-haze" />}
      {sky === 'rain' && <Rain />}
    </div>
  );
}
