import { useEffect, useRef, useState } from 'react';
import Diamonds from '../../components/Diamonds/Diamonds';
import Sky from '../../components/Weather/Sky';
import { useWeather } from '../../components/Weather/useWeather';
import { useRadio } from '../../context/RadioContext';
import { GuestBroadcast } from '../../utils/guestBroadcast';
import '@fontsource-variable/albert-sans';
import '../HomePage/HomePage.css';
import './GuestDJ.css';

const code = decodeURIComponent(window.location.hash.slice(1));
const supported = Boolean(navigator.mediaDevices?.getUserMedia && window.AudioWorkletNode);

const PROBLEMS = {
  NotAllowedError: 'Your browser blocked the sound. Click the icon next to the web address, allow the microphone, then try again.',
  NotFoundError: 'No sound input found. Plug in your mixer or interface, then try again.',
  NotReadableError: 'Another app is using that input. Close it, or pick a different input.',
};

const clock = (s) => {
  const [h, m, sec] = [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60];
  return `${h ? `${h}:${String(m).padStart(2, '0')}` : m}:${String(sec).padStart(2, '0')}`;
};

// 0 to 1 along a scale from -48 dB to 0 dB
const height = (peak) => Math.max(0, Math.min(1, 1 + (20 * Math.log10(peak || 1e-6)) / 48));

function advice(peaks) {
  const [l, r] = peaks;
  const loud = Math.max(l, r);
  if (loud < 0.004) return 'No sound yet. Play something.';
  if (loud > 0.97) return 'Too loud. Turn down your mixer or interface.';
  if (Math.min(l, r) < loud * 0.03) return 'Only one side has sound. Check your cables, or tick the box below.';
  if (loud < 0.12) return 'A bit quiet. Turn up your mixer or interface.';
  return 'Sounding good.';
}

