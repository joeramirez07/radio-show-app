import { useRadio } from '../../context/RadioContext';
import Diamonds from '../../components/Diamonds/Diamonds';
import Sky from '../../components/Weather/Sky';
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
    <main className={`Dusk ${sky ? `is-${sky}` : ''}`}>
      <Sky sky={sky} />
      <div className="Radio">
        <header>
          <h1 className="Radio-name">Diamond Radio SF</h1>
          <p className="Radio-place">San Francisco, California</p>
        </header>

        <div className="Radio-body">
          <div className="Display" role="status">
            <p className="Display-title">
              <span className={status.live ? 'Lamp is-on' : 'Lamp'} aria-hidden="true" />
              {title}
            </p>
            {status.dj && (
              <p className="Display-dj">DJ {status.dj}{status.live ? ' is spinning' : ''}</p>
            )}
            <p className="Display-detail">{detail}</p>
          </div>

          <button className="Listen" onClick={toggle} disabled={!wanted && !status.live}>
            <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
              {wanted ? <rect x="4" y="4" width="12" height="12" rx="1" /> : <path d="M5 2.5v15L17.5 10z" />}
            </svg>
            {wanted ? 'Stop' : 'Listen'}
          </button>

          <label className="Volume">
            Volume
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
      </div>
      <Diamonds />
      <footer className="Foot">
        {sky && (
          <p>
            {OUTSIDE[sky]} outside. Weather by{' '}
            <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>
          </p>
        )}
      </footer>
    </main>
  );
}
