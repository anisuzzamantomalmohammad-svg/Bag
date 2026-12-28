// What the home screen widget shows, worked out from the saved data. Kept
// free of React and Android code so it can be tested and reused.
import { accountBalance, allFlows, balanceLine, comingUp, live, displayName, dueToAsk, incomeExpense, itemEffect, itemRecord, liveRecords, totalBalance, upcomingUntil } from '../lib/ledger';
import { addDays, addMonths, daysBetween, fmtDate, fmtShort, lastDayOfMonth, monthLabel, MONTHS, parseYmd, periodOf, today as todayYmd } from '../lib/dates';
import { fmt, round2 } from '../lib/money';
import { accountEmoji } from '../lib/look';
import { DOW, homeGroups, jars, marginOf, perDay, savedLine, toSpend } from '../lib/plan';
import { DRAW, lookById } from '../ui/looks';
import { splitOf, splitWeek } from '../lib/split';
import { nextPayday } from '../lib/plan';

const weekStartOf = (d) => (d.weekStart === 0 ? 0 : d.weekStart || 1);
const PERIOD_WORD = { week: 'week', month: 'month' };

// Running totals for the chart: one point per day (week, month) or per month (all time).
function series(flows, from, to, buckets) {
  const inc = new Array(buckets.length).fill(0);
  const out = new Array(buckets.length).fill(0);
  flows.forEach((f) => {
    if (!f.count || (from && f.date < from) || f.date > to) return;
    const i = buckets.findIndex((b) => f.date <= b);
    if (i < 0) return;
    if (f.count === 'income') inc[i] += f.home;
    if (f.count === 'expense') out[i] -= f.home;
  });
  let a = 0;
  let b = 0;
  return { i: inc.map((v) => round2((a += v))), o: out.map((v) => round2((b += v))) };
}

function firstDate(data, now) {
  let min = now;
  liveRecords(data).forEach((r) => { if (r.date < min) min = r.date; });
  return min;
}

