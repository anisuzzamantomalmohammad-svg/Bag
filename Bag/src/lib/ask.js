// 2.7: Ask Bag. Plain questions answered from your own records, on the
// phone, no internet: "coffee this year", "biggest month", "groceries last
// month", "how much did I send abroad", "eating out vs last month".
// It only answers from what's there; when it can't tell, it says so.
import { round2 } from './money';
import { addDays, addMonths, lastDayOfMonth, parseYmd, today as todayYmd } from './dates';
import { allFlows, displayName, live } from './ledger';
import { abroadSummary } from './abroad';

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const MON_SHORT = MONTHS.map((m) => m.slice(0, 3));
const STOP = new Set(['how', 'much', 'did', 'i', 'spend', 'spent', 'on', 'in', 'the', 'a', 'my', 'for', 'this', 'last', 'year', 'month', 'week', 'what', 'was', 'is', 'of', 'at', 'to', 'me', 'total', 'all', 'time', 'vs', 'versus', 'compared', 'with', 'since', 'so', 'far', 'many', 'times', 'today', 'yesterday', 'and', 'do', 'have', 'pay', 'paid', 'cost', 'costs', 'money', 'buy', 'bought', 'get', 'got']);

// The stretch a question is about: { from, to, label } (this year by default).
export function whenOf(q, now = todayYmd()) {
  const y = now.slice(0, 4);
  const m0 = `${now.slice(0, 7)}-01`;
  if (/\blast month\b/.test(q)) { const f = addMonths(m0, -1); return { from: f, to: lastDayOfMonth(f.slice(0, 7)), label: 'last month' }; }
  if (/\bthis month\b/.test(q)) return { from: m0, to: now, label: 'this month' };
  if (/\blast week\b/.test(q)) return { from: addDays(now, -13), to: addDays(now, -7), label: 'last week' };
  if (/\bthis week\b|\bpast week\b/.test(q)) return { from: addDays(now, -6), to: now, label: 'the last 7 days' };
  if (/\byesterday\b/.test(q)) { const d = addDays(now, -1); return { from: d, to: d, label: 'yesterday' }; }
  if (/\btoday\b/.test(q)) return { from: now, to: now, label: 'today' };
  if (/\blast year\b/.test(q)) { const ly = String(Number(y) - 1); return { from: `${ly}-01-01`, to: `${ly}-12-31`, label: ly }; }
  if (/\ball time\b|\bever\b|\bsince (i )?started\b/.test(q)) return { from: '0000-01-01', to: now, label: 'since you started' };
  const yr = q.match(/\b(20\d\d)\b/);
  for (let i = 0; i < 12; i += 1) {
    if (new RegExp(`\\b(${MONTHS[i]}|${MON_SHORT[i]})\\b`).test(q)) {
      let yy = yr ? yr[1] : y;
      if (!yr && `${yy}-${String(i + 1).padStart(2, '0')}-01` > now) yy = String(Number(y) - 1);
      const f = `${yy}-${String(i + 1).padStart(2, '0')}-01`;
      return { from: f, to: lastDayOfMonth(f.slice(0, 7)), label: `${MONTHS[i][0].toUpperCase()}${MONTHS[i].slice(1)} ${yy}` };
    }
  }
  if (yr) return { from: `${yr[1]}-01-01`, to: `${yr[1]}-12-31`, label: yr[1] };
  return { from: `${y}-01-01`, to: now, label: 'this year', assumed: !/\bthis year\b/.test(q) };
}

