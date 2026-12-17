// Items inside a record, and the place you bought them (2.6).
//
// A record can carry items: [{ name, qty, price }]. Each line's total is
// qty × price, and the record's amount is what you paid. When that's less
// than the items add up to, the difference is the discount.
// A record can also carry shop: { name, lat?, lng? }.
import { round2 } from './money';
import { live } from './ledger';

export const lineTotal = (it) => round2((Number(it.qty) || 0) * (Number(it.price) || 0));
export const itemsTotal = (items) => round2((items || []).reduce((t, it) => t + lineTotal(it), 0));
export const cleanItems = (items) => (items || [])
  .map((it) => ({ name: String(it.name || '').trim(), qty: Number(it.qty) || 1, price: round2(Number(it.price) || 0) }))
  .filter((it) => it.name || it.price > 0);

// What you saved on the items' total, or 0.
export function discountOf(rec) {
  if (!rec || !rec.items || !rec.items.length) return 0;
  const sum = itemsTotal(rec.items);
  return sum > rec.amount ? round2(sum - rec.amount) : 0;
}

const key = (s) => String(s || '').trim().toLowerCase();
const spends = (data) => live(data.records).filter((r) => r.type === 'expense');

// Places you've bought from, most used first:
// [{ name, count, categoryId, lat, lng, last }]
export function recentShops(data) {
  const m = {};
  spends(data).forEach((r) => {
    const n = r.shop && r.shop.name;
    if (!n) return;
    const k = key(n);
    const s = m[k] || (m[k] = { name: n, count: 0, cats: {}, last: '' });
    s.count += 1;
    if (r.categoryId) s.cats[r.categoryId] = (s.cats[r.categoryId] || 0) + 1;
    if (r.date >= s.last) { s.last = r.date; s.name = n; if (Number.isFinite(r.shop.lat)) { s.lat = r.shop.lat; s.lng = r.shop.lng; } }
  });
  return Object.values(m).map((s) => {
    const top = Object.entries(s.cats).sort((a, b) => b[1] - a[1])[0];
    return { name: s.name, count: s.count, categoryId: top ? top[0] : null, lat: s.lat, lng: s.lng, last: s.last };
  }).sort((a, b) => b.count - a.count || (b.last > a.last ? 1 : -1));
}

// Distance in metres between two points.
export function metres(a, b) {
  const R = 6371000;
  const toR = (x) => (x * Math.PI) / 180;
  const dLat = toR(b.lat - a.lat);
  const dLng = toR(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toR(a.lat)) * Math.cos(toR(b.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)));
}

// Your places within reach of where you are, nearest first.
export function nearShops(shops, here, within = 400) {
  if (!here) return [];
  return shops.filter((s) => Number.isFinite(s.lat)).map((s) => ({ ...s, away: metres(here, s) }))
    .filter((s) => s.away <= within).sort((a, b) => a.away - b.away);
}

// The last time you bought an item: { price, date, shop } or null.
// Prefers the same place when one is given.
export function lastPrice(data, itemName, shopName, { before } = {}) {
  const k = key(itemName);
  if (!k) return null;
  let best = null;
  let bestHere = null;
  spends(data).forEach((r) => {
    if (before && r.date >= before) return;
    (r.items || []).forEach((it) => {
      if (key(it.name) !== k) return;
      const hit = { price: Number(it.price) || 0, date: r.date, shop: r.shop ? r.shop.name : '' };
      if (!best || r.date > best.date) best = hit;
      if (shopName && key(hit.shop) === key(shopName) && (!bestHere || r.date > bestHere.date)) bestHere = hit;
    });
  });
  return bestHere || best;
}

// Item names you've typed before, for suggestions: [{ name, price, shop }]
export function itemNames(data, typed, shopName) {
  const k = key(typed);
  const seen = {};
  spends(data).sort((a, b) => (a.date < b.date ? 1 : -1)).forEach((r) => {
    (r.items || []).forEach((it) => {
      const n = key(it.name);
      if (!n || seen[n] || (k && !n.includes(k))) return;
      seen[n] = { name: it.name, price: Number(it.price) || 0, shop: r.shop ? r.shop.name : '' };
    });
  });
  const out = Object.values(seen);
  if (shopName) out.sort((a, b) => (key(b.shop) === key(shopName)) - (key(a.shop) === key(shopName)));
  return out.slice(0, 6);
}

// The items from your last shop at a place, to start a new list from.
export function lastShopItems(data, shopName, { not } = {}) {
  const k = key(shopName);
  if (!k) return null;
  const last = spends(data).filter((r) => r.id !== not && r.shop && key(r.shop.name) === k && (r.items || []).length)
    .sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  return last ? { date: last.date, items: last.items.map((it) => ({ ...it })) } : null;
}

