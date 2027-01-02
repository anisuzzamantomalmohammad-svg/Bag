// Reports (2.6): four tabs, each answering one question, with one period bar
// (Week, Month, Year; All time is Year's last step).
// Overview: how did it go? Kept, the money graph, compared with before and
// your average (same days while it's still running), the bars, the whole sum.
// Spending: where did it go? The donut, every category with vs before and
// vs average, which weekdays cost most, tags.
// Budgets: am I on plan? Savings: what have I put away?
import { PriceWatchCard, ShopsCard } from './Shop';
import { SubsCard, YearRecapCard } from './Extras26';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg';

const AnimatedPath = Animated.createAnimatedComponent(Path);
import { useApp } from '../state/store';
import { useNav } from '../nav';
import { Amount, Balance, Bubble, Button, Card, Chip, F, Icon, Row, Seg, Squish, T, useTheme, Press as Pressable } from '../ui/kit';
import { TabTint } from '../ui/parts';
import { Budgets, Goals } from './Plan';
import { CrewPage } from './Crew';
import { alpha, catColor, tint } from '../lib/look';
import { accountBalance, balanceAtMonthEnds, categoryTotals, compareStretch, displayName, itemEffect, itemRecord, live, liveRecords, moneyLines, monthlySeries, openingHome, totalBalance, upcomingUntil, weeklySeries } from '../lib/ledger';
import { MONTHS, addDays, addMonths, fmtDate, fmtShort, lastDayOfMonth, monthLabel, parseYmd, periodOf, today } from '../lib/dates';
import { fmtApprox, round2 } from '../lib/money';
import { jars, monthRecap, savedIn, savedLine, stretchStats } from '../lib/plan';
import { splitOf } from '../lib/split';
import { Appear, Backdrop, Tilt, useShown, useWorldScroll } from '../ui/live';
import { BalloonScene, Bridge, CityScene, JarScene } from '../ui/scenes';
import { abroadSummary } from '../lib/abroad';
import { mixHex } from '../ui/worlds';
import { ReportsStrip, useSceneRun } from '../ui/tabscenes';
import { budgetStatus, incomeExpense } from '../lib/ledger';

const short = (s) => { const d = parseYmd(s); return `${d.getDate()} ${MONTHS[d.getMonth()]}`; };

// The 1st-of-the-month notification opens here: how that month went.
function RecapCard({ month, onClose, onSee }) {
  const app = useApp();
  const th = useTheme();
  const { data, flows, money } = app;
  const x = useMemo(() => monthRecap(data, month, { flows }), [month, flows]);
  const sp = useMemo(() => splitOf(data, `${month}-01`, lastDayOfMonth(month), { flows }), [month, flows]);
  const tile = (label, value, color, bg) => (
    <View style={{ flex: 1, minWidth: '45%', backgroundColor: bg, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 12 }}>
      <T size={12} color={th.muted}>{label}</T>
      <T serif size={22} color={color}>{value}</T>
    </View>
  );
  return (
    <Card style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <T serif size={22} style={{ flex: 1 }}>{monthLabel(month, true)}</T>
        <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" hitSlop={10} style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }}><Icon name="x" size={18} color={th.faint} /></Pressable>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {tile('Cash in', money(x.income, { decimals: 0 }), th.in, alpha(th.in, 0.12))}
        {tile('Cash out', money(x.expense, { decimals: 0 }), th.out, alpha(th.out, 0.12))}
        {tile(x.kept >= 0 ? 'Kept' : 'Overspent', money(x.kept, { decimals: 0, plus: x.kept > 0 }), th.ink, th.soft)}
        {tile('Into the jars', money(x.jars, { decimals: 0, plus: x.jars > 0 }), th.gold, alpha(th.gold, 0.12))}
      </View>
      <View>
        {x.top.map((c, i) => <Row key={c.categoryId} first={i === 0} label={`${i ? 'Then' : 'Biggest'}: ${c.cat ? `${c.cat.emoji} ${c.cat.name}` : 'Other'}`} value={`${money(c.total, { decimals: 0 })} · ${c.pct}%`} chevron={false} />)}
        <Row label="No-spend days" value={`${x.noSpend} of ${x.days}`} chevron={false} />
        <Row label="Everyday spending" value={`≈ ${money(x.everyday, { decimals: 0 })} a day`} chevron={false} />
        {sp.pay > 0 ? <Row label="Your split" sub={`aim ${sp.aim.needs} / ${sp.aim.wants} / ${sp.aim.savings}`} value={`${sp.pct.needs} / ${sp.pct.wants} / ${sp.pct.savings}`} chevron={false} /> : null}
      </View>
      <Button label={`See ${monthLabel(month, true).split(' ')[0]} below`} kind="secondary" onPress={onSee} />
    </Card>
  );
}

