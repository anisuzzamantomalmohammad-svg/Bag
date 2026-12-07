// 2.6 extras: subscriptions, bills that went up, yearly bills, the no-wants
// streak, the payday plan, cost in hours, the year recap, the backup nudge
// and bank CSV import. All plain maths on your data.
import { round2 } from './money';
import { addDays, daysBetween, monthKeys, today as todayYmd } from './dates';
import { allFlows, comingUp, itemEffect, itemRecord, live, liveRecords, rateOf } from './ledger';
import { describe, nextDate } from './repeats';
import { bucketOf, splitAim } from './split';
import { jars, nextPayday } from './plan';

const homeAmt = (t) => round2((Number(t.amount) || 0) * rateOf(t));
const NOT_SUBS = ['rent', 'bills'];

/* ------------------------------ Subscriptions ------------------------------ */
// How many times a year a repeat comes round.
export function perYear(rep) {
  const n = Math.max(1, Number(rep.every) || 1);
  if (rep.freq === 'day') return 365 / n;
  if (rep.freq === 'week') return (52 / n) * Math.max(1, (rep.weekdays || []).length || 1);
  if (rep.freq === 'month') return 12 / n;
  if (rep.freq === 'year') return 1 / n;
  return 0;
}

// Every spending repeat except Rent and Bills, with its cost a month and a
// year. ask: true when it's time to ask "still using it?" (every 6 months).
export function subscriptions(data, now = todayYmd()) {
  const asked = data.subsAsked || {};
  const list = live(data.repeats).filter((rep) => {
    const t = rep.template || {};
    return t.type === 'expense' && !NOT_SUBS.includes(t.categoryId);
  }).map((rep) => {
    const t = rep.template || {};
    const each = homeAmt(t);
    const year = round2(each * perYear(rep));
    const paid = liveRecords(data).filter((r) => r.repeatId === rep.id && r.status !== 'pending' && r.status !== 'skipped' && r.status !== 'scheduled');
    const since = asked[rep.id] || rep.start || now;
    return {
      id: rep.id, name: t.name || '', categoryId: t.categoryId, each, month: round2(year / 12), year, paused: !!rep.paused,
      next: rep.paused ? null : nextDate(rep, addDays(now, -1)), how: describe(rep), paidCount: paid.length,
      ask: !rep.paused && paid.length >= 2 && daysBetween(since, now) >= 182,
    };
  }).sort((a, b) => b.year - a.year);
  const on = list.filter((s) => !s.paused);
  return { list, month: round2(on.reduce((t, s) => t + s.month, 0)), year: round2(on.reduce((t, s) => t + s.year, 0)) };
}

/* ------------------------------ Bill went up ------------------------------ */
// A repeat's latest paid amount higher than each of the 4 before it.
// [{ repeatId, recordId, name, amount, usual, diff }], not yet answered.
export function billsWentUp(data) {
  const seen = data.billUpSeen || {};
  const by = {};
  liveRecords(data).forEach((r) => {
    if (!r.repeatId || r.type !== 'expense' || r.status === 'pending' || r.status === 'skipped' || r.status === 'scheduled') return;
    (by[r.repeatId] || (by[r.repeatId] = [])).push(r);
  });
  const out = [];
  Object.entries(by).forEach(([rid, recs]) => {
    const rep = data.repeats[rid];
    if (!rep || rep.deleted || recs.length < 5) return;
    recs.sort((a, b) => (a.date < b.date ? 1 : -1));
    const [last, ...rest] = recs;
    const before = rest.slice(0, 4);
    if (seen[last.id] || !before.every((r) => last.amount > r.amount + 0.5)) return;
    const usual = round2(before.reduce((t, r) => t + r.amount, 0) / before.length);
    out.push({ repeatId: rid, recordId: last.id, name: last.name || (rep.template || {}).name || '', amount: last.amount, usual, diff: round2(last.amount - usual), currency: last.currency });
  });
  return out;
}