// Each item on a record against what you paid before it:
// [{ name, price, before, beforeDate, diff }]
export function priceChanges(data, rec) {
  return (rec.items || []).map((it) => {
    const b = lastPrice(data, it.name, rec.shop && rec.shop.name, { before: rec.date });
    return { name: it.name, price: Number(it.price) || 0, before: b ? b.price : null, beforeDate: b ? b.date : null, diff: b ? round2((Number(it.price) || 0) - b.price) : null };
  }).filter((x) => x.before !== null);
}

// "Bread 3.50" or "Milk 2L 2 x 4.29" per line, into items.
export function parseList(text) {
  return String(text || '').split(/\n+/).map((line) => {
    const l = line.trim().replace(/^[-•*]\s*/, '');
    if (!l) return null;
    let m = l.match(/^(.*?)\s+(\d+(?:[.,]\d+)?)\s*[x×@]\s*\$?(\d+(?:[.,]\d+)?)$/i);
    if (m) return { name: m[1].trim(), qty: Number(m[2].replace(',', '.')), price: Number(m[3].replace(',', '.')) };
    m = l.match(/^(.*?)\s+\$?(\d+(?:[.,]\d+)?)$/);
    if (m) return { name: m[1].trim(), qty: 1, price: Number(m[2].replace(',', '.')) };
    return { name: l, qty: 1, price: 0 };
  }).filter(Boolean);
}

// Where you shop, over a stretch: [{ name, total, count }], most spent first.
export function shopTotals(data, from, to) {
  const m = {};
  spends(data).forEach((r) => {
    if (!r.shop || !r.shop.name || r.date < from || r.date > to || r.status === 'pending' || r.status === 'skipped') return;
    const k = key(r.shop.name);
    const s = m[k] || (m[k] = { name: r.shop.name, total: 0, count: 0 });
    s.total = round2(s.total + (Number(r.amount) || 0) * (Number(r.rate) || 1));
    s.count += 1;
  });
  return Object.values(m).sort((a, b) => b.total - a.total);
}

// The same item at different places, the cheapest last price at each:
// [{ name, at: [{ shop, price, date }] }] for items seen at 2+ places.
export function crossShop(data, limit = 5) {
  const m = {};
  spends(data).forEach((r) => {
    if (!r.shop || !r.shop.name) return;
    (r.items || []).forEach((it) => {
      const k = key(it.name);
      if (!k || !(Number(it.price) > 0)) return;
      const e = m[k] || (m[k] = { name: it.name, at: {} });
      const sk = key(r.shop.name);
      if (!e.at[sk] || r.date > e.at[sk].date) e.at[sk] = { shop: r.shop.name, price: Number(it.price), date: r.date };
    });
  });
  return Object.values(m).map((e) => ({ name: e.name, at: Object.values(e.at).sort((a, b) => a.price - b.price) }))
    .filter((e) => e.at.length > 1)
    .sort((a, b) => (b.at[b.at.length - 1].price - b.at[0].price) - (a.at[a.at.length - 1].price - a.at[0].price))
    .slice(0, limit);
}

// 2.7: price watch. Items you've typed in more than once whose latest price
// is higher than the first time you paid for them (by 5% and 20c or more),
// with where it was cheapest last.
// [{ name, now, was, wasDate, diff, pct, cheapest: { shop, price } | null }]
export function priceWatch(data, { limit = 4 } = {}) {
  const m = {};
  spends(data).forEach((r) => {
    if (r.status === 'pending' || r.status === 'skipped') return;
    (r.items || []).forEach((it) => {
      const k = key(it.name);
      const p = Number(it.price) || 0;
      if (!k || p <= 0) return;
      (m[k] || (m[k] = { name: it.name, seen: [] })).seen.push({ price: p, date: r.date, shop: r.shop ? r.shop.name : '' });
    });
  });
  const cross = crossShop(data, 200);
  return Object.values(m).filter((e) => e.seen.length > 1).map((e) => {
    e.seen.sort((a, b) => (a.date < b.date ? -1 : 1));
    const first = e.seen[0];
    const last = e.seen[e.seen.length - 1];
    const diff = round2(last.price - first.price);
    const c = cross.find((x) => key(x.name) === key(e.name));
    const cheapest = c && c.at[0] && key(c.at[0].shop) !== key(last.shop) && c.at[0].price < last.price ? { shop: c.at[0].shop, price: c.at[0].price } : null;
    return { name: last.name || e.name, now: last.price, was: first.price, wasDate: first.date, diff, pct: first.price ? Math.round((diff / first.price) * 100) : 0, cheapest };
  }).filter((x) => x.diff >= 0.2 && x.pct >= 5).sort((a, b) => b.pct - a.pct).slice(0, limit);
}