export default function Reports({ nonce, seg: startSeg, recap: startRecap, story: openStory }) {
  const app = useApp();
  const nav = useNav();
  const th = useTheme();
  const insets = useSafeAreaInsets();
  const [scrollY, onScroll] = useWorldScroll();
  const { data, flows } = app;
  // Week, month or year; "All time" is the last step of Year.
  const view = data.reportsView === 'weekly' ? 'weekly' : data.reportsView === 'yearly' || data.reportsView === 'cumulative' ? 'yearly' : 'monthly';
  const [sel, setSel] = useState(null);
  const [showIncome, setShowIncome] = useState(false);
  const [tab, setTab] = useState(startSeg || 'overview');
  const [recap, setRecap] = useState(startRecap || null);
  useEffect(() => { if (nonce && startSeg) setTab(startSeg); if (nonce) setRecap(startRecap || null); if (nonce && openStory) setTimeout(() => nav.push('story', { month: openStory }), 300); }, [nonce]);
  const now = today();
  const ws = data.weekStart === 0 ? 0 : data.weekStart || 1;
  const lastMonth = addMonths(`${now.slice(0, 7)}-01`, -1).slice(0, 7);
  // 2.8: the scene strip at the top of each tab, from this month's figures.
  const run = useSceneRun(data);
  const strip = useMemo(() => {
    const ms = periodOf(now, 'month', { weekStart: ws, monthStart: data.monthStartDay || 1 });
    const ie = incomeExpense(data, ms.from, now, flows);
    const kept = round2(ie.income - ie.expense);
    const groc = round2(flows.filter((f) => f.type === 'expense' && f.categoryId === 'groceries' && f.date >= ms.from && f.date <= now).reduce((t, f) => t + Math.abs(f.amount || 0), 0));
    const bud = live(data.budgets || {}).map((b) => ({ b, s: budgetStatus(data, b, { now, flows }) }));
    const overB = bud.filter((x) => x.s && x.s.state === 'over');
    const goal = live(data.goals || {})[0];
    const gAcc = goal ? data.accounts[goal.accountId] : null;
    const gBal = gAcc && !gAcc.deleted ? accountBalance(data, gAcc, { flows, homePerUnit: app.homePerUnit }).home : 0;
    const gPct = goal && goal.target ? Math.max(0, Math.min(100, Math.round((gBal / goal.target) * 100))) : 0;
    const jarTotal = round2(jars(data).reduce((t, a) => t + accountBalance(data, a, { flows, homePerUnit: app.homePerUnit }).home, 0));
    return {
      kept, periodWords: 'this month so far',
      groceryWords: `Groceries ${app.money(groc)} this month`,
      spendWords: `${app.money(ie.expense)} spent this month`,
      overBudget: overB.length > 0,
      budgetWords: bud.length ? (overB.length ? `${overB.map((x) => x.b.name || (data.categories[x.b.categoryId] || {}).name || 'A budget').join(', ')} went over the wall` : `All ${bud.length} budgets holding`) : 'No budgets set yet',
      goalPct: gPct, goalWords: goal ? `${goal.name} ${gPct}% of ${app.money(goal.target, { decimals: 0 })}` : '',
      jarWords: `${app.money(jarTotal)} in your jars`,
    };
  }, [flows, data.budgets, data.goals, data.accounts, now]);

  const first = useMemo(() => {
    let min = now;
    liveRecords(data).forEach((r) => { if (r.date < min) min = r.date; });
    Object.values(data.accounts || {}).forEach((a) => { if (a && !a.deleted && a.openingDate && a.openingDate < min) min = a.openingDate; });
    return min;
  }, [data.records, data.accounts]);

  const series = useMemo(() => {
    if (view === 'weekly') {
      return weeklySeries(data, 8, { now, weekStart: ws, flows }).filter((w) => w.to >= first).map((w) => ({ ...w, key: w.from, label: short(w.from), title: `Week of ${fmtShort(w.from)}`, partial: w.current }));
    }
    if (view === 'yearly') {
      const months = monthlySeries(data, `${first.slice(0, 7)}-01`, now, flows);
      const years = {};
      months.forEach((m) => {
        const y = m.key.slice(0, 4);
        const x = years[y] || (years[y] = { key: y, from: `${y}-01-01` < first ? first : `${y}-01-01`, to: `${y}-12-31`, income: 0, expense: 0, label: y, title: y, partial: `${y}-12-31` > now });
        x.income = round2(x.income + m.income);
        x.expense = round2(x.expense + m.expense);
      });
      const list = Object.values(years);
      const all = { key: 'all', all: true, from: first, to: now, label: 'All', title: `All time, since ${fmtShort(first)}`, income: round2(list.reduce((t, y) => t + y.income, 0)), expense: round2(list.reduce((t, y) => t + y.expense, 0)), partial: false };
      return [...list, all];
    }
    const sixAgo = addMonths(`${now.slice(0, 7)}-01`, -5);
    const from = sixAgo > first ? sixAgo : `${first.slice(0, 7)}-01`;
    return monthlySeries(data, from, now, flows).map((m) => ({ ...m, label: monthLabel(m.key), title: monthLabel(m.key, true) }));
  }, [view, flows, first, ws]);

  // From the recap card: jump to that month.
  const [pick, setPick] = useState(null);
  useEffect(() => {
    if (!pick || view !== 'monthly') return;
    const i = series.findIndex((p) => p.key === pick);
    if (i >= 0) setSel(i);
    setPick(null);
  }, [pick, view, series]);
  // Year opens on this year, not on All time.
  const lastIdx = view === 'yearly' ? Math.max(0, series.length - 2) : series.length - 1;
  const idx = sel !== null && sel < series.length ? sel : lastIdx;
  const point = series[idx] || { income: 0, expense: 0, from: now, to: now };
  const allTime = !!point.all;
  const pFrom = allTime ? null : point.from;
  const pTo = point.to > now ? now : point.to;
  const net = round2(point.income - point.expense);
  const secNet = app.second(net, 'reports');
  const unit = view === 'weekly' ? 'week' : view === 'yearly' ? 'year' : 'month';

  // The whole sum for this point. Every line adds up to the next.
  const sum = useMemo(() => {
    const opts = { flows, homePerUnit: app.homePerUnit };
    const accs = live(data.accounts);
    const opensBy = (d) => round2(accs.reduce((t, a) => (!a.openingDate || a.openingDate <= d ? t + openingHome(a) : t), 0));
    const start = allTime ? opensBy(pTo) : round2(totalBalance(data, { ...opts, upTo: addDays(pFrom, -1) }));
    const openingIn = allTime ? 0 : round2(accs.reduce((t, a) => (a.openingDate && a.openingDate >= pFrom && a.openingDate <= pTo ? t + openingHome(a) : t), 0));
    const end = round2(totalBalance(data, { ...opts, upTo: pTo }));
    const other = round2(end - start - openingIn - point.income + point.expense);
    const current = pTo >= now;
    let ahead = null;
    if (current && !allTime) {
      const until = view === 'yearly' ? `${now.slice(0, 4)}-12-31` : periodOf(now, view === 'weekly' ? 'week' : 'month', { weekStart: ws, monthStart: data.monthStartDay || 1 }).to;
      const up = upcomingUntil(data, until, now);
      ahead = { until, total: up.total, after: round2(end + up.total) };
    }
    return { start, openingIn, end, other, current, ahead };
  }, [view, pFrom, pTo, allTime, flows, data.records, data.repeats, data.accounts]);
  const firstMonth = MONTHS[parseYmd(first).getMonth()];
  const startLabel = allTime ? `Started with (${firstMonth} ${first.slice(0, 4)})` : sum.current ? `Started the ${unit} with` : `On ${fmtShort(pFrom)}`;
  const untilWord = sum.ahead ? (view === 'weekly' ? fmtDate(sum.ahead.until, { weekday: true, long: true, year: false }).split(' ')[0] : fmtShort(sum.ahead.until)) : '';

  const totals = useMemo(() => {
    const full = series.filter((x) => !x.partial && !x.all && x.to >= first);
    const avgExp = full.length ? full.reduce((s, x) => s + x.expense, 0) / full.length : 0;
    return { avgExp: round2(avgExp), n: full.length };
  }, [series]);

  const cats = useMemo(() => categoryTotals(data, pFrom, pTo, showIncome ? 'income' : 'expense', flows), [pFrom, pTo, flows, showIncome]);
  // More or less than the stretch before, and than your average. While a
  // month or week is still running, each one counts the same days.
  const cmpOf = (kind) => (view === 'yearly' || !pFrom ? null : compareStretch(data, pFrom, pTo, kind, { flows }));
  const cmp = useMemo(() => cmpOf(showIncome ? 'income' : 'expense'), [pFrom, pTo, flows, showIncome, view]);
  const cmpOut = useMemo(() => cmpOf('expense'), [pFrom, pTo, flows, view]);
  const cmpIn = useMemo(() => cmpOf('income'), [pFrom, pTo, flows, view]);
  const prevCats = cmp ? cmp.prevCats : null;
  const cmpName = cmp ? (view === 'weekly' ? 'last week' : monthLabel(cmp.prev.from.slice(0, 7)).split(' ')[0]) : '';
  const diffText = (d, small) => (Math.abs(d) < 1 ? 'same' : `${d > 0 ? '▲' : '▼'} ${app.money(Math.abs(d), { decimals: 0 })}${small ? '' : d > 0 ? ' more' : ' less'}`);
  const diffColor = (d) => (Math.abs(d) < 1 ? th.faint : (d > 0) !== showIncome ? th.out : th.in);
  const catSumAll = round2(cats.reduce((t, c) => t + c.total, 0));
  const catSum = catSumAll || 1;
  // Tags on the records in this stretch.
  const tagList = useMemo(() => {
    const m = {};
    flows.forEach((f) => {
      if (!f.count || (pFrom && f.date < pFrom) || f.date > pTo) return;
      ((f.record && f.record.tags) || []).forEach((t) => {
        const x = m[t] || (m[t] = { tag: t, total: 0, ids: new Set() });
        x.total += f.home;
        x.ids.add(f.record.id);
      });
    });
    return Object.values(m).map((x) => ({ tag: x.tag, total: round2(x.total), count: x.ids.size })).sort((a, b) => Math.abs(b.total) - Math.abs(a.total));
  }, [flows, pFrom, pTo]);
  // Which days of the week cost the most, over the last 8 weeks.
  const weekdays = useMemo(() => {
    const from = addDays(now, -55);
    const tot = [0, 0, 0, 0, 0, 0, 0];
    flows.forEach((f) => { if (f.count === 'expense' && f.date >= from && f.date <= now && !(f.record && f.record.repeatId) && !f.payment) tot[parseYmd(f.date).getDay()] += -f.home; });
    const avg = tot.map((v) => round2(v / 8));
    return avg.some((v) => v > 0) ? avg : null;
  }, [flows]);
  const stats = useMemo(() => (allTime ? null : stretchStats(data, pFrom, pTo, { flows })), [pFrom, pTo, flows, allTime]);
  const splitNow = useMemo(() => (allTime || !pFrom ? null : splitOf(data, pFrom, pTo, { flows })), [pFrom, pTo, flows, allTime, data.split, data.payCats, data.categories]);

  const balances = useMemo(() => (allTime ? balanceAtMonthEnds(data, `${first.slice(0, 7)}-01`, now, { flows, homePerUnit: app.homePerUnit }) : []), [allTime, flows]);

  // 2.7: the spending city, one building per day of a week or month.
  const cityDays = useMemo(() => {
    if (allTime || view === 'yearly' || !pFrom) return null;
    const end = point.to;
    const byDay = {};
    flows.forEach((f) => {
      if (f.count !== 'expense' || f.date < pFrom || f.date > pTo) return;
      const x = byDay[f.date] || (byDay[f.date] = { v: 0, n: 0 });
      x.v -= f.home;
      x.n += 1;
    });
    const bills = {};
    if (end > now) upcomingUntil(data, end, now).items.forEach((it) => { const e = itemEffect(it); if (e < 0 && it.date > now) (bills[it.date] = bills[it.date] || []).push({ name: displayName(itemRecord(it), data) || 'Bill', amount: -e }); });
    const days = [];
    for (let d = pFrom; d <= end; d = addDays(d, 1)) {
      const fut = d > now;
      const b = bills[d] || [];
      days.push({ date: d, v: round2(fut ? b.reduce((t, x) => t + x.amount, 0) : (byDay[d] || {}).v || 0), n: fut ? 0 : (byDay[d] || {}).n || 0, future: fut, today: d === now, bills: b, label: view === 'weekly' ? ['S', 'M', 'T', 'W', 'T', 'F', 'S'][parseYmd(d).getDay()] + parseYmd(d).getDate() : String(parseYmd(d).getDate()) });
      if (days.length > 31) break;
    }
    const past = days.filter((x) => !x.future);
    const avg = past.length ? round2(past.reduce((t, x) => t + x.v, 0) / past.length) : 0;
    return { days, avg, over: past.filter((x) => x.v > avg).length };
  }, [allTime, view, pFrom, pTo, point.to, flows, data.repeats, data.records]);

  const setView = (v) => { setSel(null); app.update({ reportsView: v }); };
  // The gold savings curve under the two lines, only once the jars have been used.
  const savedPts = useMemo(() => {
    const ids = new Set(jars(data).map((a) => a.id));
    if (!ids.size || !flows.some((f) => ids.has(f.accountId))) return null;
    const from = allTime ? first : pFrom;
    const to = allTime ? now : pTo;
    const pts = savedLine(data, { from, now: to, flows });
    return { pts, saved: savedIn(data, from, to, flows), now: pts.length ? pts[pts.length - 1].v : 0 };
  }, [allTime, pFrom, pTo, flows, first]);
  const lines = useMemo(() => (allTime
    ? moneyLines(data, { flows, from: first, to: now, carried: 0 })
    : moneyLines(data, { flows, from: pFrom, to: pTo, carried: sum.start })), [allTime, pFrom, pTo, flows, sum.start, first, data.accounts]);

  // Donut: the 5 biggest, then the rest as Other.
  const slices = useMemo(() => {
    // Untracked always gets its own slice, so you can see how much slipped by.
    const unK = showIncome ? 'untracked-in' : 'untracked';
    const un = cats.findIndex((c) => c.categoryId === unK);
    const order = un >= 5 ? [...cats.slice(0, 4), cats[un], ...cats.slice(4).filter((c) => c.categoryId !== unK)] : cats;
    const top = order.slice(0, 5).map((c) => { const cat = data.categories[c.categoryId]; return { key: c.categoryId, name: cat && !cat.deleted ? cat.name : 'No category', emoji: cat && !cat.deleted ? cat.emoji : '🏷️', color: showIncome && !cat ? th.in : catColor(cat), total: c.total }; });
    const rest = order.slice(5);
    if (rest.length) top.push({ key: 'other', name: `Other (${rest.length})`, emoji: '🏷️', color: th.faint2, total: round2(rest.reduce((t, c) => t + c.total, 0)), names: rest.map((c) => (data.categories[c.categoryId] || {}).name || 'No category').join(', ') });
    return top;
  }, [cats, showIncome, th, data.categories]);

  const periodBar = (
    <>
      <Seg small items={[{ id: 'weekly', label: 'Week' }, { id: 'monthly', label: 'Month' }, { id: 'yearly', label: 'Year' }]} value={view} onChange={setView} />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: -4 }}>
        <StepBtn icon="chevron-left" label="Earlier" disabled={idx <= 0} onPress={() => setSel(idx - 1)} />
        <T size={13.5} weight="semi" style={{ minWidth: 170, textAlign: 'center' }}>{point.title}{point.partial ? ' (so far)' : ''}</T>
        <StepBtn icon="chevron-right" label="Later" disabled={idx >= series.length - 1} onPress={() => setSel(idx + 1)} />
      </View>
    </>
  );
  const head = (t) => <T size={11} weight="semi" color={th.faint} style={{ letterSpacing: 1.4, marginTop: 4 }}>{t}</T>;

  // Overview: how the period went.
  // 2.7: what you kept as a balloon. Sandbags are the two biggest spends.
  const outCats = useMemo(() => categoryTotals(data, pFrom, pTo, 'expense', flows).slice(0, 2), [pFrom, pTo, flows]);
  const balloonOthers = useMemo(() => {
    const out = [];
    const prev = idx > 0 ? series[idx - 1] : null;
    if (prev && !prev.all) out.push({ v: round2(prev.income - prev.expense), label: `${prev.label.split(' ')[0]} ${app.money(round2(prev.income - prev.expense), { decimals: 0, plus: prev.income > prev.expense })}` });
    const full = series.filter((x) => !x.partial && !x.all && x.key !== point.key);
    if (full.length > 1) { const a = round2(full.reduce((t, x) => t + x.income - x.expense, 0) / full.length); out.push({ v: a, label: `avg ${app.money(a, { decimals: 0, plus: a > 0 })}` }); }
    return out;
  }, [series, idx, app.money]);
  const keptCard = (
    <Appear>
      <Card style={{ alignItems: 'center', gap: 2 }}>
        <T size={11} weight="semi" color={th.faint} style={{ letterSpacing: 1.4 }}>{net >= 0 ? `KEPT THIS ${unit.toUpperCase()}` : `OVERSPENT THIS ${unit.toUpperCase()}`}</T>
        <T serif size={36} color={net >= 0 ? th.in : th.out}>{app.money(net, { plus: net > 0 })}</T>
        <View style={{ alignSelf: 'stretch', marginTop: 6 }}>
          <BalloonScene kept={net} others={balloonOthers} bags={outCats.map((c) => app.money(c.total, { decimals: 0 }))} money={app.money} />
        </View>
        {outCats.length ? <T size={12} color={th.faint} center style={{ marginTop: 4 }}>Sandbags: {outCats.map((c) => (data.categories[c.categoryId] || {}).name || 'Other').join(' and ')}</T> : null}
        <T size={12} color={th.faint} center>in − out{savedPts && savedPts.saved ? ` · ${app.money(savedPts.saved, { decimals: 0 })} also went into the jars` : ''}{!allTime && sum.start ? ` · carried in ${app.money(sum.start, { decimals: 0 })}` : ''}</T>
      </Card>
    </Appear>
  );
  const cmpRow = (label, value, c, color) => {
    if (!c) return null;
    const vals = [[value, null], [c.prevTotal, null], c.count > 1 ? [c.avgTotal, null] : null];
    const d1 = round2(value - c.prevTotal);
    const d2 = c.count > 1 ? round2(value - c.avgTotal) : null;
    const good = (d) => (label === 'Cash out' ? d < 0 : d > 0);
    const dc = (d) => (Math.abs(d) < 1 ? th.faint : good(d) ? th.in : th.out);
    if (!value && !c.prevTotal && !c.avgTotal) return null;
    return (
      <View key={label} style={{ gap: 6, paddingTop: 10, borderTopWidth: 1, borderTopColor: th.line }}>
        <T size={13.5} weight="semi">{label}</T>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {vals.map((x, i) => (x ? (
            <View key={i} style={{ flex: 1, alignItems: 'center', paddingVertical: 7, borderRadius: 10, backgroundColor: i === 0 ? alpha(color, 0.14) : th.soft, borderWidth: i === 0 ? 1 : 0, borderColor: alpha(color, 0.35) }}>
              <T serif size={16}>{app.money(x[0], { decimals: 0 })}</T>
              {i === 1 ? <T size={10.5} color={th.faint}> </T> : <T size={10.5} color={i === 0 ? dc(d1) : dc(d2)}>{i === 0 ? diffText(d1) : diffText(d2)}</T>}
            </View>
          ) : null))}
        </View>
      </View>
    );
  };
  const compared = cmpOut || cmpIn ? (
    <Card style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row' }}>
        {[point.partial ? `${point.title.split(' ')[0]} so far` : point.title.split(' ')[0], cmpName || 'Before', (cmpOut || cmpIn).count > 1 ? 'Your average' : null].filter(Boolean).map((l) => <T key={l} size={11.5} color={th.faint} center style={{ flex: 1 }}>{l}</T>)}
      </View>
      {cmpRow('Cash out', point.expense, cmpOut, th.out)}
      {cmpRow('Cash in', point.income, cmpIn, th.in)}
      {point.partial ? <T size={11.5} color={th.faint}>Each column counts the same {stats ? stats.days : ''} days, so the comparison is fair.</T> : null}
    </Card>
  ) : null;
  const bars = series.filter((x) => !x.all);
  const barMax = Math.max(1, ...bars.map((x) => Math.max(x.income, x.expense)));
  const trend = bars.length > 1 ? (
    <Card style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <T size={12} color={th.faint}><T size={12} color={th.in}>■</T> In  <T size={12} color={th.out}>■</T> Out</T>
        <T size={12} color={th.faint}>{view === 'weekly' ? `last ${bars.length} weeks` : view === 'yearly' ? 'by year' : `last ${bars.length} months`}</T>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 110, gap: 6 }}>
        {bars.map((x, i) => {
          const on = i === idx;
          return (
            <Pressable key={x.key} onPress={() => setSel(i)} accessibilityRole="button" accessibilityLabel={`${x.title}: in ${app.money(x.income, { decimals: 0 })}, out ${app.money(x.expense, { decimals: 0 })}`} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 2, height: 90 }}>
                <View style={{ width: 9, height: Math.max(2, (x.income / barMax) * 90), borderRadius: 3, backgroundColor: th.in, opacity: on ? 1 : 0.5 }} />
                <View style={{ width: 9, height: Math.max(2, (x.expense / barMax) * 90), borderRadius: 3, backgroundColor: th.out, opacity: on ? 1 : 0.5 }} />
              </View>
              <T size={10} color={on ? th.ink : th.faint} weight={on ? 'semi' : 'regular'} numberOfLines={1}>{x.label.split(' ')[0]}</T>
            </Pressable>
          );
        })}
      </View>
    </Card>
  ) : null;
  const oneLine = (
    <Card onPress={() => nav.openSheet('info', {
      title: `${point.title}${point.partial ? ' (so far)' : ''}`,
      rows: [
        { label: startLabel, value: app.money(sum.start) },
        sum.openingIn ? { label: 'Opening balance (not cash in)', value: app.money(sum.openingIn), tone: 'muted' } : null,
        { label: 'Cash in', value: app.money(point.income, { plus: true }), tone: 'in' },
        { label: 'Cash out', value: app.money(-point.expense), tone: 'out' },
        sum.other ? { label: 'Lent, borrowed, paid back (not counted)', value: app.money(sum.other, { plus: sum.other > 0 }), tone: 'muted' } : null,
        { label: sum.current ? 'You have now' : `On ${fmtShort(pTo)}`, value: app.money(sum.end), bold: true },
        sum.ahead ? { label: `Upcoming by ${untilWord}`, value: app.money(sum.ahead.total, { plus: sum.ahead.total > 0 }), tone: 'warn' } : null,
        sum.ahead ? { label: `You'll have on ${untilWord}`, value: app.money(sum.ahead.after), bold: true } : null,
        !allTime && totals.n > 1 ? { label: 'Average cash out', value: `${app.money(totals.avgExp)} a ${unit}`, tone: 'muted' } : null,
        secNet ? { label: `Saved in ${secNet.currency}`, value: `≈ ${fmtApprox(secNet.amount, secNet.currency)}`, tone: 'muted' } : null,
      ],
    })} style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <T size={13} color={th.muted}>{allTime ? fmtShort(first) : fmtShort(pFrom)}</T>
        <T size={14} weight="semi">{app.money(sum.start)}</T>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 14 }}>
        <T size={13} color={th.in}>{app.money(point.income, { plus: true })} in</T>
        <T size={13} color={th.out}>{app.money(-point.expense)} out</T>
      </View>
      {sum.openingIn || sum.other ? (
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 14, flexWrap: 'wrap' }}>
          {sum.openingIn ? <T size={12} color={th.muted}>{app.money(sum.openingIn, { plus: true })} opening balances</T> : null}
          {sum.other ? <T size={12} color={th.muted}>{app.money(sum.other, { plus: sum.other > 0 })} lent / paid back</T> : null}
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <T size={13} color={th.muted}>{sum.current ? 'Now' : fmtShort(pTo)}</T>
        <T size={14} weight="semi">{app.money(sum.end)}</T>
      </View>
    </Card>
  );
  const statsCard = stats ? (
    <Card pad={0} style={{ paddingHorizontal: 16 }}>
      <Row first label="No-spend days" sub="Nothing spent on wants" value={`${stats.noSpend} of ${stats.days}`} chevron={false} minHeight={46} />
      <Row label="Everyday spending" sub="Leaves out repeats like rent" value={`≈ ${app.money(stats.everyday, { decimals: 0 })} a day`} chevron={false} minHeight={46} />
      {splitNow && splitNow.pay > 0 ? <Row label="Your split" sub={`needs / wants / saved, aim ${splitNow.aim.needs}/${splitNow.aim.wants}/${splitNow.aim.savings}`} value={`${splitNow.pct.needs} / ${splitNow.pct.wants} / ${splitNow.pct.savings}`} onPress={() => setTab('budgets')} minHeight={46} /> : null}
    </Card>
  ) : null;

  return (
    <View style={{ flex: 1, backgroundColor: th.bg }}>
      <TabTint tab="Reports" />
      <Backdrop still scroll={scrollY} world={tab === 'spending' ? 'city' : tab === 'budgets' ? 'harbour' : tab === 'savings' || tab === 'goals' ? 'alps' : 'sunset'} />
      <View style={{ paddingLeft: 20, paddingRight: 16, paddingTop: insets.top + 10, paddingBottom: 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <T size={28} serif>Reports</T>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {[['savings', '🫙', 'Savings'], ['crew', '🐢', 'Crew']].map(([id, e, lab]) => {
            const on = tab === id || (id === 'savings' && tab === 'goals');
            return (
              <Squish key={id} onPress={() => setTab(id)} accessibilityLabel={lab} style={{ alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10, height: 44, borderRadius: 14, backgroundColor: on ? alpha(th.gold || '#F2C977', 0.28) : th.card, borderWidth: 1, borderColor: on ? (th.gold || '#F2C977') : th.line }}>
                <T size={15}>{e}</T>
                <T size={10.5} weight="semi" color={on ? th.ink : th.muted}>{lab}</T>
              </Squish>
            );
          })}
        </View>
      </View>
      <ScrollView onScroll={onScroll} scrollEventThrottle={16} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 120 + insets.bottom, gap: 14 }}>
        <View style={{ marginHorizontal: -20, marginTop: -6 }}><ReportsStrip w={run.w} fps={run.fps} on={run.on} now={now} tab={tab} info={strip} money={app.money} /></View>
        <Seg items={[{ id: 'overview', label: 'Overview' }, { id: 'spending', label: 'Spending' }, { id: 'budgets', label: 'Budgets' }]} value={tab} onChange={setTab} />
        {tab === 'crew' ? <CrewPage /> : tab === 'budgets' ? <Budgets /> : tab === 'goals' || tab === 'savings' ? <><SavingsReport /><Goals /></> : tab === 'overview' ? (
          <>
            {/* 2.7: last month's story and the year report. */}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Card onPress={() => nav.push('story', { month: lastMonth })} pad={12} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Icon name="play-circle" size={22} color={th.ink} />
                <View style={{ flex: 1 }}><T size={13.5} weight="semi" numberOfLines={1}>{monthLabel(lastMonth, true).split(' ')[0]} story</T><T size={11.5} color={th.faint}>6 screens</T></View>
              </Card>
              <Card onPress={() => nav.push('yearpdf', {})} pad={12} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Icon name="file-text" size={22} color={th.ink} />
                <View style={{ flex: 1 }}><T size={13.5} weight="semi" numberOfLines={1}>Year report</T><T size={11.5} color={th.faint}>PDF, every record</T></View>
              </Card>
            </View>
            <YearRecapCard />
            {recap ? <RecapCard month={recap} onClose={() => setRecap(null)} onSee={() => { setPick(recap); setRecap(null); if (view !== 'monthly') setView('monthly'); }} /> : null}
            {periodBar}
            {keptCard}
            <Appear delay={60}><Tilt depth={0.6}><View style={{ backgroundColor: th.card, borderRadius: 18, padding: 12, borderWidth: StyleSheet.hairlineWidth, borderColor: th.line }}><MoneyGraph saved={savedPts} lines={lines} word={view === 'weekly' ? 'this week' : view === 'yearly' ? (allTime ? `since ${fmtShort(first)}` : 'this year') : 'this month'} total={allTime} money={app.money} motion={!data.reduceMotion} /></View></Tilt></Appear>
            {compared ? <>{head('COMPARED')}{compared}</> : null}
            {trend}
            {head(`THE ${allTime ? 'WHOLE TIME' : unit.toUpperCase()} IN ONE LINE`)}
            {oneLine}
            {statsCard}
            <YearStars />
            {allTime && balances.length ? (
              <Card pad={0} style={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: 4 }}>
                <T size={16} weight="semi" style={{ marginBottom: 4 }}>Balance at the end of each month</T>
                {balances.slice().reverse().map((b, i) => (
                  <Row key={b.key} first={i === 0} minHeight={46} label={b.current ? `${monthLabel(b.key, true)} (today)` : monthLabel(b.key, true)} value={<Balance value={b.balance} size={15} />}
                    onPress={() => nav.setTab('Records', { from: `${b.key}-01`, to: lastDayOfMonth(b.key) })} />
                ))}
              </Card>
            ) : null}
          </>
        ) : (
          <>
            {periodBar}
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <Chip label="Cash out" on={!showIncome} onPress={() => setShowIncome(false)} />
              <Chip label="Cash in" on={showIncome} onPress={() => setShowIncome(true)} />
            </View>
            {!showIncome && cityDays ? (
              <Appear delay={30}>
                <Card style={{ gap: 6 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
                    <T size={11} weight="semi" color={th.faint} style={{ letterSpacing: 1.4 }}>EACH DAY</T>
                    <T size={12} color={th.faint}>{cityDays.over} {cityDays.over === 1 ? 'day' : 'days'} over your {app.money(cityDays.avg, { decimals: 0 })} a day</T>
                  </View>
                  <CityScene days={cityDays.days} avg={cityDays.avg} money={app.money} onDay={(d) => nav.openSheet('info', { title: fmtDate(d.date, { weekday: true, long: true, year: false }), rows: d.future ? (d.bills.length ? d.bills.map((b) => ({ label: b.name, value: app.money(-b.amount), tone: 'out' })) : [{ label: 'Nothing due', dim: true }]) : [{ label: 'Spent', value: app.money(-d.v), tone: 'out', bold: true }, { label: 'Spends', value: String(d.n) }], buttons: d.future ? null : [{ label: 'See the records', kind: 'secondary', onPress: () => nav.setTab('Records', { from: d.date, to: d.date }) }] })} />
                  <T size={11.5} color={th.faint}>Pink days went over your average. Dashed outlines are bills still to come. Tap a building for its day.</T>
                </Card>
              </Appear>
            ) : null}
            {slices.length ? <Appear delay={60}><Donut prev={prevCats} up={!showIncome} slices={slices} label={showIncome ? 'CASH IN' : 'CASH OUT'} money={app.money} onOpen={(k) => k !== 'other' && k !== 'none' && nav.push('category', { id: k, from: pFrom, to: pTo })} /></Appear>
              : <T size={14} color={th.faint}>{showIncome ? 'No cash in' : 'No cash out'} {allTime ? 'yet' : 'in this period'}</T>}
            {cats.length ? (
              <>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  {head('CATEGORIES')}
                  {cmp ? <T size={11.5} color={th.faint}>vs {cmpName}{cmp.count > 1 ? ' / vs avg' : ''}</T> : null}
                </View>
                <Card pad={0} style={{ paddingHorizontal: 14 }}>
                  {cats.map((c, i) => {
                    const cat = data.categories[c.categoryId];
                    const col = showIncome && !cat ? th.in : catColor(cat);
                    const pct = Math.round((c.total / catSum) * 100);
                    const before = prevCats ? prevCats[c.categoryId] : undefined;
                    const diff = before === undefined ? null : round2(c.total - before);
                    const avg = cmp && cmp.count > 1 ? cmp.avgCats[c.categoryId] : undefined;
                    const vsAvg = avg === undefined ? null : round2(c.total - avg);
                    const name = cat && !cat.deleted ? cat.name : 'No category';
                    return (
                      <Pressable key={c.categoryId} onPress={() => cat && !cat.deleted && nav.push('category', { id: c.categoryId, from: pFrom, to: pTo })} accessibilityRole="button" accessibilityLabel={`${name}, ${app.money(c.total)}, ${pct}%`}
                        style={{ paddingVertical: 10, gap: 6, borderTopWidth: i ? 1 : 0, borderTopColor: th.line }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                          <Bubble emoji={cat && !cat.deleted ? cat.emoji : '🏷️'} color={col} size={38} />
                          <View style={{ flex: 1 }}>
                            <T size={14.5} weight="medium" numberOfLines={1}>{name}</T>
                            <T size={12} color={th.faint}>{c.count ? `${c.count} ${c.count === 1 ? 'record' : 'records'} · ` : ''}{pct}%</T>
                          </View>
                          <View style={{ alignItems: 'flex-end' }}>
                            <T size={14.5} weight="semi">{app.money(c.total)}</T>
                            {prevCats ? (
                              <T size={11.5} color={th.faint}>
                                {diff === null ? 'new' : <T size={11.5} color={diffColor(diff)}>{diffText(diff, true)}</T>}
                                {cmp && cmp.count > 1 ? ' / ' : ''}
                                {cmp && cmp.count > 1 ? (vsAvg === null ? 'new' : <T size={11.5} color={diffColor(vsAvg)}>{diffText(vsAvg, true)}</T>) : null}
                              </T>
                            ) : null}
                          </View>
                        </View>
                        <View style={{ height: 4, borderRadius: 2, backgroundColor: alpha(col, 0.15), overflow: 'hidden', marginLeft: 50 }}><View style={{ width: `${Math.max(pct, 1)}%`, height: '100%', backgroundColor: col }} /></View>
                      </Pressable>
                    );
                  })}
                </Card>
              </>
            ) : null}
            {!showIncome && weekdays ? (
              <>
                {head('WHEN YOU SPEND')}
                <Card style={{ gap: 8 }}>
                  {(() => {
                    const order = ws === 0 ? [0, 1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5, 6, 0];
                    const mx = Math.max(1, ...weekdays);
                    const top = order.reduce((b, d) => (weekdays[d] > weekdays[b] ? d : b), order[0]);
                    const wk = order.filter((d) => d !== 0 && d !== 6);
                    const wkAvg = round2(wk.reduce((t, d) => t + weekdays[d], 0) / wk.length);
                    return (
                      <>
                        <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 80, gap: 8 }}>
                          {order.map((d) => (
                            <View key={d} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
                              <View style={{ width: '70%', height: Math.max(3, (weekdays[d] / mx) * 62), borderRadius: 5, backgroundColor: d === top ? th.out : alpha(th.lineA || th.ink, 0.55) }} />
                              <T size={10.5} color={th.faint}>{'SMTWTFS'[d]}</T>
                            </View>
                          ))}
                        </View>
                        <T size={13}>{['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'][top]} cost you <T size={13} weight="bold">{app.money(weekdays[top], { decimals: 0 })}</T> on average. Weekdays <T size={13} weight="bold">{app.money(wkAvg, { decimals: 0 })}</T>.</T>
                        <T size={11.5} color={th.faint}>Last 8 weeks, leaving out repeats like rent.</T>
                      </>
                    );
                  })()}
                </Card>
              </>
            ) : null}
            {tagList.length ? (
              <>
                {head('TAGS')}
                <Card pad={0} style={{ paddingHorizontal: 16 }}>
                  {tagList.slice(0, 6).map((x, i) => (
                    <Row key={x.tag} first={i === 0} left={<View style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: th.soft, alignItems: 'center', justifyContent: 'center' }}><T size={15} color={th.muted}>#</T></View>}
                      label={x.tag} sub={`${x.count} ${x.count === 1 ? 'record' : 'records'}`} value={<Amount value={x.total} kind={x.total < 0 ? 'out' : 'in'} size={14} />} chevron={false}
                      onPress={() => nav.setTab('Records', { q: `#${x.tag}`, from: pFrom, to: pTo })} />
                  ))}
                </Card>
              </>
            ) : null}
            {!showIncome ? <SubsCard /> : null}
            {!showIncome ? <AbroadCard from={pFrom} to={pTo} /> : null}
            {!showIncome ? <PriceWatchCard /> : null}
            {!showIncome ? <ShopsCard from={pFrom || '0000-00-00'} to={pTo} /> : null}
          </>
        )}
      </ScrollView>
    </View>
  );
}

