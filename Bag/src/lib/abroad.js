// 2.7: money sent overseas (Wise, Remitly, a bank). You type what you sent
// (the record's amount, fees included) and what they got in their
// currency. Bag compares that with the market rate it already fetches, so
// you see what each transfer really cost: fee plus the rate's markup.
import { round2 } from './money';
import { live } from './ledger';

// { sent, got, gotCurrency, service, market, cost, pct, rate } or null.
// homePerUnit(cur) is how much of your home currency one unit of cur is.
export function abroadCost(rec, homePerUnit) {
  const a = rec && rec.abroad;
  if (!a || !(Number(a.got) > 0) || !a.gotCurrency) return null;
  const sent = round2((Number(rec.amount) || 0) * (Number(rec.rate) || 1));
  const per = homePerUnit ? homePerUnit(a.gotCurrency) : null;
  const market = per ? round2(Number(a.got) * per) : null;
  const cost = market !== null ? round2(sent - market) : null;
  return { sent, got: Number(a.got), gotCurrency: a.gotCurrency, service: a.service || '', market, cost, pct: cost !== null && sent > 0 ? Math.round((cost / sent) * 1000) / 10 : null, rate: sent > 0 ? round2(Number(a.got) / sent) : null };
}

// Every transfer abroad between two dates, and by service:
// { list, sent, cost, byService: [{ service, sent, cost, pct, count }] }
export function abroadSummary(data, from, to, homePerUnit) {
  const list = live(data.records).filter((r) => r.abroad && r.status !== 'pending' && r.status !== 'skipped' && (!from || r.date >= from) && (!to || r.date <= to))
    .map((r) => ({ r, c: abroadCost(r, homePerUnit) })).filter((x) => x.c);
  const by = {};
  list.forEach(({ c }) => {
    const k = c.service || 'Other';
    const x = by[k] || (by[k] = { service: k, sent: 0, cost: 0, count: 0 });
    x.sent = round2(x.sent + c.sent);
    x.cost = round2(x.cost + (c.cost || 0));
    x.count += 1;
  });
  const byService = Object.values(by).map((x) => ({ ...x, pct: x.sent ? Math.round((x.cost / x.sent) * 1000) / 10 : 0 })).sort((a, b) => a.pct - b.pct);
  const known = list.filter((x) => x.c.cost !== null).length;
  return { list, known, sent: round2(list.reduce((t, x) => t + x.c.sent, 0)), cost: round2(list.reduce((t, x) => t + (x.c.cost || 0), 0)), byService };
}