export function widgetModel(data, { now = todayYmd(), view = 'month', homePerUnit = () => 1 } = {}) {
  const decimals = Number((data.numbers || {}).decimals ?? 2);
  const negative = (data.numbers || {}).negative || 'minus';
  const n = (v, o = {}) => fmt(v, { decimals, negative, ...o });
  const flows = allFlows(data);
  const balance = round2(totalBalance(data, { flows, homePerUnit }));
  // 2.7: Hide amounts hides them on the widget too.
  const locked = !!data.hideAmounts || !!(data.lock && data.lock.on && !data.lock.widgetNumbers);

  let from;
  let to = now;
  let buckets = [];
  let axis;
  let since;
  if (view === 'week' || view === 'month') {
    const p = periodOf(now, view, { weekStart: weekStartOf(data), monthStart: data.monthStartDay || 1 });
    from = p.from;
    const days = Math.max(1, daysBetween(from, now) + 1);
    for (let k = 0; k < days; k++) buckets.push(addDays(from, k));
    axis = [fmtShort(from), 'Today'];
  } else {
    const first = firstDate(data, now);
    from = null;
    since = first;
    let m = `${first.slice(0, 7)}-01`;
    while (m <= now) {
      buckets.push(lastDayOfMonth(m.slice(0, 7)));
      m = addMonths(m, 1);
    }
    buckets = buckets.slice(-12);
    if (buckets.length) buckets[buckets.length - 1] = now;
    axis = [monthLabel(since.slice(0, 7)), 'Now'];
  }
  const ie = incomeExpense(data, from || '0000-01-01', to, flows);
  const s = series(flows, view === 'total' ? null : from, to, buckets);
  const net = round2(ie.income - ie.expense);

  let verdict;
  if (view === 'total') {
    const mon = MONTHS[parseYmd(since).getMonth()];
    verdict = net >= 0 ? `Kept ${n(net, { decimals: 0 })} since ${mon}. Slow and steady.` : `Down ${n(-net, { decimals: 0 })} since ${mon}.`;
  } else if (!ie.income && !ie.expense) {
    verdict = `Quiet ${PERIOD_WORD[view]} so far.`;
  } else if (net >= 0) {
    verdict = `You're up ${n(net, { decimals: 0 })} this ${PERIOD_WORD[view]}. Nice.`;
  } else {
    verdict = `Down ${n(-net, { decimals: 0 })} this ${PERIOD_WORD[view]}. Easy does it.`;
  }

  // This week or month with Upcoming in it: say where it ends up instead.
  if (view === 'week' || view === 'month') {
    const end = periodOf(now, view, { weekStart: weekStartOf(data), monthStart: data.monthStartDay || 1 }).to;
    const up = upcomingUntil(data, end, now);
    if (up.count) {
      const when = view === 'week' ? fmtDate(end, { weekday: true, long: true, year: false }).split(' ')[0] : fmtShort(end);
      verdict = `By ${when}: ${n(round2(balance + up.total))}`;
    }
  }

  // First what's waiting for a yes (with a Paid button), then what's next.
  const cats = data.categories || {};
  const asks = dueToAsk(data, now).filter((r) => (data.askLater || {})[r.id] !== now).map((r) => ({ key: r.id, date: r.date, record: r, kind: 'upcoming', ask: true }));
  const later = comingUp(data, { days: 14, now }).filter((it) => !(it.kind === 'upcoming' && it.date <= now));
  const coming = [...asks, ...later].slice(0, 2).map((it) => {
    const r = itemRecord(it);
    const c = cats[r.categoryId];
    const a = Number(r.amount) || 0;
    const eff = itemEffect(it);
    const d = parseYmd(it.date);
    const day = it.date === now ? 'Today' : it.date === addDays(now, 1) ? 'Tomorrow' : it.date <= addDays(now, 6) ? `${d.toLocaleDateString('en-NZ', { weekday: 'short' })} ${d.getDate()}` : d.toLocaleDateString('en-NZ', { weekday: 'short', day: 'numeric', month: 'short' });
    const income = r.type === 'income';
    return {
      key: it.key,
      name: it.kind === 'owedToMe' && r.who ? `${r.who} owes you` : it.kind === 'due' && r.who ? `You owe ${r.who}` : displayName(r, data) || 'Repeat',
      emoji: r.type === 'transfer' ? '🔀' : c && !c.deleted ? c.emoji : it.kind === 'owedToMe' || it.kind === 'due' ? '🤝' : '🏷️',
      sub: it.ask ? (income ? 'Did it arrive?' : 'Did you pay it?') : it.date < now ? `Overdue · ${fmtShort(it.date)}` : day,
      amount: `${eff > 0 ? '+' : eff < 0 ? '−' : ''}${n(a)}`,
      kind: eff > 0 ? 'in' : eff < 0 ? 'out' : 'neutral',
      link: it.record ? `bag://record/${it.record.id}` : `bag://repeat/${it.repeat.id}`,
      ask: !!it.ask,
      payLink: it.ask ? `bag://pay/${it.record.id}` : null,
      payWord: income ? 'Got it' : 'Paid',
    };
  });

  // The little line: the last 30 days, then dotted to the end of the month.
  const monthEnd = periodOf(now, 'month', { weekStart: weekStartOf(data), monthStart: data.monthStartDay || 1 }).to;
  let line = null;
  try { line = balanceLine(data, { flows, from: addDays(now, -30), now, until: monthEnd }); } catch (e) { line = null; }
  const byEnd = upcomingUntil(data, monthEnd, now);
  const accounts = live(data.accounts || {}).sort((x, y) => (x.order || 0) - (y.order || 0)).slice(0, 3).map((a) => {
    const b = accountBalance(data, a, { flows, homePerUnit });
    return { id: a.id, text: `${accountEmoji(a)} ${n(b.native)}`, negative: b.native < 0 };
  });

  // 2.2: Bank, Cash and 🫙 pills, what's free to spend, the gold jar line.
  const groups = homeGroups(data, { flows, homePerUnit }).filter((g) => !g.single).map((g) => ({ id: g.id, emoji: g.emoji, text: `${g.emoji} ${n(g.home, { decimals: 0 })}`, negative: g.home < 0, link: g.id === 'savings' ? 'bag://savings' : `bag://home?focus=group:${g.id}` }));
  const spend = toSpend(data, { flows, homePerUnit });
  let pd = null;
  try { pd = perDay(data, { flows, homePerUnit, now }); } catch (e) { pd = null; }
  const jarList = jars(data);
  const jarTotal = round2(jarList.reduce((t, a) => t + accountBalance(data, a, { flows, homePerUnit }).home, 0));
  let gold = null;
  if (jarList.length && jarTotal > 0) { try { gold = savedLine(data, { from: addDays(now, -30), now, flows }); } catch (e) { gold = null; } }
  const w = data.widget || {};
  const under = w.under || 'by';
  let underText = null;
  let underValue = null;
  if (under === 'by' && byEnd.count) { underText = `By ${fmtShort(monthEnd)}`; underValue = round2(balance + byEnd.total); }
  else if (under === 'spend' || (under === 'by' && !byEnd.count)) { underText = 'To spend'; underValue = spend; }
  else if (under === 'perday' && pd && pd.next) { underText = `a day · payday ${DOW[parseYmd(pd.next.date).getDay()]}`; underValue = pd.each; }
  // 2.6: below 0, the line under the number says when pay comes.
  if (balance < 0) {
    let np = null;
    try { np = nextPayday(data, now); } catch (e) { np = null; }
    if (np) { underText = np.days <= 0 ? 'Payday today' : `Payday in ${np.days} ${np.days === 1 ? 'day' : 'days'}`; underValue = null; }
  }
  // 2.6: what's left for wants this week, from your split.
  let wantsLeft = null;
  try {
    const wk = splitWeek(data, now);
    const sp = splitOf(data, wk.from, wk.to, { flows });
    if (sp.pay > 0) wantsLeft = round2(sp.target.wants - sp.wants);
  } catch (e) { wantsLeft = null; }
  const jarIds = new Set(jarList.map((a) => a.id));
  const jarGoal = round2(live(data.goals || {}).filter((g) => jarIds.has(g.accountId)).reduce((t, g) => t + (Number(g.target) || 0), 0));
  let savedMonth = 0;
  const mFrom = periodOf(now, 'month', { weekStart: weekStartOf(data), monthStart: data.monthStartDay || 1 }).from;
  flows.forEach((f) => { if (jarIds.has(f.accountId) && f.date >= mFrom && f.date <= now) savedMonth += f.home; });
  const look = lookById(data.lookNow);
  const margin = marginOf(data);

  const sec = data.secondOn && (data.secondShow || {}).widget && data.secondCurrency && data.secondCurrency !== data.homeCurrency ? homePerUnit(data.secondCurrency) : null;

  return {
    locked,
    view,
    date: parseYmd(now).toLocaleDateString('en-NZ', { weekday: 'short', day: 'numeric', month: 'short' }),
    balance,
    balanceText: n(balance),
    second: sec ? `≈ ${fmt(balance / sec, { decimals: 0 })} ${data.secondCurrency}` : null,
    verdict,
    inText: `+${n(ie.income)}`,
    outText: `−${n(ie.expense)}`,
    series: s,
    axis,
    from: from || since,
    to,
    coming,
    line,
    accounts,
    groups,
    spend,
    spendText: n(spend),
    underText,
    underValue,
    paydayLine: balance < 0 && underValue === null && underText ? underText : null,
    wantsLeft,
    wantsText: wantsLeft === null ? null : n(wantsLeft, { decimals: 0 }),
    smallShows: (w.small === 'wants' && wantsLeft !== null) ? 'wants' : 'spend',
    underValueText: underValue === null ? null : under === 'perday' ? `≈ ${n(underValue, { decimals: 0 })}` : n(underValue),
    marginText: margin.on ? `🐢 ${n(margin.amount, { decimals: 0 })} aside` : null,
    harbour: w.harbour !== false,
    harbourLevel: balance > 0 ? 0.22 + 0.45 * Math.max(0, Math.min(1, spend / balance)) : 0.1,
    harbourStorm: spend < 0 || balance < 0,
    gold,
    jarTotal,
    jarText: n(jarTotal),
    jarFill: jarGoal > 0 ? jarTotal / jarGoal : jarTotal > 0 ? 1 : 0,
    jarGoalText: jarGoal > 0 ? `of ${n(jarGoal, { decimals: 0 })}` : null,
    savedMonthText: `${savedMonth >= 0 ? '+' : '−'}${n(Math.abs(round2(savedMonth)), { decimals: 0 })} this month`,
    jars: jarList.map((a) => ({ id: a.id, name: a.name, text: n(accountBalance(data, a, { flows, homePerUnit }).native, { decimals: 0 }) })),
    look: { sym: look.sym, draw: look.draw.map((k) => DRAW[k]).filter(Boolean).slice(0, 4) },
    showComing: w.coming !== false,
    byText: byEnd.count ? `By ${fmtShort(monthEnd)}` : null,
    byValue: byEnd.count ? round2(balance + byEnd.total) : null,
    byValueText: byEnd.count ? n(round2(balance + byEnd.total)) : null,
  };
}