function StepBtn({ icon, label, disabled, onPress }) {
  const th = useTheme();
  return (
    <Pressable onPress={disabled ? undefined : onPress} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} hitSlop={8} style={{ width: 32, height: 32, borderRadius: 11, backgroundColor: th.soft, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.35 : 1 }}>
      <Icon name={icon} size={16} color={th.muted} />
    </Pressable>
  );
}

// Money in and money out, both climbing. The gap between them is what you
// have. Tap the graph for the gap and the day spending caught up, if it did.
function MoneyGraph({ lines, word, total, money, motion, saved }) {
  const th = useTheme();
  const [w, setW] = useState(0);
  const [open, setOpen] = useState(false);
  const draw = useRef(new Animated.Value(0)).current;
  const H = 160;
  const g = useMemo(() => {
    if (!w || !lines.pts.length) return null;
    const pl = 10, pr = 10, top = 22, bot = 22;
    const n = Math.max(1, lines.pts.length - 1);
    const hi = Math.max(1, ...lines.pts.map((p) => Math.max(p.in, p.out)), ...(saved ? saved.pts.map((p) => p.v) : [])) * 1.08;
    const x = (i) => pl + (i / n) * (w - pl - pr);
    const y = (v) => top + ((hi - v) / hi) * (H - top - bot);
    // Steps: money moves on a day, then stays flat until the next one.
    const path = (k) => lines.pts.map((p, i) => (i ? `L${x(i).toFixed(1)} ${y(lines.pts[i - 1][k]).toFixed(1)} L${x(i).toFixed(1)} ${y(p[k]).toFixed(1)}` : `M${x(0).toFixed(1)} ${y(p[k]).toFixed(1)}`)).join(' ');
    const area = (k) => `${path(k)} L${x(n).toFixed(1)} ${y(0).toFixed(1)} L${x(0).toFixed(1)} ${y(0).toFixed(1)} Z`;
    const crossI = lines.cross ? lines.pts.findIndex((p) => p.date === lines.cross) : -1;
    // Gold: what's in the jars over the same days, on the SAME scale as the
    // two lines (400 looks like 400), in steps like them.
    let gold = null;
    if (saved && saved.pts.length > 1) {
      const sp = saved.pts;
      const gx = (i) => pl + (i / (sp.length - 1)) * (w - pl - pr);
      const gy = (v) => y(Math.max(0, v));
      let d = `M${gx(0).toFixed(1)} ${gy(sp[0].v).toFixed(1)}`;
      for (let i = 1; i < sp.length; i++) d += ` L${gx(i).toFixed(1)} ${gy(sp[i - 1].v).toFixed(1)} L${gx(i).toFixed(1)} ${gy(sp[i].v).toFixed(1)}`;
      gold = { d, area: `${d} L${gx(sp.length - 1).toFixed(1)} ${(H - bot).toFixed(1)} L${gx(0).toFixed(1)} ${(H - bot).toFixed(1)} Z`, ex: gx(sp.length - 1), ey: gy(sp[sp.length - 1].v) };
    }
    return { x, y, n, path, area, crossI, gold };
  }, [w, lines, saved]);
  const shown = useShown();
  useEffect(() => {
    if (shown === 0) return;
    draw.setValue(motion ? 0 : 1);
    if (motion) Animated.timing(draw, { toValue: 1, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [lines.in, lines.out, lines.pts.length, motion, shown]);
  const last = lines.pts[lines.pts.length - 1] || { in: 0, out: 0 };
  const first = lines.pts[0] || { date: '' };
  return (
    <View>
      {/* 2.8.2: the month as one plain sum: what you had, plus what came in, minus what went out. */}
      {(() => {
        const had = round2(lines.carried + lines.opening);
        const per = word || 'this month';
        const Sum = ({ sign, label, sub, value, color, bold }) => (
          <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 34, gap: 8 }}>
            <T size={15} weight="semi" color={th.faint} style={{ width: 16, textAlign: 'center' }}>{sign}</T>
            <View style={{ flex: 1 }}>
              <T size={bold ? 15 : 14} weight={bold ? 'semi' : undefined} color={color || th.ink}>{label}</T>
              {sub ? <T size={11.5} color={th.faint}>{sub}</T> : null}
            </View>
            <T size={bold ? 17 : 15} weight="semi" color={color || th.ink}>{value}</T>
          </View>
        );
        return (
          <View style={{ backgroundColor: alpha(th.ink, 0.04), borderRadius: 14, paddingHorizontal: 12, paddingVertical: 6 }}>
            {had !== 0 || !total ? <Sum sign=" " label={total ? 'Opening balances' : 'Carried in'} sub={total ? 'What your accounts started with' : `What you had at the start`} value={money(had)} color={th.muted} /> : null}
            <Sum sign="+" label={`Earned ${per}`} sub="Pay and other money in" value={money(lines.cashIn)} color={th.lineIn} />
            <Sum sign="−" label={`Spent ${per}`} value={money(lines.out)} color={th.out} />
            <View style={{ height: 1, backgroundColor: th.line, marginVertical: 4 }} />
            <Sum sign="=" label="You have now" sub="The gap between the blue and pink lines" value={money(lines.gap)} bold color={lines.gap < 0 ? th.out : th.ink} />
            {saved && saved.saved > 0 ? <T size={12} color={th.gold} style={{ marginLeft: 24, marginBottom: 4 }}>{`Of that, ${money(saved.saved)} went into your jars ${per}.`}</T> : null}
          </View>
        );
      })()}
      <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityLabel={`Money in ${money(lines.in)} and money out ${money(lines.out)}. The gap, ${money(lines.gap)}, is what you have. Tap for details.`} onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height: H, marginTop: 6 }}>
        {g ? (
          <Svg width={w} height={H}>
            <Defs>
              <LinearGradient id="mgA" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={th.lineIn} stopOpacity={0.24} /><Stop offset="1" stopColor={th.lineIn} stopOpacity={0} /></LinearGradient>
              <LinearGradient id="mgB" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={th.out} stopOpacity={0.2} /><Stop offset="1" stopColor={th.out} stopOpacity={0} /></LinearGradient>
              <LinearGradient id="mgG" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={th.gold} stopOpacity={0.22} /><Stop offset="1" stopColor={th.gold} stopOpacity={0} /></LinearGradient>
            </Defs>
            {g.gold ? <Path d={g.gold.area} fill="url(#mgG)" /> : null}
            {g.gold ? <AnimatedPath d={g.gold.d} stroke={th.gold} strokeWidth={2} fill="none" opacity={draw} /> : null}
            {g.gold ? <Circle cx={g.gold.ex} cy={g.gold.ey} r={3.5} fill={th.gold} /> : null}
            <Path d={g.area('in')} fill="url(#mgA)" />
            <Path d={g.area('out')} fill="url(#mgB)" />
            <AnimatedPath d={g.path('out')} stroke={th.out} strokeWidth={2.2} fill="none" strokeLinejoin="round" opacity={draw} />
            <AnimatedPath d={g.path('in')} stroke={th.lineIn} strokeWidth={2.4} fill="none" strokeLinejoin="round" opacity={draw} />
            <Circle cx={g.x(g.n)} cy={g.y(last.in)} r={4.5} fill={th.dot} stroke={th.dotRing} strokeWidth={2.5} />
            <Circle cx={g.x(g.n)} cy={g.y(last.out)} r={4} fill={th.out} stroke={th.dotRing} strokeWidth={2} />
            {open ? (
              <G>
                <Line x1={g.x(g.n) - 6} x2={g.x(g.n) - 6} y1={g.y(last.in)} y2={g.y(last.out)} stroke={th.ink} strokeOpacity={0.5} />
                <SvgText x={g.x(g.n) - 10} y={Math.min(g.y(last.in), g.y(last.out)) - 8} fontSize={10.5} fontFamily={F.semi} textAnchor="end" fill={th.ink}>{`Gap ${money(lines.gap)}: what you have`}</SvgText>
                {g.crossI >= 0 ? (
                  <G>
                    <Line x1={g.x(g.crossI)} x2={g.x(g.crossI)} y1={14} y2={H - 22} stroke={th.warn} strokeOpacity={0.6} strokeDasharray="2 3" />
                    <SvgText x={g.x(g.crossI) + (g.x(g.crossI) < w / 2 ? 4 : -4)} y={H - 26} fontSize={10} fontFamily={F.regular} textAnchor={g.x(g.crossI) < w / 2 ? 'start' : 'end'} fill={th.warn}>{`${fmtShort(lines.cross)}: spending caught up`}</SvgText>
                  </G>
                ) : null}
              </G>
            ) : null}
            <SvgText x={g.x(0)} y={H - 4} fontSize={10} fill={th.faint} fontFamily={F.regular}>{first.date ? fmtShort(first.date) : ''}</SvgText>
            <SvgText x={g.x(g.n)} y={H - 4} fontSize={10} fill={th.faint} fontFamily={F.regular} textAnchor="end">{last.date ? fmtShort(last.date) : ''}</SvgText>
          </Svg>
        ) : null}
      </Pressable>
      {!open ? <T size={11} color={th.faint} center>Tap the graph for details</T> : (
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={{ width: 14, height: 3, borderRadius: 2, backgroundColor: th.lineIn }} /><T size={11.5} color={th.muted}>Money in</T></View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={{ width: 14, height: 3, borderRadius: 2, backgroundColor: th.out }} /><T size={11.5} color={th.muted}>Money out</T></View>
          {g && g.gold ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={{ width: 14, height: 3, borderRadius: 2, backgroundColor: th.gold }} /><T size={11.5} color={th.muted}>In the jars {money(saved.now)}</T></View> : null}
        </View>
      )}
    </View>
  );
}

