/* eslint-disable react-refresh/only-export-components */
// One audio player and one on-air status, shared by every page.
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { apiBase, getJson } from '../utils/api';
import { KnobPlayer } from '../utils/knobPlayer';

const RadioContext = createContext(null);
export const useRadio = () => useContext(RadioContext);

// iPhones and iPads (which call themselves Macs, but have touch screens) ignore
// audio.volume. Below full volume, they use the KnobPlayer instead.
const needsKnob = /iPhone|iPad|iPod/.test(navigator.userAgent)
  || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

const OFF = { live: false, dj: null, title: null, listeners: 0 };

export function RadioProvider({ children }) {
  const audioRef = useRef(null);
  const [knob] = useState(() => (needsKnob ? new KnobPlayer() : null));
  const usingKnob = useRef(false);  // which player should be making the sound
  const knobBroken = useRef(false);
  const volumeRef = useRef(1);
  const [status, setStatus] = useState(OFF);
  const [wanted, setWanted] = useState(false);   // the listener pressed Play
  const [playing, setPlaying] = useState(false); // sound is actually coming out
  const [failed, setFailed] = useState(false);   // the last connection ended or broke
  const [volume, setVolumeState] = useState(1);

  useEffect(() => {
    const load = () => getJson('/api/stream/status').then(setStatus).catch(() => setStatus(OFF));
    load();
    const id = setInterval(load, 5000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!knob) return;
    import('mpg123-decoder').catch(() => {}); // ready before the slider is touched
    const wake = () => { if (!document.hidden && usingKnob.current) knob.wake(); };
    document.addEventListener('visibilitychange', wake); // phones pause it when locked
    return () => document.removeEventListener('visibilitychange', wake);
  }, [knob]);

  const silenceElement = () => {
    const a = audioRef.current;
    a.pause();
    a.removeAttribute('src');
    a.load();
  };

  const wantsKnob = useCallback(
    () => Boolean(knob) && !knobBroken.current && volumeRef.current < 1,
    [knob],
  );

  // A fresh URL each time, so Play always joins the live moment.
  // When changing players, the old one keeps going until the new one has sound.
  const connect = useCallback(() => {
    setFailed(false);
    usingKnob.current = wantsKnob();
    const url = `${apiBase()}/api/stream/live?t=${Date.now()}`;

    const playElement = () => {
      usingKnob.current = false;
      const a = audioRef.current;
      a.src = url;
      a.play().catch((e) => {
        if (e.name === 'NotAllowedError') setWanted(false);
      });
    };

    if (!usingKnob.current) return playElement();
    knob.play(`${url}&knob=1`, {
      onPlaying: () => { silenceElement(); setPlaying(true); },
      onDrop: () => { setPlaying(false); setFailed(true); },
      onFail: () => { knobBroken.current = true; playElement(); },
    });
  }, [knob, wantsKnob]);

  const toggle = () => {
    if (!wanted) {
      if (wantsKnob()) knob.wake();
      setWanted(true);
      connect();
      return;
    }
    setWanted(false);
    setPlaying(false);
    knob?.stop();
    silenceElement();
  };

  // While the station is live: reconnect soon after a drop, but give a slow
  // connection plenty of time. Restarting too early means it never gets going.
  useEffect(() => {
    if (!wanted || playing || !status.live) return;
    const id = setInterval(connect, failed ? 3000 : 30000);
    return () => clearInterval(id);
  }, [wanted, playing, failed, status.live, connect]);

  // The <audio> element's news only counts while it's the player in use
  const fromElement = (act) => () => { if (!usingKnob.current) act(); };
  const drop = fromElement(() => {
    setPlaying(false);
    setFailed(true);
  });

  const setVolume = (v) => {
    volumeRef.current = v;
    setVolumeState(v);
    audioRef.current.volume = v;
    knob?.setVolume(v);
  };

  // Called when the listener lets go of the slider, because phones only allow new
  // sound from a finished tap. Full volume goes back to the normal player, which
  // keeps going when the phone is locked.
  const releaseVolume = () => {
    if (!knob) return;
    if (wantsKnob()) knob.wake();
    if (wanted && wantsKnob() !== usingKnob.current) connect();
  };

  return (
    <RadioContext.Provider value={{ status, wanted, playing, toggle, volume, setVolume, releaseVolume }}>
      {children}
      <audio
        ref={audioRef}
        preload="none"
        onPlaying={fromElement(() => { knob?.stop(); setPlaying(true); })}
        onWaiting={fromElement(() => setPlaying(false))}
        onEnded={drop}
        onError={drop}
      />
    </RadioContext.Provider>
  );
}
