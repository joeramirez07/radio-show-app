import { NavLink } from 'react-router-dom';
import { useRadio } from '../../context/RadioContext';
import './NavBar.css';

export default function NavBar() {
  const { status, wanted, toggle, volume, setVolume } = useRadio();

  return (
    <nav className="NavBar">
      <div className="nav-links">
        <NavLink to="/">Home</NavLink>
        <NavLink to="/shows">Shows</NavLink>
        <NavLink to="/schedule">Schedule</NavLink>
        <NavLink to="/live">Live</NavLink>
      </div>

      <div className="player">
        <div className="now-playing">
          {status.live ? <><strong>On air:</strong> {status.title || 'Diamond Radio SF'}</> : 'Off air'}
        </div>
        <button onClick={toggle} disabled={!wanted && !status.live}>
          {wanted ? 'Stop' : 'Play'}
        </button>
        <input
          type="range"
          aria-label="Volume"
          min="0"
          max="1"
          step="0.01"
          value={volume}
          onChange={(e) => setVolume(Number(e.target.value))}
        />
      </div>
    </nav>
  );
}
