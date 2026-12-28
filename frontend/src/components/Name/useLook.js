import { useEffect, useState } from 'react';

// Background, text, then the color of each handwritten line
const LOOKS = {
  pink: ['#d898b5', '#1b1b1f', '#ffffff', '#1a439d', '#1b1b1f'],
  cobalt: ['#1a439d', '#f5eee0', '#ffffff', '#d898b5', '#b9c8e0'],
  vanilla: ['#f5eee0', '#1b1b1f', '#d898b5', '#1a439d', '#1b1b1f'],
  black: ['#1b1b1f', '#f5eee0', '#ffffff', '#d898b5', '#b9c8e0'],
  blue: ['#b9c8e0', '#1b1b1f', '#ffffff', '#1a439d', '#1b1b1f'],
  'pink-one': ['#d898b5', '#1b1b1f', '#ffffff'],
  'cobalt-one': ['#1a439d', '#f5eee0', '#d898b5'],
};
const names = Object.keys(LOOKS);

// Some private windows refuse storage. Then a color may repeat, which is fine.
const last = () => { try { return localStorage.getItem('look'); } catch { return null; } };
const remember = (look) => { try { localStorage.setItem('look', look); } catch { /* fine */ } };

// Any look whose background differs from the one before
const pick = (before) => {
  const choices = names.filter((n) => LOOKS[n][0] !== LOOKS[before]?.[0]);
  return choices[Math.floor(Math.random() * choices.length)];
};

const first = () => {
  const asked = new URLSearchParams(window.location.search).get('look');
  return LOOKS[asked] ? asked : pick(last());
};

// A new color each time the page opens, and again whenever the name is tapped.
// Preview one with ?look=pink, cobalt, vanilla, black, blue, pink-one or cobalt-one.
export function useLook() {
  const [look, setLook] = useState(first);
  const [paper, ink, ...lines] = LOOKS[look];

  useEffect(() => {
    remember(look);
    document.documentElement.style.background = paper;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', paper);
  }, [look, paper]);

  return { style: { '--paper': paper, '--ink': ink }, lines, change: () => setLook(pick) };
}
