import { useEffect, useState } from 'react';
import { useRadio } from '../../context/RadioContext';
import './GuestControl.css';

// Make, copy and close the private guest DJ link
export default function GuestControl({ password, send }) {
  const { status } = useRadio();
  const [station, setStation] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => { setStation(null); }, [password]);

  const act = async (path, method) => {
    setCopied(false);
    const answer = await send(`/api/guests${path}`, method);
    if (answer) setStation(answer);
  };

  const link = station?.code && `${window.location.origin}/dj#${station.code}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch { /* the link is on screen to copy by hand */ }
  };

  const newLink = () => {
    if (status.guest && !window.confirm(`This takes ${status.dj} off air. Continue?`)) return;
    act('/link', 'POST');
  };

  return (
    <section className="GuestControl">
      <h2>Guest DJ</h2>
      <p>{status.live ? `On air: ${status.dj}` : 'Off air'}</p>

      {!station && (
        <button type="button" disabled={!password} onClick={() => act('', 'GET')}>Show guest controls</button>
      )}

      {station && (
        <>
          {link ? (
            <>
              <p>Send this only to your guest. Anyone who has it can go live.</p>
              <p className="GuestControl-link">{link}</p>
            </>
          ) : <p>No guest can go live right now.</p>}
          <div className="GuestControl-buttons">
            {link && <button type="button" onClick={copy}>{copied ? 'Copied' : 'Copy link'}</button>}
            <button type="button" onClick={newLink}>{link ? 'Make a new link' : 'Make a guest link'}</button>
            {link && (
              <button type="button" onClick={() => act('/link', 'DELETE')}>
                {status.guest ? `Take ${status.dj} off air` : 'Turn off guests'}
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
