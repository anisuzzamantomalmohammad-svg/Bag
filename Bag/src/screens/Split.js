// Your split (2.6): the card at the top of Reports › Budgets, the customise
// screen (Settings › Budgets › Your split, or Customise on the card), and
// What if… on each budget.
import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useApp } from '../state/store';
import { useNav } from '../nav';
import { Bubble, Button, Card, Chip, Icon, Row, Screen, Seg, T, Toggle, useTheme, Press as Pressable } from '../ui/kit';
import { catColor } from '../lib/look';
import { live } from '../lib/ledger';
import { addDays, addMonths, fmtShort, lastDayOfMonth, monthLabel, today } from '../lib/dates';
import { round2 } from '../lib/money';
import { BUCKET_NAME, SPLIT_DEFAULT, SPLIT_PRESETS, bucketLists, bucketOf, payCats, splitAim, splitCompare, splitOf, splitPeriod, splitRecords, splitWeek } from '../lib/split';
import { Pool, TidePost } from '../ui/scenes';
import { RecordRow } from '../ui/parts';
import { feel } from '../lib/feel';

// 2.7: the split as three pools. ‹ › go back through months or pay weeks.
// Tap a pool for that part's own page; only the pill opens Customise.
const PARTS = [['needs', 'Needs', false], ['wants', 'Wants', false], ['savings', 'Savings & debt', true]];

export function SplitCard() {
  const app = useApp();
  const nav = useNav();
  const th = useTheme();
  const { data, flows, money } = app;
  const [per, setPer] = useState('month');
  const [k, setK] = useState(0);
  const now = today();
  const st = splitPeriod(data, per, k, now);
  const s = useMemo(() => splitOf(data, st.from, st.to, { flows }), [flows, st.from, st.to, data.categories, data.split, data.payCats]);
  const cmp = useMemo(() => splitCompare(data, st.from, st.upTo, { flows }), [flows, st.from, st.upTo, data.categories, data.payCats]);
  const first = useMemo(() => flows.reduce((m, f) => (f.count && f.date < m ? f.date : m), now), [flows]);
  const canBack = splitPeriod(data, per, k + 1, now).to >= first && k < 24;
  const aim = splitAim(data);
  const prevName = per === 'week' ? 'last week' : monthLabel(addMonths(st.from, -1).slice(0, 7)).split(' ')[0];
  const colors = { needs: th.lineA || th.accent, wants: th.lineP || '#B9A6FF', savings: th.gold };
  const step = (d) => { feel.pick(); setK((x) => Math.max(0, x + d)); };
  return (
    <Card style={{ gap: 2 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <T size={11} weight="semi" color={th.faint} style={{ letterSpacing: 1.4 }}>YOUR SPLIT</T>
        <Pressable onPress={() => nav.push('split', {})} accessibilityRole="button" accessibilityLabel="Customise your split" style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, borderWidth: 1, borderColor: th.line }}>
          <T size={12}>{aim.needs} / {aim.wants} / {aim.savings} · Customise</T>
        </Pressable>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10, gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, flex: 1 }}>
          <StepArrow icon="chevron-left" label={`Earlier ${per}`} disabled={!canBack} onPress={() => step(1)} />
          <T size={12.5} weight="semi" center style={{ flex: 1 }} numberOfLines={1}>{st.label}</T>
          <StepArrow icon="chevron-right" label={`Later ${per}`} disabled={k === 0} onPress={() => step(-1)} />
        </View>
        <Seg small style={{ width: 132 }} items={[{ id: 'month', label: 'Month' }, { id: 'week', label: 'Week' }]} value={per} onChange={(v) => { setPer(v); setK(0); }} />
      </View>
      {k > 0 ? <Pressable onPress={() => setK(0)} accessibilityRole="button" style={{ alignSelf: 'center', paddingVertical: 4 }}><T size={12} weight="medium" color={th.link || th.accent}>Back to this {per}</T></Pressable> : null}
      <T size={12} color={th.faint} style={{ marginTop: 4 }}>{s.pay ? `Pay in this ${per}: ${money(s.pay, { decimals: 0 })}. Tap a part to see its records.` : `No pay counted in this ${per} yet. Tap a part to see its records.`}</T>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
        {PARTS.map(([key, label, isSave]) => {
          const v = s[key];
          const t = s.target[key];
          const over = isSave ? v < t : v > t;
          const gap = round2(Math.abs(v - t));
          const note = !s.pay ? `${money(v, { decimals: 0 })} so far` : isSave ? (v >= t ? `${money(gap, { decimals: 0 })} over aim` : `${money(gap, { decimals: 0 })} short of ${money(t, { decimals: 0 })}`) : over ? `${money(gap, { decimals: 0 })} over ${money(t, { decimals: 0 })}` : `${money(gap, { decimals: 0 })} under ${money(t, { decimals: 0 })}`;
          const d1 = cmp ? round2(v - cmp.prev[key]) : null;
          const vs = d1 === null ? null : Math.abs(d1) < 1 ? `same as ${prevName}` : `${d1 > 0 ? '▲' : '▼'} ${money(Math.abs(d1), { decimals: 0 })} vs ${prevName}`;
          return (
            <Pressable key={key} onPress={() => nav.push('part', { part: key, per, k })} accessibilityRole="button" accessibilityLabel={`${label}: ${money(v)}, ${note}. Open its records`} style={{ flex: 1, gap: 4 }}>
              <Pool level={t > 0 ? (v / t) * 0.6 : 0} aim={0.6} color={colors[key]} warn={over && !isSave} party={isSave && s.pay > 0 && v >= t && t > 0} label={money(v, { decimals: 0 })} />
              <T size={13} weight="semi" numberOfLines={1}>{label}</T>
              <T size={11.5} color={over ? (isSave ? th.warn : th.out) : th.in} numberOfLines={2}>{note}</T>
              {vs ? <T size={11} color={th.faint} numberOfLines={2}>{vs}</T> : null}
            </Pressable>
          );
        })}
      </View>
    </Card>
  );
}