function KeyCard({ color, label, value }) {
  const th = useTheme();
  return (
    <View style={{ flex: 1, borderRadius: 16, paddingVertical: 9, paddingHorizontal: 8, alignItems: 'center', backgroundColor: th.solid ? mixHex(th.solid, color, 0.12) : alpha(color, 0.1) }}>
      <View style={{ width: 16, height: 3, borderRadius: 2, backgroundColor: color, marginBottom: 5 }} />
      <T size={10.5} color={th.muted} center numberOfLines={1}>{label}</T>
      <T serif size={18} color={tint(color, th.mode === 'dark' ? 0.3 : -0.3)}>{value}</T>
    </View>
  );
}

// Where it went, as a ring. Tap a slice or a name: it pops out and the middle
// shows that category.
function Donut({ slices, label, money, onOpen, prev, up }) {
  const th = useTheme();
  const [sel, setSel] = useState(-1);
  const sweep = useRef(new Animated.Value(0)).current;
  const total = slices.reduce((t, s) => t + s.total, 0) || 1;
  const shownD = useShown();
  useEffect(() => { if (shownD === 0) return; setSel(-1); sweep.setValue(0); Animated.timing(sweep, { toValue: 1, duration: 1100, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(); }, [total, slices.length, shownD]);
  const R = 50;
  const C = 2 * Math.PI * R;
  let acc = 0;
  const s = sel >= 0 ? slices[sel] : null;
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View style={{ width: 132, height: 132 }}>
          <Svg width={132} height={132} viewBox="0 0 132 132" style={{ transform: [{ rotate: '-90deg' }] }}>
            {slices.map((x, i) => {
              const len = (x.total / total) * C;
              const off = acc;
              acc += len;
              return (
                <AnimatedCircle key={x.key} cx={66} cy={66} r={R} fill="none" stroke={x.color} strokeWidth={sel === i ? 22 : 16} opacity={sel < 0 || sel === i ? 1 : 0.35}
                  strokeDasharray={sweep.interpolate({ inputRange: [0, 1], outputRange: [`0 ${C}`, `${Math.max(0.5, len - 2)} ${C}`] })} strokeDashoffset={-off}
                  onPress={() => setSel(sel === i ? -1 : i)} />
              );
            })}
          </Svg>
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
            <T size={10} color={th.faint} numberOfLines={1} style={{ maxWidth: 90 }}>{s ? `${s.emoji} ${s.name.replace(/ \(.*\)/, '')}`.toUpperCase() : label}</T>
            <T serif size={18}>{money(s ? s.total : total, { decimals: 0 })}</T>
            {s ? <T size={10} color={th.faint}>{Math.round((s.total / total) * 100)}%</T> : null}
          </View>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          {slices.map((x, i) => (
            <Pressable key={x.key} onPress={() => setSel(sel === i ? -1 : i)} onLongPress={() => onOpen(x.key)} accessibilityRole="button" accessibilityState={{ selected: sel === i }} accessibilityLabel={`${x.name}, ${money(x.total)}`}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 7, paddingVertical: 4, paddingHorizontal: 8, borderRadius: 10, backgroundColor: sel === i ? alpha(x.color, 0.16) : 'transparent' }}>
              <View style={{ width: 8, height: 8, borderRadius: 3, backgroundColor: x.color }} />
              <T size={13} style={{ flex: 1 }} numberOfLines={1}>{x.name}</T>
              <T size={12.5} color={th.faint}>{Math.round((x.total / total) * 100)}%</T>
              {prev && x.key !== 'other' ? (() => {
                const b = prev[x.key];
                if (b === undefined) return <T size={11} color={th.faint} style={{ width: 12 }}>•</T>;
                const d = x.total - b;
                if (Math.abs(d) < 1) return <T size={11} color={th.faint} style={{ width: 12 }}>=</T>;
                return <T size={11} color={(d > 0) === up ? th.out : th.in} style={{ width: 12 }}>{d > 0 ? '▲' : '▼'}</T>;
              })() : prev ? <View style={{ width: 12 }} /> : null}
            </Pressable>
          ))}
        </View>
      </View>
      {s && s.names ? <T size={12} color={th.faint} center style={{ marginTop: 8 }}>{s.names}</T> : null}
    </View>
  );
}

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