/* ------------------------------ Yearly bills ------------------------------ */
// Once-a-year repeats and what to put aside a week to have it ready.
// [{ id, name, amount, next, weeksLeft, perWeek, share }]
export function yearlyBills(data, now = todayYmd()) {
  return live(data.repeats).filter((rep) => !rep.paused && rep.freq === 'year' && (rep.template || {}).type === 'expense').map((rep) => {
    const t = rep.template || {};
    const amount = homeAmt(t);
    const next = nextDate(rep, addDays(now, -1));
    if (!next) return null;
    const days = Math.max(1, daysBetween(now, next));
    const weeksLeft = Math.max(1, Math.ceil(days / 7));
    const span = 365 * Math.max(1, Number(rep.every) || 1);
    const share = Math.max(0, Math.min(1, 1 - days / span));
    return { id: rep.id, name: t.name || '', categoryId: t.categoryId, amount, next, weeksLeft, perWeek: round2(amount / weeksLeft), share, put: round2(amount * share) };
  }).filter(Boolean).sort((a, b) => (a.next < b.next ? -1 : 1));
}

/* ------------------------------ No-wants streak ------------------------------ */
// Days in a row with nothing spent on wants, up to today, and the best run
// this month. { now, best }
export function wantStreak(data, { flows = allFlows(data), now = todayYmd() } = {}) {
  const wantDays = new Set();
  flows.forEach((f) => {
    if (f.count !== 'expense' || f.home >= 0) return;
    if (bucketOf(data.categories[f.categoryId]) === 'want') wantDays.add(f.date);
  });
  let first = null;
  flows.forEach((f) => { if (f.count && (!first || f.date < first)) first = f.date; });
  if (!first) return { now: 0, best: 0 };
  let cur = 0;
  for (let d = now; d >= first && !wantDays.has(d); d = addDays(d, -1)) cur += 1;
  let best = 0;
  let run = 0;
  const m0 = `${now.slice(0, 7)}-01`;
  for (let d = m0 < first ? first : m0; d <= now; d = addDays(d, 1)) {
    run = wantDays.has(d) ? 0 : run + 1;
    if (run > best) best = run;
  }
  return { now: cur, best };
}

/* ------------------------------ Payday plan ------------------------------ */
// When pay lands: bills due before the next payday, the savings share from
// your split, and what's left a day.
export function paydayPlan(data, { flows = allFlows(data), now = todayYmd() } = {}) {
  const pay = liveRecords(data).filter((r) => r.type === 'income' && r.categoryId === 'salary' && r.status !== 'pending' && r.status !== 'skipped' && r.date <= now && r.date >= addDays(now, -2))
    .sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  if (!pay) return null;
  if ((data.payPlanDone || {})[pay.id]) return null;
  const next = nextPayday(data, now);
  const until = next && next.date > now ? next.date : addDays(now, 7);
  const days = Math.max(1, daysBetween(now, until));
  const amount = homeAmt(pay);
  const bills = comingUp(data, { days: days - 1, now, people: false })
    .filter((it) => it.date >= now && itemEffect(it) < 0)
    .map((it) => ({ name: itemRecord(it).name || '', date: it.date, amount: -itemEffect(it), categoryId: itemRecord(it).categoryId }));
  const billsTotal = round2(bills.reduce((t, b) => t + b.amount, 0));
  const aim = splitAim(data);
  const jar = jars(data)[0] || null;
  const save = jar ? Math.max(0, Math.round((amount * aim.savings) / 100)) : 0;
  const left = round2(amount - billsTotal - save);
  return { pay, amount, until, days, bills, billsTotal, save, jar, left, perDay: round2(Math.max(0, left) / days) };
}

/* ------------------------------ Cost in hours ------------------------------ */
export function hoursFor(data, home) {
  const h = data.hours || {};
  const rate = Number(h.rate) || 0;
  if (!h.on || !(rate > 0) || !(home >= (Number(h.over) || 50))) return null;
  const n = home / rate;
  return n < 1 ? `≈ ${Math.round(n * 60)} minutes of work` : `≈ ${n < 10 ? Math.round(n * 2) / 2 : Math.round(n)} hours${h.job ? ` at ${h.job}` : ' of work'}`;
}

