// Your split (2.6): needs, wants and savings against your pay.
//
// Pay is cash in from the income categories you count as pay (Salary by
// default; you can tick others, like a second job). Refunds and moves never
// count. Needs and wants are spending, sorted by each category's bucket.
// Savings is money into the jars (less what came out of them) plus money you
// paid back on what you owe, plus spending in a category set to Save.
import { round2 } from './money';
import { addDays, addMonths, daysBetween, lastDayOfMonth, parseYmd, today as todayYmd } from './dates';
import { allFlows, live } from './ledger';
import { jars } from './plan';

export const SPLIT_DEFAULT = { needs: 75, wants: 10, savings: 15 };
export const SPLIT_PRESETS = [[50, 30, 20], [60, 20, 20], [70, 10, 20], [75, 10, 15]];
export const PAY_DEFAULT = ['salary'];
export const NEED_DEFAULT = ['rent', 'groceries', 'transport', 'bills', 'phone', 'health', 'education'];
export const SKIP_DEFAULT = ['other', 'untracked'];
export const BUCKETS = ['need', 'want', 'save', 'skip'];
export const BUCKET_NAME = { need: 'Need', want: 'Want', save: 'Save', skip: 'Skip' };

export const splitAim = (data) => {
  const s = (data && data.split) || SPLIT_DEFAULT;
  return { needs: Number(s.needs) || 0, wants: Number(s.wants) || 0, savings: Number(s.savings) || 0 };
};
export const payCats = (data) => ((data && Array.isArray(data.payCats)) ? data.payCats : PAY_DEFAULT);

// need | want | save | skip, for a spending category.
export function bucketOf(cat) {
  if (!cat) return 'skip';
  if (BUCKETS.includes(cat.bucket)) return cat.bucket;
  if (NEED_DEFAULT.includes(cat.id)) return 'need';
  if (SKIP_DEFAULT.includes(cat.id)) return 'skip';
  return 'want';
}

// The split for one stretch. Amounts are in the home currency.
export function splitOf(data, from, to, { flows = allFlows(data) } = {}) {
  const pay = new Set(payCats(data));
  const jarIds = new Set(jars(data).map((a) => a.id));
  const out = { pay: 0, needs: 0, wants: 0, savings: 0, jars: 0, paidBack: 0, rent: 0, byCat: {} };
  flows.forEach((f) => {
    if (f.date < from || f.date > to) return;
    if (f.count === 'income') {
      if (pay.has(f.categoryId)) out.pay += f.home;
      return;
    }
    if (f.count === 'expense') {
      if (jarIds.has(f.accountId)) { out.jars += f.home; return; } // spent from a jar: the jar went down
      const cat = data.categories[f.categoryId];
      const b = bucketOf(cat);
      const v = -f.home;
      if (b === 'skip') return;
      out.byCat[f.categoryId] = round2((out.byCat[f.categoryId] || 0) + v);
      if (b === 'need') { out.needs += v; if (f.categoryId === 'rent') out.rent += v; } else if (b === 'want') out.wants += v; else out.savings += v;
      return;
    }
    // Not counted as in or out: moves and paying back.
    if (jarIds.has(f.accountId)) out.jars += f.home;
    else if (f.payment && f.record && f.record.type === 'iowe' && f.home < 0) out.paidBack += -f.home;
  });
  out.savings += Math.max(0, out.jars) + out.paidBack;
  const aim = splitAim(data);
  const r = (v) => round2(v);
  const pct = (v) => (out.pay > 0 ? Math.round((v / out.pay) * 100) : 0);
  return {
    pay: r(out.pay), needs: r(out.needs), wants: r(out.wants), savings: r(out.savings), jars: r(out.jars), paidBack: r(out.paidBack), rent: r(out.rent), byCat: out.byCat,
    pct: { needs: pct(out.needs), wants: pct(out.wants), savings: pct(out.savings) },
    target: { needs: r((out.pay * aim.needs) / 100), wants: r((out.pay * aim.wants) / 100), savings: r((out.pay * aim.savings) / 100) },
    aim,
  };
}