// Reports › Savings: the jars month by month. A gold curve of what's in them,
// then each month's put in, taken out and spent.
function SavingsReport() {
  const app = useApp();
  const nav = useNav();
  const th = useTheme();
  const { data, flows, money } = app;
  const list = jars(data);
  const ids = new Set(list.map((a) => a.id));
  const now = today();
  const months = useMemo(() => {
    const out = [];
    for (let k = 5; k >= 0; k--) {
      const from = addMonths(`${now.slice(0, 7)}-01`, -k);
      const to = k === 0 ? now : lastDayOfMonth(from.slice(0, 7));
      let put = 0;
      let took = 0;
      let spent = 0;
      flows.forEach((f) => {
        if (!ids.has(f.accountId) || f.date < from || f.date > to) return;
        if (f.count === 'expense') spent -= f.home;
        else if (f.home > 0) put += f.home;
        else took -= f.home;
      });
      out.push({ key: from.slice(0, 7), put: round2(put), took: round2(took), spent: round2(spent), net: round2(put - took - spent) });
    }
    return out;
  }, [flows, data.accounts]);
  const from6 = `${months[0].key}-01`;
  const pts = useMemo(() => savedLine(data, { from: from6, now, flows }), [flows, from6]);
  const [w, setW] = useState(0);
  const H = 120;
  const total = pts.length ? pts[pts.length - 1].v : 0;
  // A month of needs, from the last whole month, for the safety net.
  const needsMonth = useMemo(() => {
    const prevEnd = addDays(`${now.slice(0, 7)}-01`, -1);
    return splitOf(data, `${prevEnd.slice(0, 7)}-01`, prevEnd, { flows }).needs;
  }, [flows, data.categories]);
  let d = null;
  if (w && pts.length > 1) {
    const lo = Math.min(0, ...pts.map((p) => p.v));
    const hi = Math.max(1, ...pts.map((p) => p.v)) * 1.1;
    const gx = (i) => 8 + (i / (pts.length - 1)) * (w - 16);
    const gy = (v) => H - 14 - ((v - lo) / (hi - lo || 1)) * (H - 30);
    d = `M${gx(0)} ${gy(pts[0].v)}`;
    for (let i = 1; i < pts.length; i++) { const mx = (gx(i - 1) + gx(i)) / 2; d += ` C${mx} ${gy(pts[i - 1].v)} ${mx} ${gy(pts[i].v)} ${gx(i)} ${gy(pts[i].v)}`; }
    d = { line: d, area: `${d} L${gx(pts.length - 1)} ${H - 14} L${gx(0)} ${H - 14} Z` };
  }
  if (!list.length) return null;
  return (
    <>
      <Appear>
        <Card>
          <T size={11} color={th.faint} style={{ letterSpacing: 1.3 }}>IN THE JARS</T>
          <T serif size={28} color={th.gold}>{money(total)}</T>
          <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height: H, marginTop: 6 }}>
            {d ? (
              <Svg width={w} height={H}>
                <Defs><LinearGradient id="srG" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={th.gold} stopOpacity={0.28} /><Stop offset="1" stopColor={th.gold} stopOpacity={0} /></LinearGradient></Defs>
                <Path d={d.area} fill="url(#srG)" />
                <Path d={d.line} stroke={th.gold} strokeWidth={2.4} fill="none" />
                <SvgText x={8} y={H - 1} fontSize={10} fill={th.faint} fontFamily={F.regular}>{monthLabel(months[0].key)}</SvgText>
                <SvgText x={w - 8} y={H - 1} fontSize={10} fill={th.faint} fontFamily={F.regular} textAnchor="end">Today</SvgText>
              </Svg>
            ) : null}
          </View>
          {/* 2.7: jars that fill. A jar with a goal fills towards it. */}
          <View style={{ flexDirection: 'row', justifyContent: 'space-around', marginTop: 10 }}>
            {list.map((a) => {
              const bal = accountBalanceOf(app, a);
              const goal = live(data.goals).find((g) => g.accountId === a.id && Number(g.target) > 0);
              const most = Math.max(1, ...list.map((x) => accountBalanceOf(app, x)));
              const pct = goal ? bal / Number(goal.target) : bal / (most * 1.25);
              return (
                <Squish key={a.id} onPress={() => nav.push('savings')} accessibilityLabel={`${a.name}, ${money(bal)}`} style={{ alignItems: 'center', gap: 2 }}>
                  <JarScene pct={Math.max(0, pct)} label={goal ? `${Math.min(100, Math.round(pct * 100))}%` : null} />
                  <T size={12} weight="medium" numberOfLines={1}>{a.name}</T>
                  <T size={12} color={th.muted}>{money(bal)}{goal ? ` of ${money(goal.target, { decimals: 0 })}` : ''}</T>
                </Squish>
              );
            })}
          </View>
        </Card>
      </Appear>
      {needsMonth > 0 ? (
        <Card style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <T size={11} color={th.faint} style={{ letterSpacing: 1.3 }}>SAFETY NET</T>
            <T size={12} color={th.faint}>aim 3 months</T>
          </View>
          <T serif size={24} color={th.gold}>{(Math.max(0, total) / needsMonth).toFixed(1)} months <T size={13} color={th.faint}>of needs</T></T>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: th.soft, overflow: 'hidden' }}><View style={{ width: `${Math.min(100, (Math.max(0, total) / needsMonth / 3) * 100)}%`, height: '100%', backgroundColor: th.gold, borderRadius: 4 }} /></View>
          <T size={12} color={th.faint}>Jars {money(total, { decimals: 0 })} ÷ your needs {money(needsMonth, { decimals: 0 })} a month (last month)</T>
        </Card>
      ) : null}
      <DebtBridges />
      <Card pad={0} style={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4 }}>
        <T size={13} color={th.muted} style={{ marginBottom: 2 }}>Saved each month</T>
        {months.slice().reverse().map((m, i) => (
          <Row key={m.key} first={i === 0} minHeight={50} label={monthLabel(m.key, true)}
            sub={m.put || m.took || m.spent ? [m.put ? `in ${money(m.put, { decimals: 0 })}` : null, m.took ? `out ${money(m.took, { decimals: 0 })}` : null, m.spent ? `spent ${money(m.spent, { decimals: 0 })}` : null].filter(Boolean).join(' · ') : 'Nothing moved'}
            value={<Amount value={m.net} kind={m.net > 0 ? 'in' : m.net < 0 ? 'out' : 'neutral'} plus />} chevron={false} />
        ))}
      </Card>
    </>
  );
}

