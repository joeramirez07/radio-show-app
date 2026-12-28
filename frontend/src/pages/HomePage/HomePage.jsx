import { useRadio } from '../../context/RadioContext';
import Name from '../../components/Name/Name';
import { useLook } from '../../components/Name/useLook';
import { useWeather } from '../../components/Weather/useWeather';
import '@fontsource-variable/albert-sans';
import './HomePage.css';

const OUTSIDE = { sun: 'Sunny', rain: 'Raining', cloud: 'Cloudy', night: 'Clear' };

function onAirFor(startedAt) {
  const mins = Math.floor((Date.now() - new Date(startedAt)) / 60000);
  if (!(mins >= 1)) return 'Just started';
  if (mins < 60) return `On air for ${mins} min`;
  return `On air for ${Math.floor(mins / 60)} hr ${mins % 60} min`;
}

export default function HomePage() {
  const { status, wanted, playing, toggle, volume, setVolume, releaseVolume } = useRadio();
  const look = useLook();
  const { sky } = useWeather();

  let title = 'Off air';
  let detail = 'Leave this page open. It changes when the show starts.';
  if (status.live) {
    title = status.title || 'Live now';
    detail = onAirFor(status.startedAt);
    if (wanted) detail = playing ? `You’re listening. ${detail}` : 'Connecting…';
  } else if (wanted) {
    title = 'Lost the signal';
    detail = 'It will pick up again when the show is back.';
  }

  return (
    <main className="Page" style={look.style}>
      <div className="Station">
        <h1><Name lines={look.lines} onTap={look.change} /></h1>

        <div className="Show" role="status">
          <p>{title}</p>
          {status.dj && status.live && <p>dj {status.dj}</p>}
          <p className="Show-detail">{detail}</p>
        </div>

        <button className="Listen" onClick={toggle} disabled={!wanted && !status.live}>
          {wanted ? 'Stop' : 'Listen'}
        </button>

        <label className="Volume">
          <span>Volume</span>
          <input
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={volume}
            style={{ '--level': `${volume * 100}%` }}
            onChange={(e) => setVolume(Number(e.target.value))}
            onPointerUp={releaseVolume}
            onTouchEnd={releaseVolume}
            onKeyUp={releaseVolume}
          />
        </label>
      </div>

      <footer className="Outside">
        <p>San Francisco, California</p>
        {sky && (
          <p>
            {OUTSIDE[sky]} outside, says{' '}
            <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>
          </p>
        )}
      </footer>
    </main>
  );
}
