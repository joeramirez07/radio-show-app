import './Diamonds.css';

const FACETS = [
  '26,0 50,0 34,24 5,24', '55,0 85,0 101,24 39,24', '90,0 114,0 135,24 106,24',
  '4,29 35,29 64,96', '40,29 100,29 70,108', '105,29 136,29 76,96',
];

// Cut diamonds in a row, tips down on the band below: a record needle is a diamond too.
// An odd number, so one always sits in the middle.
export default function Diamonds() {
  return (
    <div className="Diamonds" aria-hidden="true">
      {Array.from({ length: 13 }, (_, i) => (
        <svg key={i} viewBox="0 0 140 108">{FACETS.map((f) => <polygon key={f} points={f} />)}</svg>
      ))}
    </div>
  );
}