// The balance line as a small SVG: solid for what happened, dotted for what's coming.
export function sparkSvg(line, { ink, fut, neg, dot, width = 140, height = 44 }) {
  if (!line || !(line.pts.length + line.fut.length)) return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}"/>`;
  const all = [...line.pts, ...line.fut];
  const vs = all.map((p) => p.v);
  const lo = Math.min(...vs);
  const hi = Math.max(...vs);
  const sp = hi - lo || 1;
  const t0 = parseYmd(all[0].date).getTime();
  const span = Math.max(1, parseYmd(all[all.length - 1].date).getTime() - t0);
  const xy = (p) => [3 + ((parseYmd(p.date).getTime() - t0) / span) * (width - 6), 4 + ((hi - p.v) / sp) * (height - 8)];
  const d = (arr) => arr.map((p, k) => { const [x, y] = xy(p); return `${k ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`; }).join(' ');
  const last = line.pts.length ? xy(line.pts[line.pts.length - 1]) : xy(line.fut[0]);
  const futColor = line.end < 0 || line.end < line.now ? neg : fut;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">`
    + (line.pts.length > 1 ? `<path d="${d(line.pts)}" fill="none" stroke="${ink}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>` : '')
    + (line.fut.length > 1 ? `<path d="${d(line.fut)}" fill="none" stroke="${futColor}" stroke-width="1.8" stroke-dasharray="2 4" stroke-linecap="round"/>` : '')
    + `<circle cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="3.2" fill="${dot}"/></svg>`;
}