function StepArrow({ icon, label, disabled, onPress }) {
  const th = useTheme();
  return (
    <Pressable onPress={disabled ? undefined : onPress} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} hitSlop={6} style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: th.soft, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.3 : 1 }}>
      <Icon name={icon} size={17} color={th.ink} />
    </Pressable>
  );
}

// 2.7: one part of the split on its own page: the water against your aim,
// where it reached in the periods before, what's in it and every record.
export function PartScreen({ part, per: per0 = 'month', k: k0 = 0 }) {
  const app = useApp();
  const nav = useNav();
  const th = useTheme();
  const { data, flows, money } = app;
  const key = part || 'needs';
  const [per, setPer] = useState(per0);
  const [k, setK] = useState(k0);
  const now = today();
  const st = splitPeriod(data, per, k, now);
  const s = useMemo(() => splitOf(data, st.from, st.to, { flows }), [flows, st.from, st.to, data.categories, data.split, data.payCats]);
  const cmp = useMemo(() => splitCompare(data, st.from, st.upTo, { flows }), [flows, st.from, st.upTo, data.categories, data.payCats]);
  const first = useMemo(() => flows.reduce((m, f) => (f.count && f.date < m ? f.date : m), now), [flows]);
  const canBack = splitPeriod(data, per, k + 1, now).to >= first && k < 24;
  const marks = useMemo(() => [1, 2, 3].map((d) => {
    const p = splitPeriod(data, per, k + d, now);
    if (p.to < first) return null;
    const v = splitOf(data, p.from, p.to, { flows })[key];
    return { v, label: per === 'week' ? p.label.split(' to ')[0] : p.label.slice(0, 3) };
  }).filter(Boolean), [flows, per, k, key, first]);
  const recs = useMemo(() => splitRecords(data, key, st.from, st.to), [data.records, key, st.from, st.to]);
  const aim = splitAim(data);
  const label = key === 'needs' ? 'Needs' : key === 'wants' ? 'Wants' : 'Savings & debt';
  const isSave = key === 'savings';
  const v = s[key];
  const t = s.target[key];
  const over = isSave ? v < t : v > t;
  const gap = round2(Math.abs(v - t));
  const color = key === 'needs' ? th.lineA || th.accent : key === 'wants' ? th.lineP || '#B9A6FF' : th.gold;
  const want = key === 'needs' ? 'need' : key === 'wants' ? 'want' : 'save';
  const cats = Object.entries(s.byCat).filter(([cid]) => bucketOf(data.categories[cid]) === want).sort((a, b) => b[1] - a[1]);
  const prevName = per === 'week' ? 'last week' : monthLabel(addMonths(st.from, -1).slice(0, 7)).split(' ')[0];
  const d1 = cmp ? round2(v - cmp.prev[key]) : null;
  const d2 = cmp && cmp.count > 1 ? round2(v - cmp.avg[key]) : null;
  const dTxt = (d) => (Math.abs(d) < 1 ? 'same' : `${d > 0 ? '▲' : '▼'} ${money(Math.abs(d), { decimals: 0 })}`);
  const dc = (d) => (Math.abs(d) < 1 ? th.faint : (d > 0) === isSave ? th.in : th.out);
  return (
    <Screen title={label} world="harbour">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <StepArrow icon="chevron-left" label={`Earlier ${per}`} disabled={!canBack} onPress={() => setK(k + 1)} />
        <T size={14} weight="semi" center style={{ flex: 1 }}>{st.label}</T>
        <StepArrow icon="chevron-right" label={`Later ${per}`} disabled={k === 0} onPress={() => setK(k - 1)} />
      </View>
      <Seg small items={[{ id: 'month', label: 'Month' }, { id: 'week', label: 'Week' }]} value={per} onChange={(x) => { setPer(x); setK(0); }} />
      <Card style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
        <TidePost value={v} aim={t || 0} marks={marks} color={over && !isSave ? th.out : color} />
        <View style={{ flex: 1, gap: 4 }}>
          <T serif size={30}>{money(v)}</T>
          <T size={12.5} color={th.muted}>{s.pay ? `of ${money(s.pay, { decimals: 0 })} pay · ${s.pct[key]}% · aim ${aim[key]}%` : `No pay counted in this ${per}`}</T>
          {s.pay ? <T size={13} weight="medium" color={over ? (isSave ? th.warn : th.out) : th.in}>{isSave ? (v >= t ? `${money(gap)} over your aim` : `${money(gap)} short of your ${money(t, { decimals: 0 })}`) : over ? `${money(gap)} over your ${money(t, { decimals: 0 })}` : `${money(gap)} under your ${money(t, { decimals: 0 })}`}</T> : null}
          {cmp ? <T size={12} color={th.faint}><T size={12} color={dc(d1)}>{dTxt(d1)}</T> vs {prevName}{d2 !== null ? ' · ' : ''}{d2 !== null ? <T size={12} color={dc(d2)}>{dTxt(d2)}</T> : null}{d2 !== null ? ' vs avg' : ''}</T> : null}
          <T size={11.5} color={th.faint}>Grey marks are the {per === 'week' ? 'weeks' : 'months'} before. The water is this one.</T>
        </View>
      </Card>
      {key === 'needs' && s.rent > 0 && t > 0 ? (
        <Card pad={12}><T size={13}>🏠 Rent is <T size={13} weight="semi">{money(s.rent, { decimals: 0 })} of your {money(t, { decimals: 0 })}</T>{t > s.rent ? `. That leaves ${money(round2(t - s.rent), { decimals: 0 })} for the other needs.` : '.'}</T></Card>
      ) : null}
      <T size={11} weight="semi" color={th.faint} style={{ letterSpacing: 1.4, marginTop: 4 }}>WHAT'S IN IT</T>
      <Card pad={0} style={{ paddingHorizontal: 14 }}>
        {cats.map(([cid, x], i) => {
          const c = data.categories[cid];
          return <Row key={cid} first={i === 0} left={<Bubble emoji={c ? c.emoji : '🏷️'} color={catColor(c)} size={34} />} label={c ? c.name : 'Other'} value={money(x)} onPress={() => nav.push('category', { id: cid, from: st.from, to: st.upTo })} />;
        })}
        {isSave ? (
          <>
            <Row first={!cats.length} label="🫙 Into the jars" sub="Less what came back out" value={money(Math.max(0, s.jars))} chevron={false} />
            <Row label="🤝 Paid back on what you owe" value={money(s.paidBack)} chevron={false} />
          </>
        ) : null}
        {!cats.length && !isSave ? <Row first label="Nothing here yet" chevron={false} /> : null}
      </Card>
      <T size={11} weight="semi" color={th.faint} style={{ letterSpacing: 1.4, marginTop: 4 }}>RECORDS · {recs.length}</T>
      {recs.length ? (
        <Card pad={0} style={{ paddingHorizontal: 12 }}>
          {recs.slice(0, 60).map((r, i) => <RecordRow key={r.id} record={r} first={i === 0} showDate onPress={() => nav.push('record', { id: r.id })} />)}
        </Card>
      ) : <T size={13} color={th.faint}>No records in this {per}.</T>}
      <Button label={`Which categories count as ${label.split(' ')[0].toLowerCase()}`} kind="ghost" onPress={() => nav.push('split', { focus: key })} />
    </Screen>
  );
}

