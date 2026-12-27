import { useRadio } from '../../context/RadioContext';
import './ListenButton.css';

export default function ListenButton() {
  const { status, wanted, playing, toggle } = useRadio();
  let label = 'Listen live';
  if (wanted) label = playing ? 'Stop' : status.live ? 'Connecting…' : 'Waiting for the show…';
  else if (!status.live) label = 'Off air';
  return (
    <button className="ListenButton" onClick={toggle} disabled={!wanted && !status.live}>
      {label}
    </button>
  );
}