// The same stretch before, and on average over up to n before it. A month
// or week still running is compared with the same days of the ones before.
export function splitCompare(data, from, to, { flows = allFlows(data), n = 6 } = {}) {
  const whole = from.slice(8) === '01' && to === lastDayOfMonth(from.slice(0, 7));
  const len = daysBetween(from, to) + 1;
  const monthSoFar = !whole && from.slice(8) === '01' && len < 28;
  const step = len <= 7 ? 7 : len;
  const back = (k) => (whole
    ? { from: addMonths(from, -k), to: lastDayOfMonth(addMonths(from, -k).slice(0, 7)) }
    : monthSoFar ? { from: addMonths(from, -k), to: addDays(addMonths(from, -k), len - 1) } : { from: addDays(from, -step * k), to: addDays(to, -step * k) });
  let first = null;
  flows.forEach((f) => { if (f.count && (!first || f.date < first)) first = f.date; });
  const list = [];
  for (let k = 1; k <= n; k += 1) {
    const st = back(k);
    if (!first || st.to < first) break;
    list.push(splitOf(data, st.from, st.to, { flows }));
  }
  if (!list.length) return null;
  const avg = (key) => round2(list.reduce((t, x) => t + x[key], 0) / list.length);
  return { prev: list[0], avg: { needs: avg('needs'), wants: avg('wants'), savings: avg('savings') }, count: list.length };
}

// Spending categories grouped by bucket, for the customise screen.
export function bucketLists(data) {
  const cats = live(data.categories).filter((c) => c.kind === 'expense').sort((a, b) => (a.order || 0) - (b.order || 0));
  const m = { need: [], want: [], save: [], skip: [] };
  cats.forEach((c) => m[bucketOf(c)].push(c));
  return m;
}

// What a different monthly amount for one category would do.
export function whatIf(data, categoryId, now, tryAmount, { flows = allFlows(data), monthlyPay } = {}) {
  const diff = round2(now - tryAmount);
  const s = monthlyPay || 0;
  const cat = data.categories[categoryId];
  return {
    week: round2((tryAmount * 12) / 52),
    month: diff,
    year: round2(diff * 12),
    bucket: bucketOf(cat),
    pay: s,
  };
}

// The split's week runs payday to payday when pay is weekly, otherwise from
// your week's first day.
export function splitWeek(data, now = todayYmd()) {
  const pd = data.paydays || {};
  const dow = pd.how === 'weekly' && (pd.items || [])[0] && Number.isFinite(pd.items[0].dow) ? pd.items[0].dow : (data.weekStart === 0 ? 0 : data.weekStart || 1);
  const back = (parseYmd(now).getDay() - dow + 7) % 7;
  const from = addDays(now, -back);
  return { from, to: addDays(from, 6) };
}

// A part of this week's split that has just gone over its share, if any:
// { key, name, spent, target, week }. Used once a week per part.
export function splitOver(data, { flows = allFlows(data), now = todayYmd() } = {}) {
  const wk = splitWeek(data, now);
  const s = splitOf(data, wk.from, wk.to, { flows });
  if (!(s.pay > 0)) return null;
  if (s.wants > s.target.wants + 0.5) return { key: 'wants', name: 'Wants', spent: s.wants, target: s.target.wants, week: wk.from };
  if (s.needs > s.target.needs + 0.5) return { key: 'needs', name: 'Needs', spent: s.needs, target: s.target.needs, week: wk.from };
  return null;
}

// 2.7: one month or pay week, k steps back from now (0 = this one).
// { from, to, upTo, label, current }
export function splitPeriod(data, per, k = 0, now = todayYmd()) {
  if (per === 'week') {
    const wk = splitWeek(data, addDays(now, -7 * k));
    const fmt = (s) => { const d = parseYmd(s); return `${d.getDate()} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()]}`; };
    return { from: wk.from, to: wk.to, upTo: wk.to > now ? now : wk.to, label: `${fmt(wk.from)} to ${fmt(wk.to)}`, current: k === 0 };
  }
  const from = addMonths(`${now.slice(0, 7)}-01`, -k);
  const to = lastDayOfMonth(from.slice(0, 7));
  const names = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  return { from, to, upTo: to > now ? now : to, label: names[parseYmd(from).getMonth()], current: k === 0 };
}

// The records behind one part of the split in a stretch, newest first.
// key: needs | wants | savings.
export function splitRecords(data, key, from, to) {
  const jarIds = new Set(jars(data).map((a) => a.id));
  const want = key === 'needs' ? 'need' : key === 'wants' ? 'want' : 'save';
  const out = [];
  live(data.records).forEach((r) => {
    if (r.status === 'pending' || r.status === 'scheduled' || r.status === 'skipped') return;
    if (r.type === 'expense' && r.date >= from && r.date <= to && !jarIds.has(r.accountId) && bucketOf(data.categories[r.categoryId]) === want) out.push(r);
    if (key === 'savings') {
      if (r.type === 'transfer' && r.date >= from && r.date <= to && (jarIds.has(r.toAccountId) || jarIds.has(r.accountId)) && !(jarIds.has(r.toAccountId) && jarIds.has(r.accountId))) out.push(r);
      if (r.type === 'iowe' && Array.isArray(r.payments) && r.payments.some((p) => p && !p.deleted && p.date >= from && p.date <= to)) out.push(r);
    }
  });
  return out.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (b.createdAt || 0) - (a.createdAt || 0)));
}
