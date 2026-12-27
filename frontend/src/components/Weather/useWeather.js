import { useEffect, useState } from 'react';
import { getJson } from '../../utils/api';

const SKIES = ['sun', 'rain', 'cloud', 'night'];

// Add ?weather=rain (or sun, cloud, night) to the address to preview a sky
const preview = new URLSearchParams(window.location.search).get('weather');

export function useWeather() {
  const [weather, setWeather] = useState({ sky: null });

  useEffect(() => {
    if (SKIES.includes(preview)) return;
    const load = () => getJson('/api/weather').then(setWeather).catch(() => {});
    load();
    const id = setInterval(load, 10 * 60 * 1000);
    return () => clearInterval(id);
  }, []);

  return SKIES.includes(preview) ? { sky: preview } : weather;
}