// Settings › Budgets › Your split.
export default function SplitScreen({ focus }) {
  const app = useApp();
  const th = useTheme();
  const { data, flows, money } = app;
  const aim = splitAim(data);
  const lists = bucketLists(data);
  const now = today();
  const month = useMemo(() => splitOf(data, `${now.slice(0, 7)}-01`, now, { flows }), [flows, data.categories, data.payCats]);
  const setAim = (k, d) => {
    const next = { ...aim };
    next[k] = Math.max(0, Math.min(100, next[k] + d));
    // Always adds up to 100: the change comes off (or goes onto) Savings, or Wants when Savings is the one changed.
    const other = k === 'savings' ? 'wants' : 'savings';
    next[other] = 100 - next.needs - next.wants - next.savings + next[other];
    if (next[other] < 0) return;
    app.update({ split: next });
  };
  const setBucket = (c, b) => app.saveCategory({ ...c, bucket: b });
  const income = live(data.categories).filter((c) => c.kind === 'income' && c.id !== 'untracked-in').sort((a, b) => (a.order || 0) - (b.order || 0));
  const paying = new Set(payCats(data));
  const order = ['need', 'want', 'save', 'skip'];
  const focusBucket = focus === 'needs' ? 'need' : focus === 'wants' ? 'want' : focus === 'savings' ? 'save' : null;
  const cats = order.flatMap((b) => lists[b]).sort((a, b) => (focusBucket ? (bucketOf(a) === focusBucket ? 0 : 1) - (bucketOf(b) === focusBucket ? 0 : 1) : 0) || (a.order || 0) - (b.order || 0));
  return (
    <Screen title="Your split">
      <T size={11} weight="semi" color={th.faint} style={{ letterSpacing: 1.4 }}>SPLIT</T>
      <Card style={{ flexDirection: 'row', gap: 8 }}>
        {[['needs', 'Needs'], ['wants', 'Wants'], ['savings', 'Savings']].map(([k, label]) => (
          <View key={k} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
            <T size={12} color={th.faint}>{label}</T>
            <T serif size={26} color={k === 'savings' ? th.gold : th.ink}>{aim[k]}%</T>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <Pressable onPress={() => setAim(k, -5)} accessibilityRole="button" accessibilityLabel={`${label} less`} style={{ width: 36, height: 36, borderRadius: 11, backgroundColor: th.soft, alignItems: 'center', justifyContent: 'center' }}><Icon name="minus" size={16} /></Pressable>
              <Pressable onPress={() => setAim(k, 5)} accessibilityRole="button" accessibilityLabel={`${label} more`} style={{ width: 36, height: 36, borderRadius: 11, backgroundColor: th.soft, alignItems: 'center', justifyContent: 'center' }}><Icon name="plus" size={16} /></Pressable>
            </View>
          </View>
        ))}
      </Card>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {SPLIT_PRESETS.map(([a, b, c]) => <Chip key={`${a}${b}${c}`} label={`${a}/${b}/${c}`} on={aim.needs === a && aim.wants === b && aim.savings === c} onPress={() => app.update({ split: { needs: a, wants: b, savings: c } })} />)}
      </View>
      <T size={12.5} color={th.faint}>Always adds up to 100%. {SPLIT_DEFAULT.needs}/{SPLIT_DEFAULT.wants}/{SPLIT_DEFAULT.savings} is where Bag starts.</T>

      <T size={11} weight="semi" color={th.faint} style={{ letterSpacing: 1.4, marginTop: 8 }}>COUNTS AS PAY</T>
      <Card pad={0} style={{ paddingHorizontal: 16 }}>
        {income.map((c, i) => {
          const never = c.id === 'refunds';
          const on = paying.has(c.id);
          return (
            <Row key={c.id} first={i === 0} left={<Bubble emoji={c.emoji} color={catColor(c)} size={34} />} label={c.name} sub={never ? 'Never counted' : null}
              right={never ? null : <Toggle value={on} onChange={(v) => app.update({ payCats: v ? [...paying, c.id] : [...paying].filter((x) => x !== c.id) })} label={`Count ${c.name} as pay`} />} />
          );
        })}
      </Card>
      <T size={12.5} color={th.faint}>This month so far: {money(month.pay)} of pay. Moves between your accounts never count.</T>

      <T size={11} weight="semi" color={th.faint} style={{ letterSpacing: 1.4, marginTop: 8 }}>WHAT GOES WHERE</T>
      <Card pad={0} style={{ paddingHorizontal: 14 }}>
        {cats.map((c, i) => {
          const b = bucketOf(c);
          return (
            <View key={c.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, borderTopWidth: i ? 1 : 0, borderTopColor: th.line }}>
              <Bubble emoji={c.emoji} color={catColor(c)} size={32} />
              <View style={{ flex: 1 }}>
                <T size={13.5} numberOfLines={1}>{c.name}</T>
                {month.byCat[c.id] ? <T size={11.5} color={th.faint}>{money(month.byCat[c.id], { decimals: 0 })} this month</T> : null}
              </View>
              <View style={{ flexDirection: 'row', gap: 3 }}>
                {order.map((x) => (
                  <Pressable key={x} onPress={() => setBucket(c, x)} accessibilityRole="radio" accessibilityState={{ selected: b === x }} accessibilityLabel={`${c.name}: ${BUCKET_NAME[x]}`}
                    style={{ minWidth: 40, height: 30, paddingHorizontal: 6, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: b === x ? th.chipOn : 'transparent', borderWidth: 1, borderColor: b === x ? 'transparent' : th.line }}>
                    <T size={11} weight={b === x ? 'semi' : 'regular'} color={b === x ? th.chipOnInk : th.muted}>{BUCKET_NAME[x]}</T>
                  </Pressable>
                ))}
              </View>
            </View>
          );
        })}
      </Card>
      <T size={12.5} color={th.faint}>Skip leaves a category out of the split. A new category asks which one when you make it; each category's own page has the choice too.</T>

      <T size={11} weight="semi" color={th.faint} style={{ letterSpacing: 1.4, marginTop: 8 }}>ALWAYS COUNTED AS SAVINGS</T>
      <Card pad={0} style={{ paddingHorizontal: 16 }}>
        <Row first label="🫙 Money into the jars" sub="Less what comes back out" value={money(month.jars, { decimals: 0 })} chevron={false} />
        <Row label="🤝 Paying back what you owe" value={money(month.paidBack, { decimals: 0 })} chevron={false} />
      </Card>
      <View style={{ height: 20 }} />
    </Screen>
  );
}

