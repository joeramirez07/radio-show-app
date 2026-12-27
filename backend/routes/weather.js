// backend/routes/weather.js
// The weather at the station, from Open-Meteo (free for non-commercial use, no key).
// Fetched here at most once every 10 minutes, however many people are listening.
const router = require('express').Router();

// Moving? Change these three.
const PLACE = 'San Francisco';
const LATITUDE = 37.77;
const LONGITUDE = -122.42;

const URL = `https://api.open-meteo.com/v1/forecast?latitude=${LATITUDE}&longitude=${LONGITUDE}&current=weather_code,is_day`;
const MAX_AGE = 10 * 60 * 1000;
let sky = null;
let checkedAt = 0;
let pending = null;

// WMO weather codes: 0-1 clear, 2-3 cloud, 45-48 fog, 51-67 drizzle and rain,
// 71-77 snow, 80-82 showers, 95-99 thunderstorms
function skyFrom(code, isDay) {
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95) return 'rain';
  if (code <= 1) return isDay ? 'sun' : 'night';
  return 'cloud';
}

async function check() {
  checkedAt = Date.now();
  try {
    const res = await fetch(URL, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const { current } = await res.json();
    if (typeof current?.weather_code !== 'number') throw new Error('unexpected answer');
    sky = skyFrom(current.weather_code, current.is_day === 1);
  } catch (e) {
    console.warn(`[weather] Couldn't check the weather: ${e.message}`);
  }
}

router.get('/', async (_req, res) => {
  if (Date.now() - checkedAt > MAX_AGE) pending = check().finally(() => { pending = null; });
  if (pending) await pending;
  res.set('Cache-Control', 'no-store').json({ place: PLACE, sky });
});

module.exports = router;
module.exports.skyFrom = skyFrom;