// 2.7: this year as 12 stars, brighter in months you kept more. A month
// you overspent is a dim grey star.
function YearStars() {
  const app = useApp();
  const th = useTheme();
  const { data, flows } = app;
  const now = today();
  const y = now.slice(0, 4);
  const ms = useMemo(() => monthlySeries(data, `${y}-01-01`, now, flows), [flows, y]);
  if (ms.length < 2) return null;
  const kept = ms.map((x) => round2(x.income - x.expense));
  const max = Math.max(1, ...kept);
  const total = round2(kept.reduce((t, v) => t + v, 0));
  return (
    <Card style={{ gap: 8 }}>
      <T size={11} weight="semi" color={th.faint} style={{ letterSpacing: 1.4 }}>{y} IN STARS</T>
      <View style={{ flexDirection: 'row' }}>
        {Array.from({ length: 12 }, (_, i) => {
          const x = ms.find((q) => Number(q.key.slice(5)) === i + 1);
          const v = x ? round2(x.income - x.expense) : null;
          return (
            <View key={i} style={{ flex: 1, alignItems: 'center', gap: 2 }}>
              <T size={16} color={v === null ? th.line : v < 0 ? th.faint2 : th.gold} style={{ opacity: v === null ? 0.5 : v < 0 ? 0.6 : 0.35 + 0.65 * (v / max) }}>★</T>
              <T size={9.5} color={th.faint}>{'JFMAMJJASOND'[i]}</T>
            </View>
          );
        })}
      </View>
      <T size={12} color={th.faint}>Brighter means you kept more. Kept so far this year: {app.money(total, { plus: total > 0 })}.</T>
    </Card>
  );
}

