// 2.7: the year report. One HTML document, laid out like a formal report,
// that the phone turns into a PDF: a cover, contents, numbered sections
// with a short paragraph each, figures and tables, then every record of the
// year in Appendix A and how the figures are worked out in Appendix B.
import { round2, fmt } from './money';
import { addDays, lastDayOfMonth, monthKeys, parseYmd } from './dates';
import { accountBalance, allFlows, categoryTotals, displayName, isOpen, leftOf, live, liveRecords, monthlySeries, paidOf, rateOf } from './ledger';
import { jars, wantDays } from './plan';
import { splitOf } from './split';
import { subscriptions } from './more26';
import { priceWatch, shopTotals, discountOf } from './shop';
import { abroadSummary } from './abroad';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const dmy = (s) => { const d = parseYmd(s); return `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`; };

// part: 'both' | 'analytics' | 'records'
export function yearReportHtml(data, year, { part = 'both', now, homePerUnit, name } = {}) {
  const flows = allFlows(data);
  // A year you started Bag in begins on your first record, not 1 January.
  let first = now;
  liveRecords(data).forEach((r) => { if (r.date < first) first = r.date; });
  live(data.accounts).forEach((a) => { if (a.openingDate && a.openingDate < first) first = a.openingDate; });
  const from = first > `${year}-01-01` ? first : `${year}-01-01`;
  const end = `${year}-12-31`;
  const to = end < now ? end : now;
  const cur = data.homeCurrency || 'NZD';
  const m = (v, dp = 2) => fmt(v, { decimals: dp });
  const months = monthlySeries(data, from, to, flows);
  const inc = round2(months.reduce((t, x) => t + x.income, 0));
  const out = round2(months.reduce((t, x) => t + x.expense, 0));
  const kept = round2(inc - out);
  const cats = categoryTotals(data, from, to, 'expense', flows);
  const catSum = cats.reduce((t, c) => t + c.total, 0) || 1;
  const cat = (id) => data.categories[id];
  const catName = (id) => (cat(id) ? cat(id).name : 'No category');
  const accs = live(data.accounts);
  const balAt = (d) => round2(accs.reduce((t, a) => t + accountBalance(data, a, { flows, homePerUnit, upTo: d }).home, 0));
  const startBal = balAt(addDays(from, -1));
  const endBal = balAt(to);
  const wd = wantDays(data, from, to, flows);
  let noSpend = 0; let best = 0; let run = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) { if (wd.has(d)) run = 0; else { noSpend += 1; run += 1; best = Math.max(best, run); } }
  const sortedM = months.slice().sort((a, b) => b.expense - a.expense);
  const fullM = sortedM.filter((x) => x.key !== to.slice(0, 7) || to === lastDayOfMonth(x.key)).filter((x) => `${x.key}-01` >= from);
  const abroad = abroadSummary(data, from, to, homePerUnit);
  const partial = to < end;

  const sections = [];
  const fig = { n: 0 };
  const figure = (title, svg) => { fig.n += 1; return `<figure>${svg}<figcaption>Figure ${fig.n}. ${esc(title)}</figcaption></figure>`; };
  const table = (head, rows, cls = '') => `<table class="${cls}"><thead><tr>${head.map((h, i) => `<th class="${i ? 'r' : ''}">${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr class="${r.cls || ''}">${(r.cells || r).map((c, i) => `<td class="${i ? 'r' : ''}">${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  const bars = (items, color = '#2F5FD0', color2 = '#C94358') => {
    const W = 520; const H = 150; const n = items.length || 1; const bw = (W - 20) / n;
    const max = Math.max(1, ...items.map((x) => Math.max(x.a, x.b || 0)));
    return `<svg viewBox="0 0 ${W} ${H + 18}" width="100%"><line x1="0" x2="${W}" y1="${H}" y2="${H}" stroke="#ccc"/>${items.map((x, i) => {
      const ha = (x.a / max) * (H - 10); const hb = ((x.b || 0) / max) * (H - 10); const xx = 10 + i * bw;
      return `<rect x="${xx + bw * 0.15}" y="${H - ha}" width="${bw * 0.32}" height="${ha}" fill="${color}"/>${x.b !== undefined ? `<rect x="${xx + bw * 0.5}" y="${H - hb}" width="${bw * 0.32}" height="${hb}" fill="${color2}"/>` : ''}<text x="${xx + bw / 2}" y="${H + 13}" font-size="9" text-anchor="middle" fill="#666">${esc(x.label)}</text>`;
    }).join('')}</svg>`;
  };

  if (part !== 'records') {
    // 1 Summary
    sections.push({ t: 'Summary', h: `<p>From ${dmy(from)} to ${dmy(to)} ${year} you brought in <b>${m(inc)}</b> and spent <b>${m(out)}</b>, ${kept >= 0 ? 'keeping' : 'overspending by'} <b>${m(Math.abs(kept))}</b>${inc > 0 ? ` (${Math.round((kept / inc) * 100)}% of what came in)` : ''}. Your accounts went from ${m(startBal)} to ${m(endBal)}.${sortedM[0] ? ` The biggest month for spending was ${MONTHS[Number(sortedM[0].key.slice(5)) - 1]} (${m(sortedM[0].expense)}).` : ''}</p>${table(['Measure', `Amount (${cur})`], [
      ['Money in', m(inc)], ['Money out', m(out)], [kept >= 0 ? 'Kept' : 'Overspent', m(Math.abs(kept))],
      ['Accounts at the start', m(startBal)], ['Accounts at the end', m(endBal)],
      ['Biggest month', sortedM[0] ? `${MONTHS[Number(sortedM[0].key.slice(5)) - 1]} · ${m(sortedM[0].expense)}` : '—'],
      ['Cheapest whole month', fullM.length ? `${MONTHS[Number(fullM[fullM.length - 1].key.slice(5)) - 1]} · ${m(fullM[fullM.length - 1].expense)}` : '—'],
      ['Sent abroad', abroad.list.length ? `${m(abroad.sent)} · ${abroad.list.length} transfers` : '—'],
      ['No-spend days', `${noSpend} · best run ${best}`],
    ])}` });
    // 2 Month by month
    sections.push({ t: 'Month by month', h: `<p>Money in (blue) and money out (red) for each month${partial ? `, ${MONTHS[Number(to.slice(5, 7)) - 1]} up to ${dmy(to)}` : ''}.</p>${figure('Money in and out by month', bars(months.map((x) => ({ a: x.income, b: x.expense, label: MONTHS[Number(x.key.slice(5)) - 1].slice(0, 3) }))))}${table(['Month', 'In', 'Out', 'Kept'], months.map((x) => [MONTHS[Number(x.key.slice(5)) - 1], m(x.income), m(x.expense), m(round2(x.income - x.expense))]))}` });
    // 3 Categories
    const byMonth = months.map((x) => ({ key: x.key, c: Object.fromEntries(categoryTotals(data, `${x.key}-01`, lastDayOfMonth(x.key) > to ? to : lastDayOfMonth(x.key), 'expense', flows).map((c) => [c.categoryId, c.total])) }));
    sections.push({ t: 'Categories', h: `<p>Every spending category, its total for the year and its share. The small figures are each month's spending in that category.</p>${table(['Category', 'Total', 'Share', 'By month'], cats.map((c) => [esc(catName(c.categoryId)), m(c.total), `${Math.round((c.total / catSum) * 100)}%`, `<span class="spark">${byMonth.map((x) => m(x.c[c.categoryId] || 0, 0)).join(' · ')}</span>`]), 'wide')}` });
    // 4 Split
    const splits = months.map((x) => ({ key: x.key, s: splitOf(data, `${x.key}-01`, lastDayOfMonth(x.key) > to ? to : lastDayOfMonth(x.key), { flows }) }));
    const aim = splits[0] ? splits[0].s.aim : { needs: 75, wants: 10, savings: 15 };
    sections.push({ t: 'Your split', h: `<p>Needs, wants and savings as a share of pay each month, against your aim of ${aim.needs} / ${aim.wants} / ${aim.savings}.</p>${table(['Month', 'Pay', 'Needs', 'Wants', 'Savings'], splits.map(({ key, s }) => [MONTHS[Number(key.slice(5)) - 1], m(s.pay, 0), `${m(s.needs, 0)} (${s.pct.needs}%)`, `${m(s.wants, 0)} (${s.pct.wants}%)`, `${m(s.savings, 0)} (${s.pct.savings}%)`]))}` });
    // 5 Budgets
    const buds = live(data.budgets).filter((b) => cat(b.categoryId));
    if (buds.length) {
      sections.push({ t: 'Budgets', h: `<p>Each budget against what you spent, month by month. Months over the limit are marked.</p>${buds.map((b) => {
        const lim = Number(b.limit) || 0;
        const monthly = b.period === 'week' ? round2((lim * 52) / 12) : lim;
        return `<h3>${esc(catName(b.categoryId))} · ${m(monthly, 0)} a month</h3>${table(['Month', 'Spent', 'Left'], byMonth.map((x) => { const sp = x.c[b.categoryId] || 0; return { cells: [MONTHS[Number(x.key.slice(5)) - 1], m(sp), sp > monthly ? `<b>${m(sp - monthly)} over</b>` : m(monthly - sp)], cls: sp > monthly ? 'over' : '' }; }))}`;
      }).join('')}` });
    }
    // 6 Accounts and jars
    const keys = monthKeys(from, to);
    const jarIds = new Set(jars(data).map((a) => a.id));
    sections.push({ t: 'Accounts and jars', h: `<p>The balance of each account at the end of every month. Jars are marked.</p>${table(['Month', ...accs.map((a) => `${a.name}${jarIds.has(a.id) ? ' (jar)' : ''}`)], keys.map((k) => { const d = lastDayOfMonth(k) > to ? to : lastDayOfMonth(k); return [MONTHS[Number(k.slice(5)) - 1], ...accs.map((a) => m(accountBalance(data, a, { flows, homePerUnit, upTo: d }).home))]; }), 'wide')}` });
    // 7 Debts
    const debts = liveRecords(data).filter((r) => (r.type === 'iowe' || r.type === 'owed') && r.date <= to);
    if (debts.length) sections.push({ t: 'Debts', h: `<p>What you owed and were owed, what was paid back and what is still open on ${dmy(to)}.</p>${table(['Who', 'Kind', 'Amount', 'Paid back', 'Left'], debts.map((r) => [esc(r.who || displayName(r, data)), r.type === 'iowe' ? 'You owe' : 'Owed to you', m(r.amount * rateOf(r)), m(paidOf(r) * rateOf(r)), isOpen(r) ? m(leftOf(r) * rateOf(r)) : 'Settled']))}` });
    // 8 Subscriptions
    const subs = subscriptions(data, to);
    if (subs.list.length) sections.push({ t: 'Subscriptions', h: `<p>Every spending repeat except rent and bills, and what it costs a year at today's price: ${m(subs.year)} in all.</p>${table(['Subscription', 'Each time', 'How often', 'A year'], subs.list.map((x) => [esc(x.name || catName(x.categoryId)), m(x.each), esc(x.how), m(x.year)]))}` });
    // 9 Shops and prices
    const shops = shopTotals(data, from, to).slice(0, 10);
    const pw = priceWatch(data, { limit: 8 });
    const disc = round2(liveRecords(data).filter((r) => r.date >= from && r.date <= to).reduce((t, r) => t + discountOf(r), 0));
    if (shops.length || pw.length) sections.push({ t: 'Shops and prices', h: `<p>Where you shopped most, items that cost more than the first time you bought them, and ${m(disc)} saved on discounts.</p>${shops.length ? table(['Place', 'Visits', 'Spent'], shops.map((s) => [esc(s.name), String(s.count), m(s.total)])) : ''}${pw.length ? `<h3>Prices that went up</h3>${table(['Item', 'Then', 'Now', 'Change'], pw.map((x) => [esc(x.name), `${m(x.was)} (${dmy(x.wasDate)})`, m(x.now), `+${m(x.diff)} (${x.pct}%)`]))}` : ''}` });
    // 10 Overseas transfers
    if (abroad.list.length) sections.push({ t: 'Overseas transfers', h: `<p>${abroad.list.length} transfers, ${m(abroad.sent)} sent, ${m(abroad.cost)} lost to fees and exchange rates against the market rate.</p>${table(['Service', 'Transfers', 'Sent', 'Real cost'], abroad.byService.map((x) => [esc(x.service), String(x.count), m(x.sent), `${m(x.cost)} (${x.pct}%)`]))}` });
    // 11 Habits
    const dow = [0, 0, 0, 0, 0, 0, 0];
    flows.forEach((f) => { if (f.count === 'expense' && f.date >= from && f.date <= to && !(f.record && f.record.repeatId)) dow[parseYmd(f.date).getDay()] -= f.home; });
    const names = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'];
    const topD = dow.indexOf(Math.max(...dow));
    sections.push({ t: 'Habits', h: `<p>${noSpend} no-spend days (nothing spent on wants), with a best run of ${best} days in a row. ${names[topD]} cost the most, leaving out repeats like rent.</p>${table(['Day', 'Spent over the year'], dow.map((v, i) => [names[i], m(round2(v))]))}` });
    // The year in the harbour: the same numbers, told by the crew (after the numbers, never instead of them).
    sections.push({ t: 'The year in the harbour', h: `<p>The numbers above, as the crew on Home saw them.</p><p><b>Kai</b> brought in ${m(inc)}. <b>Toru</b> carried the bills first, every time. ${kept >= 0 ? `You kept ${m(kept)}, so the harbour ended the year higher than it started.` : `You overspent by ${m(-kept)}, and <b>Doom</b> came by more than once.`} <b>Raven</b> built the sandcastle ${noSpend} levels in all, one for each no-spend day, with a best run of ${best} days.</p>` });
  }

  // Appendix A: every record.
  let appA = '';
  if (part !== 'analytics') {
    const recs = liveRecords(data).filter((r) => r.date >= from && r.date <= to && r.status !== 'skipped').sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.createdAt || 0) - (b.createdAt || 0)));
    const byM = {};
    recs.forEach((r) => (byM[r.date.slice(0, 7)] = byM[r.date.slice(0, 7)] || []).push(r));
    appA = Object.keys(byM).sort().map((k) => {
      const list = byM[k];
      let sum = 0;
      const rows = [];
      list.forEach((r) => {
        const sign = r.type === 'income' ? 1 : r.type === 'expense' ? -1 : 0;
        const v = round2((Number(r.amount) || 0) * rateOf(r));
        if (r.status !== 'pending' && r.status !== 'scheduled') sum += sign * v;
        const kind = r.type === 'transfer' ? 'Move' : r.type === 'iowe' ? 'I owe' : r.type === 'owed' ? 'Owed to me' : (cat(r.categoryId) || {}).name || '';
        const acc = data.accounts[r.accountId];
        const to2 = r.type === 'transfer' && data.accounts[r.toAccountId] ? ` → ${data.accounts[r.toAccountId].name}` : '';
        rows.push(`<tr><td>${dmy(r.date)}</td><td>${esc(displayName(r, data) || kind)}${r.status === 'pending' ? ' <i>(not paid yet)</i>' : ''}</td><td>${esc(kind)}</td><td>${esc(acc ? acc.name : '')}${esc(to2)}</td><td>${esc(r.shop && r.shop.name ? r.shop.name : '')}</td><td class="r">${sign > 0 ? '+' : sign < 0 ? '−' : ''}${m(v)}${r.currency !== cur ? `<br><span class="g">${fmt(r.amount, { decimals: 2 })} ${esc(r.currency)}</span>` : ''}</td></tr>`);
        if (r.description) rows.push(`<tr class="item"><td></td><td colspan="5">${esc(r.description)}</td></tr>`);
        (r.items || []).forEach((it) => rows.push(`<tr class="item"><td></td><td colspan="4">${esc(it.name)} · ${fmt(it.qty, { decimals: it.qty % 1 ? 2 : 0 })} × ${m(it.price)}</td><td class="r">${m((Number(it.qty) || 0) * (Number(it.price) || 0))}</td></tr>`));
      });
      return `<h3>${MONTHS[Number(k.slice(5)) - 1]} ${k.slice(0, 4)} · ${list.length} records</h3><table class="recs"><thead><tr><th>Date</th><th>Record</th><th>Category</th><th>Account</th><th>Place</th><th class="r">Amount</th></tr></thead><tbody>${rows.join('')}<tr class="sub"><td colspan="5">In − out for ${MONTHS[Number(k.slice(5)) - 1]}</td><td class="r">${sum >= 0 ? '+' : '−'}${m(Math.abs(sum))}</td></tr></tbody></table>`;
    }).join('');
  }
  const appB = `<p><b>Money in</b> and <b>money out</b> count income and spending only. Moves between your own accounts, money into or out of the jars, and lending or borrowing are not counted; paying back a debt shows in Debts. <b>Kept</b> is money in less money out. <b>Needs</b>, <b>wants</b> and <b>savings</b> follow the buckets in Your split; savings is money into the jars (less what came out) plus debt you paid back. A <b>no-spend day</b> is a day with nothing spent on wants; subscriptions that charge by themselves don't count. Amounts in other currencies are shown in ${cur} at the rate saved with each record. <b>Real cost</b> of a transfer abroad is what you sent less what they got at the market rate.</p>`;

  const numbered = sections.map((sct, i) => ({ ...sct, n: i + 1 }));
  const contents = [...numbered.map((sct) => `<li><span>${sct.n}. ${esc(sct.t)}</span></li>`), part !== 'analytics' ? '<li><span>Appendix A. Every record</span></li>' : '', '<li><span>Appendix B. How the figures are worked out</span></li>'].join('');
  const body = [
    `<section class="cover"><div class="brand">BAG</div><h1>Annual report<br>${year}</h1><div class="rule"></div><p>${esc(name || '')}</p><p>All amounts in ${cur}</p><p class="small">${dmy(from)} to ${dmy(to)} ${year}${partial ? ' (the year so far)' : ''} · made ${dmy(now)} ${now.slice(0, 4)}</p></section>`,
    `<section class="page"><h2>Contents</h2><ol class="toc">${contents}</ol></section>`,
    ...numbered.map((sct) => `<section class="page"><div class="kicker">${sct.n}</div><h2>${esc(sct.t)}</h2>${sct.h}</section>`),
    part !== 'analytics' ? `<section class="page"><div class="kicker">Appendix A</div><h2>Every record</h2><p>Every record of the year, month by month, with items and notes underneath in grey.</p>${appA || '<p>No records.</p>'}</section>` : '',
    `<section class="page"><div class="kicker">Appendix B</div><h2>How the figures are worked out</h2>${appB}</section>`,
  ].join('');
  return `<!doctype html><html><head><meta charset="utf-8"><title>Bag annual report ${year}</title><style>
  @page { size: A4; margin: 18mm 16mm; }
  body { font-family: Georgia, 'Times New Roman', serif; color: #1B1E27; font-size: 10.5pt; line-height: 1.45; }
  .cover { height: 250mm; background: linear-gradient(160deg,#0A1838,#163E9A); color: #fff; padding: 40mm 18mm; box-sizing: border-box; page-break-after: always; }
  .cover h1 { font-size: 34pt; line-height: 1.1; margin: 30mm 0 6mm; font-weight: normal; }
  .brand { font-family: Helvetica, Arial, sans-serif; letter-spacing: 3px; font-size: 9pt; }
  .rule { width: 40px; height: 2px; background: #F2C977; margin: 6mm 0; }
  .small { font-size: 9pt; opacity: .8; }
  .page { page-break-before: always; }
  h2 { font-size: 18pt; font-weight: normal; margin: 0 0 4mm; }
  h3 { font-size: 11.5pt; margin: 6mm 0 2mm; }
  .kicker { font-family: Helvetica, Arial, sans-serif; color: #2F5FD0; letter-spacing: 1.5px; font-size: 8.5pt; text-transform: uppercase; }
  table { width: 100%; border-collapse: collapse; margin: 3mm 0 5mm; font-size: 9pt; }
  th { text-align: left; font-family: Helvetica, Arial, sans-serif; font-weight: 600; font-size: 8pt; color: #555; border-bottom: 1px solid #999; padding: 3px 4px; }
  td { border-bottom: .5px solid #E2DFD6; padding: 3px 4px; vertical-align: top; }
  .r { text-align: right; white-space: nowrap; }
  tr.over td { color: #A8323E; }
  tr.item td { color: #8A8F9A; font-size: 8pt; border-bottom: none; padding-top: 0; }
  tr.sub td { font-weight: bold; border-top: 1px solid #999; }
  .g { color: #8A8F9A; font-size: 8pt; }
  .spark { color: #666; font-size: 8pt; }
  figure { margin: 4mm 0; } figcaption { font-size: 8.5pt; color: #666; font-style: italic; }
  .toc { list-style: none; padding-left: 0; } .toc li { margin: 2mm 0; }
  </style></head><body>${body}</body></html>`;
}
