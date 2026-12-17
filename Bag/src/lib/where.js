// Where you are, only when you allow it (2.6, for "near you" places).
// Never asks by itself: ask=true only when you tap "Near you".
// 2.7: every lookup gives up after a while instead of spinning forever
// indoors, and shops nearby can come from OpenStreetMap.
let Location = null;
try { Location = require('expo-location'); } catch (e) { Location = null; }

const within = (p, ms) => Promise.race([p, new Promise((res) => setTimeout(() => res(null), ms))]);

// true when Bag may already use location (it never asks here).
export async function locationAllowed() {
  if (!Location) return false;
  try { const perm = await Location.getForegroundPermissionsAsync(); return !!perm.granted; } catch (e) { return false; }
}

// { lat, lng } or null. Gives up after `timeout` ms.
export async function hereNow({ ask = false, timeout = 10000 } = {}) {
  if (!Location) return null;
  try {
    let perm = await Location.getForegroundPermissionsAsync();
    if (!perm.granted && ask && perm.canAskAgain !== false) perm = await Location.requestForegroundPermissionsAsync();
    if (!perm.granted) return null;
    const last = await within(Location.getLastKnownPositionAsync({ maxAge: 5 * 60 * 1000 }), 2000);
    const pos = last || await within(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }), timeout);
    return pos && pos.coords ? { lat: pos.coords.latitude, lng: pos.coords.longitude } : null;
  } catch (e) {
    return null;
  }
}

// Why "Near you" found nothing: 'off' (not allowed), 'slow' (no fix in time).
export async function whyNoPlace() {
  if (!Location) return 'off';
  try {
    const perm = await Location.getForegroundPermissionsAsync();
    return perm.granted ? 'slow' : 'off';
  } catch (e) { return 'off'; }
}

// Shops, cafes and the like within `radius` metres, from OpenStreetMap.
// [{ name, lat, lng, kind }] or [] when it's slow (5 s), offline or empty.
export async function osmNear(here, { radius = 300, timeout = 5000 } = {}) {
  if (!here || typeof fetch !== 'function') return [];
  const q = `[out:json][timeout:5];(node(around:${radius},${here.lat},${here.lng})[name][shop];node(around:${radius},${here.lat},${here.lng})[name][amenity~"^(cafe|restaurant|fast_food|pharmacy|fuel|bar|pub|marketplace)$"];);out 30;`;
  const ctl = typeof AbortController === 'function' ? new AbortController() : null;
  const t = setTimeout(() => ctl && ctl.abort(), timeout);
  try {
    const res = await within(fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `data=${encodeURIComponent(q)}`,
      signal: ctl ? ctl.signal : undefined,
    }), timeout);
    if (!res || !res.ok) return [];
    const j = await res.json();
    const seen = new Set();
    return (j.elements || []).filter((e) => e && e.tags && e.tags.name && Number.isFinite(e.lat)).map((e) => ({
      name: e.tags.name, lat: e.lat, lng: e.lon, kind: e.tags.shop || e.tags.amenity || '',
    })).filter((s) => { const k = s.name.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
  } catch (e) {
    return [];
  } finally {
    clearTimeout(t);
  }
}