// 2.7: money sent abroad in this stretch, and which service cost least.
function AbroadCard({ from, to }) {
  const app = useApp();
  const th = useTheme();
  const sum = useMemo(() => abroadSummary(app.data, from, to, app.homePerUnit), [app.data.records, from, to, app.ratesVersion]);
  if (!sum.list.length) return null;
  return (
    <Card style={{ gap: 6 }}>
      <T size={11} weight="semi" color={th.faint} style={{ letterSpacing: 1.4 }}>SENT ABROAD</T>
      <T serif size={24}>{app.money(sum.sent)} <T size={13} color={th.faint}>· {sum.list.length} {sum.list.length === 1 ? 'transfer' : 'transfers'}</T></T>
      {sum.known ? <T size={13} color={sum.cost > 0 ? th.warn : th.in}>Real cost {app.money(sum.cost)} in fees and rates{sum.known < sum.list.length ? ` (${sum.known} of ${sum.list.length} with a market rate)` : ''}</T> : <T size={13} color={th.faint}>The real cost shows once Bag has a market rate for these currencies.</T>}
      {sum.known ? sum.byService.map((x, i) => (
        <View key={x.service} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingTop: 4 }}>
          <T size={13.5}>{x.service}{i === 0 && sum.byService.length > 1 ? <T size={12} color={th.in}> · cheapest</T> : null}</T>
          <T size={13} color={th.muted}>{app.money(x.cost)} on {app.money(x.sent, { decimals: 0 })} · {x.pct}%</T>
        </View>
      )) : null}
    </Card>
  );
}