// The chart as an SVG string: two smooth lines, a dot where each ends.
export function chartSvg({ i, o }, { inColor, outColor, dotRing, width = 300, height = 64 }) {
  const all = [...i, ...o];
  const max = Math.max(1, ...all);
  const pad = 6;
  const pts = (arr) => {
    const k = arr.length;
    return arr.map((v, idx) => [k <= 1 ? width / 2 : pad + (idx * (width - pad * 2)) / (k - 1), height - pad - (v / max) * (height - pad * 2)]);
  };
  const path = (p) => {
    if (!p.length) return '';
    if (p.length === 1) return `M${p[0][0] - 1},${p[0][1]} L${p[0][0] + 1},${p[0][1]}`;
    let d = `M${p[0][0].toFixed(1)},${p[0][1].toFixed(1)}`;
    for (let k = 0; k < p.length - 1; k++) {
      const p0 = p[k - 1] || p[k];
      const p1 = p[k];
      const p2 = p[k + 1];
      const p3 = p[k + 2] || p2;
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
      const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      d += ` C${c1.map((x) => x.toFixed(1))} ${c2.map((x) => x.toFixed(1))} ${p2.map((x) => x.toFixed(1))}`;
    }
    return d;
  };
  const pi = pts(i);
  const po = pts(o);
  const end = (p, c) => (p.length ? `<circle cx="${p[p.length - 1][0].toFixed(1)}" cy="${p[p.length - 1][1].toFixed(1)}" r="4.5" fill="${c}" stroke="${dotRing}" stroke-width="2.5"/>` : '');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">`
    + `<path d="${path(po)}" fill="none" stroke="${outColor}" stroke-width="3" stroke-linecap="round"/>`
    + `<path d="${path(pi)}" fill="none" stroke="${inColor}" stroke-width="3" stroke-linecap="round"/>`
    + `${end(po, outColor)}${end(pi, inColor)}</svg>`;
}

