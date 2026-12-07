// 2.6 look: Day & night mode and the colour that changes each day or each open.

// Rough sunrise and sunset in New Zealand (Wellington), local time, by month.
// Close enough to switch the look; no location needed.
const SUN = [
  [6.0, 20.9], [6.7, 20.4], [7.25, 19.7], [6.85, 17.9], [7.4, 17.15], [7.75, 16.95],
  [7.75, 17.1], [7.25, 17.6], [6.5, 18.1], [6.65, 19.6], [6.0, 20.2], [5.75, 20.75],
];

// true between sunrise and sunset.
export function isDaytime(d = new Date()) {
  const [rise, set] = SUN[d.getMonth()];
  const h = d.getHours() + d.getMinutes() / 60;
  return h >= rise && h < set;
}

// The look's mode: 'light' or 'dark', from the setting and the phone.
export function lookMode(themeMode, phoneScheme, d = new Date()) {
  if (themeMode === 'light' || themeMode === 'dark') return themeMode;
  if (themeMode === 'daynight') return isDaytime(d) ? 'light' : 'dark';
  return phoneScheme === 'dark' ? 'dark' : 'light';
}

// Picks the colour set for now. how: 'keep' | 'day' | 'open'.
// list: the ticked sets. current: the set in use. day: the day it was picked.
export function pickColour(how, list, current, day, today, rand = Math.random) {
  const pool = (list || []).filter(Boolean);
  if (how === 'keep' || pool.length === 0) return { id: current, day };
  if (how === 'day' && day === today && pool.includes(current)) return { id: current, day };
  const others = pool.filter((id) => id !== current);
  const from = others.length ? others : pool;
  return { id: from[Math.floor(rand() * from.length) % from.length], day: today };
}