// 2.7: each debt you're paying back, as a bridge with a span per part paid.
function DebtBridges() {
  const app = useApp();
  const nav = useNav();
  const { data, money } = app;
  const open = liveRecords(data).filter((r) => r.type === 'iowe' && r.status !== 'settled' && r.status !== 'skipped' && Number(r.amount) > 0);
  if (!open.length) return null;
  return open.slice(0, 4).map((r) => {
    const paid = (r.payments || []).filter((p) => p && !p.deleted).reduce((t, p) => t + (Number(p.debtAmount) || 0), 0);
    const left = Math.max(0, Number(r.amount) - paid);
    const spans = Math.round((paid / Number(r.amount)) * 5);
    return (
      <Card key={r.id} pad={0} onPress={() => nav.push('record', { id: r.id })} accessibilityLabel={`You owe ${r.who || ''} ${money(left, { currency: r.currency })}`}>
        <Bridge paid={paid} total={Number(r.amount)} title={`You owe ${r.who || 'someone'} ${money(left, { currency: r.currency })}`} sub={`of ${money(r.amount, { currency: r.currency })} · ${spans} of 5 spans paid`} />
      </Card>
    );
  });
}

const accountBalanceOf = (app, a) => accountBalance(app.data, a, { flows: app.flows, homePerUnit: app.homePerUnit }).home;