/* ------------------------------ Year recap ------------------------------ */
// "2026 in Bag": from your first record that year to 31 December.
export function yearRecap(data, year, { flows = allFlows(data) } = {}) {
  const from = `${year}-01-01`;
  const to = `${year}-12-31`;
  let cin = 0;
  let cout = 0;
  let first = null;
  const cats = {};
  const months = {};
  const jarIds = new Set(jars(data).map((a) => a.id));
  let intoJars = 0;
  const spendDays = new Set();
  flows.forEach((f) => {
    if (f.date < from || f.date > to) return;
    if (f.count && (!first || f.date < first)) first = f.date;
    if (f.count === 'income') cin += f.home;
    if (f.count === 'expense') {
      cout -= f.home;
      cats[f.categoryId] = (cats[f.categoryId] || 0) - f.home;
      const mk = f.date.slice(0, 7);
      months[mk] = (months[mk] || 0) - f.home;
      if (bucketOf(data.categories[f.categoryId]) === 'want') spendDays.add(f.date);
    }
    if (!f.count && jarIds.has(f.accountId)) intoJars += f.home;
  });
  if (!first) return null;
  const top = Object.entries(cats).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id]) => id);
  const ms = monthKeys(first, to).filter((k) => k <= todayYmd().slice(0, 7) && months[k] !== undefined);
  const full = ms.filter((k) => k > first.slice(0, 7) || first.slice(8) === '01');
  const pickFrom = full.length ? full : ms;
  const cheap = pickFrom.slice().sort((a, b) => months[a] - months[b])[0] || null;
  const big = pickFrom.slice().sort((a, b) => months[b] - months[a])[0] || null;
  let best = 0;
  let run = 0;
  const end = to < todayYmd() ? to : todayYmd();
  for (let d = first; d <= end; d = addDays(d, 1)) { run = spendDays.has(d) ? 0 : run + 1; if (run > best) best = run; }
  const count = liveRecords(data).filter((r) => r.date >= from && r.date <= to).length;
  return {
    year, since: first, in: round2(cin), out: round2(cout), jars: round2(intoJars), kept: round2(cin - cout), top,
    cheapest: cheap ? { month: cheap, total: round2(months[cheap]) } : null, biggest: big ? { month: big, total: round2(months[big]) } : null,
    bestStreak: best, records: count,
  };
}

// Show the recap from 31 December to the end of January.
export function recapYear(now = todayYmd()) {
  const md = now.slice(5);
  if (md === '12-31') return Number(now.slice(0, 4));
  if (md.startsWith('01-')) return Number(now.slice(0, 4)) - 1;
  return null;
}

/* ------------------------------ Backup nudge ------------------------------ */
// Days since the last export, Drive backup or sync. null if it's fine.
export function backupAge(data, now = new Date()) {
  const ts = [data.lastSyncAt, data.lastDriveBackupAt, data.lastExportAt].filter(Boolean).map((x) => new Date(x).getTime()).filter((x) => x > 0);
  const startedAt = data.startedAt || (data.createdAt ? new Date(data.createdAt).getTime() : null);
  const last = ts.length ? Math.max(...ts) : startedAt;
  if (!last) return null;
  const days = Math.floor((now.getTime() - last) / 86400000);
  if (days < 30) return null;
  if (data.backupNagDay && daysBetween(data.backupNagDay, todayYmd()) < 7) return null;
  return { days, never: !ts.length };
}

/* ------------------------------ Bank CSV import ------------------------------ */
// One CSV line into cells, quotes respected.
function cells(line) {
  const out = [];
  let cur = '';
  let q = false;
  for (let i = 0; i < line.length; i += 1) {
    const c = line[i];
    if (q) {
      if (c === '"' && line[i + 1] === '"') { cur += '"'; i += 1; } else if (c === '"') q = false; else cur += c;
    } else if (c === '"') q = true;
    else if (c === ',') { out.push(cur.trim()); cur = ''; } else cur += c;
  }
  out.push(cur.trim());
  return out;
}

const num = (s) => {
  const t = String(s || '').replace(/[$,\s]/g, '').replace('−', '-');
  if (!t) return 0;
  const neg = /^\(.*\)$/.test(t);
  const n = Number(t.replace(/[()]/g, ''));
  return Number.isFinite(n) ? (neg ? -n : n) : 0;
};