// B+ widget line: the balance across the bottom, with the jars as a smooth
// gold curve on their own scale under it. Fills the width it's given.
export function wideLineSvg(line, gold, { ink, fut, neg, goldColor, width = 320, height = 46 }) {
  const empty = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}"/>`;
  if (!line || !(line.pts.length + line.fut.length)) return empty;
  const all = [...line.pts, ...line.fut];
  const vs = all.map((p) => p.v);
  const lo = Math.min(...vs);
  const hi = Math.max(...vs);
  const sp = hi - lo || 1;
  const t0 = parseYmd(all[0].date).getTime();
  const span = Math.max(1, parseYmd(all[all.length - 1].date).getTime() - t0);
  const X = (date) => 2 + ((parseYmd(date).getTime() - t0) / span) * (width - 4);
  const xy = (p) => [X(p.date), 4 + ((hi - p.v) / sp) * (height * 0.62)];
  const d = (arr) => arr.map((p, k) => { const [x, y] = xy(p); return `${k ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`; }).join(' ');
  let out = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">`;
  if (gold && gold.length > 1) {
    const gv = gold.map((p) => p.v);
    const glo = Math.min(0, ...gv);
    const ghi = Math.max(1, ...gv);
    const gy = (v) => height - 2 - ((v - glo) / (ghi - glo || 1)) * (height * 0.4);
    let gd = `M${X(gold[0].date).toFixed(1)} ${gy(gold[0].v).toFixed(1)}`;
    for (let i = 1; i < gold.length; i++) {
      const x0 = X(gold[i - 1].date);
      const x1 = X(gold[i].date);
      const mx = (x0 + x1) / 2;
      gd += ` C${mx.toFixed(1)} ${gy(gold[i - 1].v).toFixed(1)} ${mx.toFixed(1)} ${gy(gold[i].v).toFixed(1)} ${x1.toFixed(1)} ${gy(gold[i].v).toFixed(1)}`;
    }
    const lx = X(gold[gold.length - 1].date);
    out += `<path d="${gd} L${lx.toFixed(1)} ${height} L${X(gold[0].date).toFixed(1)} ${height} Z" fill="${goldColor}" fill-opacity="0.14"/>`;
    out += `<path d="${gd}" fill="none" stroke="${goldColor}" stroke-width="1.8" stroke-linecap="round"/>`;
  }
  const last = line.pts.length ? xy(line.pts[line.pts.length - 1]) : xy(line.fut[0]);
  const futColor = line.end < 0 || line.end < line.now ? neg : fut;
  if (line.pts.length > 1) out += `<path d="${d(line.pts)}" fill="none" stroke="${ink}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`;
  if (line.fut.length > 1) out += `<path d="${d(line.fut)}" fill="none" stroke="${futColor}" stroke-width="1.8" stroke-dasharray="2 4" stroke-linecap="round"/>`;
  return `${out}<circle cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="3.2" fill="${ink}"/></svg>`;
}

