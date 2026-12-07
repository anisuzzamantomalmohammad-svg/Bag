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
import { addDays, fmtShort, lastDayOfMonth, monthLabel, today } from '../lib/dates';
import { round2 } from '../lib/money';
import { BUCKET_NAME, SPLIT_DEFAULT, SPLIT_PRESETS, bucketLists, bucketOf, payCats, splitAim, splitCompare, splitOf, splitWeek } from '../lib/split';

export function SplitCard() {
  const app = useApp();
  const nav = useNav();
  const th = useTheme();
  const { data, flows, money } = app;
  const [per, setPer] = useState('month');
  const now = today();
  const st = per === 'week' ? splitWeek(data, now) : { from: `${now.slice(0, 7)}-01`, to: lastDayOfMonth(now.slice(0, 7)) };
  const upTo = st.to > now ? now : st.to;
  const s = useMemo(() => splitOf(data, st.from, st.to, { flows }), [flows, st.from, st.to, data.categories, data.split, data.payCats]);
  const cmp = useMemo(() => splitCompare(data, st.from, upTo, { flows }), [flows, st.from, upTo, data.categories, data.payCats]);
  const aim = splitAim(data);
  const prevName = per === 'week' ? 'last week' : monthLabel(addDays(`${now.slice(0, 7)}-01`, -1).slice(0, 7)).split(' ')[0];
  const dTxt = (d) => (Math.abs(d) < 1 ? 'same' : `${d > 0 ? '▲' : '▼'} ${money(Math.abs(d), { decimals: 0 })}`);
  const row = (key, label, emoji, color, isSave) => {
    const v = s[key];
    const t = s.target[key];
    const pct = s.pay > 0 ? Math.min(100, (v / s.pay) * 100) : 0;
    const over = isSave ? v < t : v > t;
    const gap = round2(Math.abs(v - t));
    const note = !s.pay ? `${money(v, { decimals: 0 })} so far` : isSave ? (v >= t ? `${money(gap, { decimals: 0 })} more than your ${money(t, { decimals: 0 })}` : `${money(gap, { decimals: 0 })} short of your ${money(t, { decimals: 0 })}`) : over ? `${money(gap, { decimals: 0 })} over your ${money(t, { decimals: 0 })}` : `${money(gap, { decimals: 0 })} under your ${money(t, { decimals: 0 })}`;
    const d1 = cmp ? round2(v - cmp.prev[key]) : null;
    const d2 = cmp && cmp.count > 1 ? round2(v - cmp.avg[key]) : null;
    const goodUp = isSave;
    const dc = (d) => (Math.abs(d) < 1 ? th.faint : (d > 0) === goodUp ? th.in : th.out);
    return (
      <Pressable key={key} onPress={() => nav.push('split', { focus: key })} accessibilityRole="button" accessibilityLabel={`${label}: ${money(v)}, ${note}`} style={{ gap: 5, paddingTop: 10 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <T size={14.5}>{emoji} {label}</T>
          <T size={14.5} weight="bold" color={over && !isSave ? th.out : isSave ? th.gold : th.ink}>{money(v, { decimals: 0 })} <T size={12} color={th.faint}>{s.pay ? `${s.pct[key]}% · aim ${aim[key]}%` : ''}</T></T>
        </View>
        <View style={{ height: 8, borderRadius: 4, backgroundColor: th.soft, overflow: 'visible' }}>
          <View style={{ width: `${pct}%`, height: 8, borderRadius: 4, backgroundColor: color }} />
          {s.pay ? <View style={{ position: 'absolute', left: `${Math.min(99, aim[key])}%`, top: -3, bottom: -3, width: 2, borderRadius: 1, backgroundColor: th.ink }} /> : null}
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
          <T size={12} color={over ? (isSave ? th.warn : th.out) : th.in} style={{ flexShrink: 1 }}>{note}</T>
          {cmp ? <T size={12} color={th.faint}><T size={12} color={dc(d1)}>{dTxt(d1)}</T> vs {prevName}{d2 !== null ? ' · ' : ''}{d2 !== null ? <T size={12} color={dc(d2)}>{dTxt(d2)}</T> : null}{d2 !== null ? ' vs avg' : ''}</T> : null}
        </View>
        {key === 'needs' && s.rent > 0 ? (
          <View style={{ backgroundColor: th.soft, borderRadius: 10, paddingVertical: 7, paddingHorizontal: 10, marginTop: 2 }}>
            <T size={12.5}>🏠 Rent is <T size={12.5} weight="bold">{money(s.rent, { decimals: 0 })} of your {money(s.target.needs, { decimals: 0 })}</T>{s.target.needs > s.rent ? `. That leaves ${money(round2(s.target.needs - s.rent), { decimals: 0 })} for the other needs.` : '.'}</T>
          </View>
        ) : null}
      </Pressable>
    );
  };
  return (
    <Card style={{ gap: 2 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <T size={11} weight="semi" color={th.faint} style={{ letterSpacing: 1.4 }}>YOUR SPLIT</T>
        <Pressable onPress={() => nav.push('split', {})} accessibilityRole="button" accessibilityLabel="Customise your split" style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10, borderWidth: 1, borderColor: th.line }}>
          <T size={12}>{aim.needs} / {aim.wants} / {aim.savings} · Customise</T>
        </Pressable>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 }}>
        <T size={12} color={th.faint} style={{ flex: 1 }}>{per === 'week' ? `${fmtShort(st.from)} to ${fmtShort(st.to)} · ` : ''}{s.pay ? `out of ${money(s.pay, { decimals: 0 })} pay` : 'No pay yet this ' + per}</T>
        <Seg small style={{ width: 150 }} items={[{ id: 'month', label: 'Month' }, { id: 'week', label: 'Week' }]} value={per} onChange={setPer} />
      </View>
      {row('needs', 'Needs', '🏠', th.lineA || th.accent, false)}
      {row('wants', 'Wants', '🎁', th.out, false)}
      {row('savings', 'Savings & debt', '🫙', th.gold, true)}
      <T size={11.5} color={th.faint} style={{ marginTop: 8 }}>Tap a part to see what's in it. Savings counts money into the jars and debt you paid back.</T>
    </Card>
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