// d/m/yyyy, dd/mm/yy, yyyy-mm-dd, yyyy/mm/dd, 03 Dec 2026.
const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
export function bankDate(s) {
  const t = String(s || '').trim();
  let m = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/.exec(t);
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/.exec(t);
  if (m) { const y = m[3].length === 2 ? `20${m[3]}` : m[3]; return `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; }
  m = /^(\d{1,2})[\s-]([A-Za-z]{3})[A-Za-z]*[\s-](\d{2,4})$/.exec(t);
  if (m) { const mi = MON.indexOf(m[2].toLowerCase()); const y = m[3].length === 2 ? `20${m[3]}` : m[3]; if (mi >= 0) return `${y}-${String(mi + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}`; }
  return '';
}

// Reads ANZ, ASB, BNZ, Kiwibank and Westpac exports (and most others with a
// date, an amount or debit/credit, and a payee or description).
// Returns { bank, rows: [{ date, amount (+ in, − out), name, memo }] }.
export function parseBankCsv(text) {
  const lines = String(text || '').replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
  const hi = lines.findIndex((l) => { const c = cells(l).map((x) => x.toLowerCase()); return c.some((x) => x.includes('date')) && c.some((x) => /amount|debit|credit|withdrawal|deposit/.test(x)); });
  if (hi < 0) return { bank: null, rows: [] };
  const head = cells(lines[hi]).map((x) => x.toLowerCase().replace(/[^a-z ]/g, '').trim());
  const col = (...names) => head.findIndex((h) => names.some((n) => h === n || h.includes(n)));
  const cDate = col('transaction date', 'date processed', 'date');
  const cAmt = head.findIndex((h) => h === 'amount' || h === 'amount nzd' || (h.includes('amount') && !h.includes('foreign')));
  const cDebit = col('debit', 'withdrawal');
  const cCredit = col('credit', 'deposit');
  const cPayee = col('payee', 'other party', 'description', 'details', 'memo', 'particulars');
  const cMemo = [col('particulars'), col('code'), col('reference'), col('memo'), col('description'), col('details')].filter((i, k, a) => i >= 0 && i !== cPayee && a.indexOf(i) === k);
  const joined = head.join('|');
  const bank = /other party/.test(joined) && /particulars/.test(joined) ? 'Westpac or BNZ' : /memotransaction/.test(joined) || /tran type/.test(joined) ? 'ASB' : /details/.test(joined) && /analysis code/.test(joined) ? 'ANZ' : /memo/.test(joined) ? 'Kiwibank' : 'Bank';
  const rows = [];
  for (let i = hi + 1; i < lines.length; i += 1) {
    const c = cells(lines[i]);
    const date = bankDate(c[cDate]);
    if (!date) continue;
    let amount = cAmt >= 0 ? num(c[cAmt]) : 0;
    if (cAmt < 0) amount = num(c[cCredit]) - Math.abs(num(c[cDebit]));
    if (!amount) continue;
    const name = String(c[cPayee] || '').replace(/\s+/g, ' ').trim();
    const memo = cMemo.map((k) => c[k]).filter((x) => x && x !== name).join(' ').replace(/\s+/g, ' ').trim();
    rows.push({ date, amount: round2(amount), name: name || memo || (amount > 0 ? 'Money in' : 'Money out'), memo: name ? memo : '' });
  }
  return { bank, rows };
}

const key = (s) => String(s || '').toLowerCase().replace(/[^a-z]/g, '');

// What a bank file would add to one account. Skips what's already in Bag
// (same account, same amount, within 3 days). Guesses the category from
// what you picked last time for the same name.
export function planBankImport(data, rows, accountId) {
  const recs = liveRecords(data).filter((r) => (r.accountId === accountId || r.toAccountId === accountId) && r.status !== 'skipped');
  const used = new Set();
  const lastCat = {};
  liveRecords(data).slice().sort((a, b) => (a.date < b.date ? -1 : 1)).forEach((r) => { if (r.categoryId && r.name) lastCat[key(r.name)] = r.categoryId; });
  const items = rows.map((row, i) => {
    const type = row.amount > 0 ? 'income' : 'expense';
    const amount = Math.abs(row.amount);
    const dup = recs.find((r) => !used.has(r.id) && Math.abs(r.amount - amount) < 0.005 && Math.abs(daysBetween(r.date, row.date)) <= 3
      && (r.type === type || r.type === 'transfer' || r.type === 'iowe' || r.type === 'owed'));
    if (dup) used.add(dup.id);
    const k = key(row.name);
    let categoryId = lastCat[k] || null;
    if (!categoryId) {
      const hit = Object.keys(lastCat).find((n) => n.length >= 5 && (k.includes(n) || n.includes(k)));
      if (hit) categoryId = lastCat[hit];
    }
    const c = categoryId ? data.categories[categoryId] : null;
    if (c && (c.deleted || (c.kind || 'expense') !== type)) categoryId = null;
    return { key: `b${i}`, ...row, type, amount, categoryId, dup: !!dup };
  });
  return { items, fresh: items.filter((x) => !x.dup), dupCount: items.filter((x) => x.dup).length };
}