// Faint money drawings behind the widget (widgets can't move, so they sit still).
export function drawingsSvg(look, { color, coin, width = 320, height = 150 }) {
  const spots = [[0.06, 0.12, 22, -12], [0.86, 0.08, 26, 14], [0.9, 0.62, 20, -8], [0.03, 0.7, 24, 10], [0.5, 0.86, 16, 0]];
  let out = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">`;
  spots.forEach(([fx, fy, size, rot], i) => {
    const x = fx * width;
    const y = fy * height;
    if (i % 2 === 1 || !look.draw.length) {
      out += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><circle cx="${size / 2}" cy="${size / 2}" r="${size / 2 - 1}" fill="none" stroke="${coin}" stroke-width="1.3"/><text x="${size / 2}" y="${size / 2 + size * 0.17}" font-size="${(size * 0.46).toFixed(1)}" text-anchor="middle" fill="${coin}" font-weight="700">${look.sym.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text></g>`;
    } else {
      const p = look.draw[i % look.draw.length];
      out += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${rot} ${size / 2} ${size / 2}) scale(${(size / 24).toFixed(3)})"><path d="${p}" fill="none" stroke="${color}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></g>`;
    }
  });
  return `${out}</svg>`;
}

// The 2x2 jar widget's ring: how full the jars are against a goal, or just a jar.
export function jarSvg(fill, { gold, track, size = 64 }) {
  const r = size / 2 - 5;
  const c = 2 * Math.PI * r;
  const f = Math.max(0, Math.min(1, fill || 0));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${track}" stroke-width="5"/>`
    + `<circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${gold}" stroke-width="5" stroke-linecap="round" stroke-dasharray="${(c * f).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 ${size / 2} ${size / 2})"/></svg>`;
}

// A small gold jar, drawn (Android widgets can't show the 🫙 emoji).
export function jarIconSvg(color, size = 14) {
  const w = size;
  const h = Math.round(size * 1.15);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 23" width="${w}" height="${h}">`
    + `<rect x="5" y="1" width="10" height="3" rx="1.2" fill="${color}"/>`
    + `<path d="M6 5 h8 v1.6 c2.4 1 3.6 2.8 3.6 5.4 v6.2 c0 2.2 -1.6 3.8 -3.8 3.8 h-7.6 c-2.2 0 -3.8 -1.6 -3.8 -3.8 v-6.2 c0 -2.6 1.2 -4.4 3.6 -5.4 z" fill="none" stroke="${color}" stroke-width="1.9" stroke-linejoin="round"/>`
    + `<path d="M4.4 14 h11.2" stroke="${color}" stroke-width="1.4" stroke-opacity="0.6"/></svg>`;
}

// 2.6: the glass look's soft lights behind a widget.
export function orbsSvg({ width = 320, height = 160, dark = true }) {
  const o = dark ? [['#2F7BFF', 0.42], ['#22C6E8', 0.26], ['#7C6CFF', 0.24]] : [['#7FB2FF', 0.35], ['#8FE3F0', 0.3], ['#B9B0FF', 0.25]];
  const spots = [[0.12, 0.1, 0.75], [0.95, 0.35, 0.6], [0.55, 1.05, 0.7]];
  const r = Math.max(width, height);
  const defs = o.map(([c, a], i) => `<radialGradient id="g${i}" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${c}" stop-opacity="${a}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join('');
  const circles = spots.map(([x, y, k], i) => `<circle cx="${Math.round(x * width)}" cy="${Math.round(y * height)}" r="${Math.round(r * k * 0.5)}" fill="url(#g${i})"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}"><defs>${defs}</defs>${circles}</svg>`;
}

// 2.8.1: the harbour behind the widget, like Home. The water is how much of
// your balance is free to spend; it goes low and murky when you're short.
// Toru sits on the water. Drawn once per update, nothing moves.
export function harbourSvg({ width = 320, height = 160, dark = true, level = 0.4, storm = false, jar = false }) {
  const lv = Math.max(0.08, Math.min(0.7, level));
  const wy = Math.round(height * (1 - lv));
  const sky = dark ? ['#0B1030', '#2A2A5A', '#5A4470'] : ['#3C7BD0', '#7FB4EA', '#CFE6F7'];
  const water = jar ? ['#E2B657', '#9C7838'] : storm ? ['#3E4A44', '#1E2826'] : ['#2FA7B0', '#13627A'];
  const B = [[0.02, 0.3, 0.06], [0.09, 0.45, 0.05], [0.15, 0.36, 0.07], [0.23, 0.55, 0.06], [0.3, 0.4, 0.07], [0.38, 0.62, 0.06], [0.46, 0.44, 0.06], [0.53, 0.34, 0.07], [0.61, 0.5, 0.05], [0.68, 0.4, 0.06], [0.76, 0.48, 0.06], [0.84, 0.36, 0.07], [0.92, 0.3, 0.06]];
  let city = '';
  const base = Math.max(wy - 2, Math.round(height * 0.45));
  B.forEach(([fx, fh, fw], i) => {
    const bh = Math.round(fh * height * 0.6);
    const x = Math.round(fx * width);
    const w = Math.round(fw * width);
    city += `<rect x="${x}" y="${base - bh}" width="${w}" height="${bh}" fill="${dark ? (i % 2 ? '#16224A' : '#1A2A57') : (i % 2 ? '#6F8BAE' : '#7C97B8')}" opacity="0.55"/>`;
    if (dark) for (let wy2 = base - bh + 5; wy2 < base - 4; wy2 += 8) for (let wx = x + 3; wx < x + w - 4; wx += 6) if (Math.sin(i * 13 + wx * 7 + wy2 * 3) > (storm ? 0.6 : 0.1)) city += `<rect x="${wx}" y="${wy2}" width="2" height="3" fill="#FFD58A" opacity="0.5"/>`;
  });
  const tx = Math.round(width - 34);
  const ty = wy - 2;
  const toru = `<g transform="translate(${tx} ${ty})"><ellipse rx="11" ry="6.6" fill="#1FA89A" stroke="#0B4A45" stroke-width="1"/><path d="M-6 -1 l3.6 -3.6 l3.6 2.4 l3.6 -2.4 l2.4 3.6" stroke="#F4C64E" stroke-width="1.1" fill="none"/><circle cx="12" cy="-2" r="4.2" fill="#8EE3B4"/><circle cx="13.5" cy="-3" r="1" fill="#10302A"/><path d="M11 -5 q2.4 -3.6 6 -1.2" fill="#1B2A5E"/></g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}"><defs><linearGradient id="hs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset="0.6" stop-color="${sky[1]}"/><stop offset="1" stop-color="${sky[2]}"/></linearGradient><linearGradient id="hw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${water[0]}"/><stop offset="1" stop-color="${water[1]}"/></linearGradient></defs><rect width="${width}" height="${height}" fill="url(#hs)"/>${city}<path d="M0 ${wy} Q${width * 0.25} ${wy - 4} ${width * 0.5} ${wy} T${width} ${wy} V${height} H0Z" fill="url(#hw)" opacity="0.92"/>${jar ? '' : toru}</svg>`;
}