const words = (q) => q.toLowerCase().replace(/[^a-z0-9 ']/g, ' ').split(/\s+/).filter((w) => w && !STOP.has(w) && !MONTHS.includes(w) && !MON_SHORT.includes(w) && !/^20\d\d$/.test(w));
const has = (text, w) => String(text || '').toLowerCase().includes(w);

// What a record is about, as one lowercase string to search.
function about(r, data) {
  const c = data.categories[r.categoryId];
  return [displayName(r, data), r.name, r.description, c && c.name, r.shop && r.shop.name, r.who, ...((r.items || []).map((it) => it.name)), ...((r.tags || []).map((t) => `#${t}`))].filter(Boolean).join(' ').toLowerCase();
}

// { title, value, lines: [string], q, from, to } or { none: true, hint }.
export function ask(data, question, { flows = allFlows(data), now = todayYmd(), money, homePerUnit } = {}) {
  const q = ` ${String(question || '').toLowerCase().trim()} `;
  if (!q.trim()) return null;
  const w = whenOf(q, now);
  const m = (v) => (money ? money(v) : String(round2(v)));
  // Biggest or cheapest month.
  if (/\b(biggest|most expensive|worst|highest)\b.*\bmonth\b|\bmonth\b.*\b(biggest|most)\b/.test(q) || /\b(cheapest|best|lowest|smallest)\b.*\bmonth\b/.test(q)) {
    const cheap = /\b(cheapest|best|lowest|smallest)\b/.test(q);
    const by = {};
    const cats = {};
    flows.forEach((f) => {
      if (f.count !== 'expense' || f.date > now) return;
      const k = f.date.slice(0, 7);
      by[k] = (by[k] || 0) - f.home;
      const c = (cats[k] = cats[k] || {});
      c[f.categoryId] = (c[f.categoryId] || 0) - f.home;
    });
    const list = Object.entries(by).filter(([k]) => k < now.slice(0, 7) || !cheap);
    if (!list.length) return { none: true, hint: 'No spending yet to compare months.' };
    list.sort((a, b) => (cheap ? a[1] - b[1] : b[1] - a[1]));
    const [k, v] = list[0];
    const top = Object.entries(cats[k]).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([cid, x]) => `${(data.categories[cid] || {}).name || 'Other'} ${m(x)}`);
    return { title: cheap ? 'Your cheapest whole month' : 'Your biggest month', value: `${MONTHS[Number(k.slice(5)) - 1][0].toUpperCase()}${MONTHS[Number(k.slice(5)) - 1].slice(1)} ${k.slice(0, 4)} · ${m(round2(v))}`, lines: top, from: `${k}-01`, to: lastDayOfMonth(k) };
  }
  // Money sent abroad.
  if (/\babroad\b|\boverseas\b|\bsent home\b|\bremit|\bwise\b|\bsend home\b/.test(q)) {
    const s = abroadSummary(data, w.from, w.to, homePerUnit);
    if (!s.list.length) return { none: true, hint: `No transfers abroad ${w.label}. Turn on "Sent abroad" when you add one.` };
    return { title: `Sent abroad ${w.label}`, value: m(s.sent), lines: [`${s.list.length} ${s.list.length === 1 ? 'transfer' : 'transfers'}${s.known ? ` · ${m(s.cost)} in fees and rates` : ''}`, ...(s.known && s.byService.length > 1 ? [`${s.byService[0].service} cost least (${s.byService[0].pct}%)`] : [])], from: w.from, to: w.to };
  }
  const ws = words(q);
  const income = /\b(earn|earned|income|salary|made|came in|got paid)\b/.test(q);
  const vs = /\bvs\b|\bversus\b|\bcompared\b/.test(q);
  // Which records: a category first, else anything whose name, note, shop,
  // items or tags mention the words.
  const cats = live(data.categories).filter((c) => ws.some((x) => x.length > 2 && (has(c.name, x) || x.includes(c.name.toLowerCase().split(' ')[0]))));
  const recs = live(data.records);
  const match = (r) => {
    if (!ws.length) return true;
    if (cats.some((c) => c.id === r.categoryId)) return true;
    const t = about(r, data);
    return ws.every((x) => t.includes(x));
  };
  const counted = (r) => (income ? r.type === 'income' : r.type === 'expense') && r.status !== 'pending' && r.status !== 'skipped' && r.status !== 'scheduled';
  const pick = (from, to) => recs.filter((r) => counted(r) && r.date >= from && r.date <= to && match(r));
  const sum = (list) => round2(list.reduce((t, r) => t + (Number(r.amount) || 0) * (Number(r.rate) || 1), 0));
  const subject = cats.length === 1 ? cats[0].name : ws.length ? ws.join(' ') : income ? 'Money in' : 'Spending';
  const nice = subject.charAt(0).toUpperCase() + subject.slice(1);
  if (vs) {
    const m0 = `${now.slice(0, 7)}-01`;
    const day = Number(now.slice(8));
    const lf = addMonths(m0, -1);
    const lt = addDays(lf, day - 1) > lastDayOfMonth(lf.slice(0, 7)) ? lastDayOfMonth(lf.slice(0, 7)) : addDays(lf, day - 1);
    const a = sum(pick(m0, now));
    const b = sum(pick(lf, lt));
    const d = round2(a - b);
    return { title: `${nice}, this month against last`, value: `${m(a)} vs ${m(b)}`, lines: [`${Math.abs(d) < 1 ? 'About the same' : `${d > 0 ? '▲' : '▼'} ${m(Math.abs(d))}`} over the same ${day} ${day === 1 ? 'day' : 'days'}`], q: ws.join(' '), from: lf, to: now };
  }
  const list = pick(w.from, w.to);
  if (!list.length) return { none: true, hint: ws.length ? `Nothing found for "${ws.join(' ')}" ${w.label}. Try a category, a shop, a month or "biggest month".` : 'Try a category, a shop, a month or "biggest month".' };
  const total = sum(list);
  const lines = [`${list.length} ${list.length === 1 ? 'record' : 'records'} · about ${m(round2(total / list.length))} each`];
  const shops = {};
  list.forEach((r) => { if (r.shop && r.shop.name) shops[r.shop.name] = (shops[r.shop.name] || 0) + 1; });
  const topShop = Object.entries(shops).sort((a, b) => b[1] - a[1])[0];
  if (topShop) lines.push(`Mostly at ${topShop[0]}`);
  const biggest = list.slice().sort((a, b) => b.amount - a.amount)[0];
  const bigV = biggest.amount * (Number(biggest.rate) || 1);
  const mon = MON_SHORT[parseYmd(biggest.date).getMonth()];
  if (list.length > 2 && bigV > (total / list.length) * 1.2) lines.push(`Biggest: ${displayName(biggest, data)}, ${m(bigV)} on ${parseYmd(biggest.date).getDate()} ${mon[0].toUpperCase()}${mon.slice(1)}`);
  if (w.assumed) lines.push('Counting this year. Add "last month" or a month name to change it.');
  return { title: `${nice} ${w.label}`, value: m(total), lines, q: cats.length === 1 ? '' : ws.join(' '), categoryId: cats.length === 1 ? cats[0].id : null, from: w.from, to: w.to };
}

export const ASK_EXAMPLES = ['coffee this year', 'biggest month', 'groceries last month', 'eating out vs last month', 'sent abroad'];