export default function GuestDJ() {
  const { sky } = useWeather();
  const { status } = useRadio();
  const [cast] = useState(() => new GuestBroadcast());
  const [inputs, setInputs] = useState([]);
  const [input, setInput] = useState('');
  const [levels, setLevels] = useState({ now: [0, 0], recent: [0, 0] });
  const [mono, setMono] = useState(false);
  const [dj, setDj] = useState('');
  const [title, setTitle] = useState('');
  const [state, setState] = useState('off'); // off, connecting, live
  const [since, setSince] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [listeners, setListeners] = useState(0);
  const [slow, setSlow] = useState(false);
  const [message, setMessage] = useState('');
  const opened = Boolean(input);
  const live = state === 'live';
  const awake = useRef(null);

  // Meters: what's coming in now, and the loudest of the last 3 seconds for the advice
  useEffect(() => {
    if (!opened) return;
    const history = [];
    const id = setInterval(() => {
      const now = cast.takePeak();
      history.push(now);
      if (history.length > 30) history.shift();
      setLevels({ now, recent: [0, 1].map((c) => Math.max(...history.map((p) => p[c]))) });
    }, 100);
    return () => clearInterval(id);
  }, [opened, cast]);

  useEffect(() => {
    if (!live) return;
    const id = setInterval(() => {
      setSeconds(Math.floor((Date.now() - since) / 1000));
      setSlow(cast.behind() > 5);
    }, 500);
    const warn = (e) => e.preventDefault(); // "Leave page?"
    window.addEventListener('beforeunload', warn);
    navigator.wakeLock?.request('screen').then((lock) => { awake.current = lock; }).catch(() => {});
    return () => {
      clearInterval(id);
      window.removeEventListener('beforeunload', warn);
      awake.current?.release();
      awake.current = null;
    };
  }, [live, since, cast]);

  const open = async (deviceId) => {
    setMessage('');
    try {
      cast.onLost = () => setMessage('Your sound input was unplugged. Plug it back in, then pick it again.');
      const actual = await cast.open(deviceId);
      setInputs(await GuestBroadcast.inputs());
      setInput(actual || deviceId || 'default');
    } catch (e) {
      console.error(e);
      setMessage(PROBLEMS[e.name] || `Couldn't open that input. ${e.message}`);
    }
  };

  const goLive = async (e) => {
    e.preventDefault();
    setMessage('');
    setState('connecting');
    try {
      await cast.goLive({
        code,
        dj,
        title,
        onListeners: setListeners,
        onEnded: (reason) => {
          setState('off');
          setMessage(reason || 'The connection dropped, so you went off air. Press Go live to carry on.');
        },
      });
      setSeconds(0);
      setListeners(0);
      setSince(Date.now());
      setState('live');
    } catch (err) {
      setState('off');
      setMessage(err.message);
    }
  };

  const stop = () => {
    cast.stop();
    setState('off');
    setMessage('You’re off air. Thanks for playing!');
  };

  const busy = status.live && !live;

  let body;
  if (!code) {
    body = <p className="Guest-note">This page needs a private guest link. Ask Joe to send you one.</p>;
  } else if (!supported) {
    body = <p className="Guest-note">This browser can’t send sound. Open your guest link in Chrome on a computer.</p>;
  } else if (!opened) {
    body = (
      <>
        <p className="Guest-note">
          Plug your mixer or interface into this computer and connect it here. Your browser will ask to
          use the microphone. Choose Allow, that’s how your music gets in.
        </p>
        <button className="Listen" type="button" onClick={() => open()}>Connect my sound</button>
      </>
    );
  } else {
    body = (
      <form className="Guest-form" onSubmit={goLive}>
        <label>
          Your sound comes from
          <select value={input} onChange={(e) => open(e.target.value)}>
            {inputs.map((d, i) => <option key={d.deviceId} value={d.deviceId}>{d.label || `Input ${i + 1}`}</option>)}
          </select>
        </label>

        <div>
          <div className="Meter" aria-hidden="true">
            {levels.now.map((p, c) => <i key={c} style={{ '--cover': `${(1 - height(p)) * 100}%` }} />)}
          </div>
          <p className="Guest-advice">{advice(levels.recent)}</p>
          <label className="Guest-check">
            <input
              type="checkbox"
              checked={mono}
              onChange={(e) => { setMono(e.target.checked); cast.mono = e.target.checked; }}
            />
            Send the same sound to both ears
          </label>
        </div>

        <label>
          DJ name
          <input value={dj} onChange={(e) => setDj(e.target.value)} maxLength={60} required disabled={state !== 'off'} autoComplete="nickname" />
        </label>
        <label>
          Show title (optional)
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={() => cast.setTitle(title)}
            maxLength={60}
          />
        </label>

        {live && (
          <div className="Guest-live" role="status">
            <p className="Display-title"><span className="Lamp is-on" aria-hidden="true" />You’re live</p>
            <p>{clock(seconds)} on air, {listeners} {listeners === 1 ? 'listener' : 'listeners'}</p>
          </div>
        )}
        {slow && live && <p className="Guest-message">Your internet is falling behind. Close other downloads or video calls.</p>}
        {busy && <p className="Guest-message">{status.dj} is on air. You can go live once the station is free.</p>}

        {live
          ? <button className="Listen" type="button" onClick={stop}>Stop</button>
          : <button className="Listen" disabled={busy || state === 'connecting'}>{state === 'connecting' ? 'Connecting…' : 'Go live'}</button>}
      </form>
    );
  }

  return (
    <main className={`Dusk ${sky ? `is-${sky}` : ''}`}>
      <Sky sky={sky} />
      <div className="Radio is-guest">
        <header>
          <h1 className="Radio-name">Guest DJ</h1>
          <p className="Radio-place">Diamond Radio SF, San Francisco</p>
        </header>
        {body}
        {message && <p className="Guest-message" role="alert">{message}</p>}
      </div>
      <Diamonds />
      <footer className="Foot">
        {sky && (
          <p>
            Weather by <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>
          </p>
        )}
      </footer>
    </main>
  );
}