// What if… : try a different monthly amount for a budget's category.
export function WhatIfSheet({ p, done }) {
  const app = useApp();
  const th = useTheme();
  const { data, flows, money } = app;
  const now = Number(p.now) || 0;
  const [tryAmt, setTry] = useState(Math.max(0, Math.round(now * 0.85 / 10) * 10));
  const cat = data.categories[p.categoryId] || {};
  const t = today();
  // A normal month of pay and needs, from the last whole month.
  const last = useMemo(() => {
    const prevEnd = addDays(`${t.slice(0, 7)}-01`, -1);
    return splitOf(data, `${prevEnd.slice(0, 7)}-01`, prevEnd, { flows });
  }, [flows]);
  const diff = round2(now - tryAmt);
  const b = bucketOf(cat);
  const share = (v) => (last.pay ? Math.round((v / last.pay) * 100) : 0);
  const key = b === 'need' ? 'needs' : b === 'want' ? 'wants' : null;
  const step = now > 400 ? 25 : 10;
  return (
    <View style={{ gap: 6 }}>
      <T size={13} color={th.muted}>Try a different monthly amount. Nothing changes until you tap Use this.</T>
      <T size={13} color={th.faint}>Now ≈ {money(now)} a month</T>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 18, marginVertical: 6 }}>
        <Pressable onPress={() => setTry((v) => Math.max(0, v - step))} accessibilityRole="button" accessibilityLabel="Less" style={{ width: 48, height: 48, borderRadius: 15, backgroundColor: th.soft, alignItems: 'center', justifyContent: 'center' }}><Icon name="minus" size={20} /></Pressable>
        <T serif size={42}>{money(tryAmt, { decimals: 0 })}</T>
        <Pressable onPress={() => setTry((v) => v + step)} accessibilityRole="button" accessibilityLabel="More" style={{ width: 48, height: 48, borderRadius: 15, backgroundColor: th.soft, alignItems: 'center', justifyContent: 'center' }}><Icon name="plus" size={20} /></Pressable>
      </View>
      <Row first label="A week" value={`≈ ${money((tryAmt * 12) / 52, { decimals: 0 })}`} chevron={false} minHeight={42} />
      <Row label={diff >= 0 ? 'Saved a month' : 'Extra a month'} value={<T size={14} weight="semi" color={diff >= 0 ? th.in : th.out}>{money(Math.abs(diff), { decimals: 2 })}</T>} chevron={false} minHeight={42} />
      <Row label={diff >= 0 ? 'Saved a year' : 'Extra a year'} value={<T size={14} weight="semi" color={diff >= 0 ? th.in : th.out}>{money(Math.abs(diff * 12), { decimals: 0 })}</T>} chevron={false} minHeight={42} />
      {key && last.pay ? <Row label={`${key === 'needs' ? 'Needs' : 'Wants'} share of pay`} value={`${share(last[key])}% → ${share(Math.max(0, last[key] - diff))}%`} chevron={false} minHeight={42} /> : null}
      <Button label="Use this as the budget" style={{ marginTop: 8 }} onPress={() => {
        const bud = data.budgets[p.categoryId];
        if (bud) app.saveBudget({ ...bud, limit: tryAmt, period: bud.period || 'month' });
        app.showToast(`${cat.name} budget: ${money(tryAmt, { decimals: 0 })} a month`);
        done();
      }} />
    </View>
  );
}
