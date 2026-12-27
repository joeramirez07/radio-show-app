// frontend/src/utils/api.js
export function apiBase() {
  // Blank = same address as the page. The iPhone app will need the station's
  // permanent address, set as VITE_STATION_URL.
  return import.meta.env.VITE_STATION_URL || '';
}

export async function getJson(path) {
  const url = `${apiBase()}${path}`;
  const res = await fetch(url);
  const ct = res.headers.get('content-type') || '';
  if (!res.ok) throw new Error(`HTTP ${res.status} at ${url}`);
  if (!ct.includes('application/json')) {
    const text = await res.text();
    throw new Error(`Expected JSON, got "${ct}". First 200 chars:\n${text.slice(0,200)}`);
  }
  return res.json();
}
