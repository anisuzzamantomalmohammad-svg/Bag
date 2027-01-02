// 2.6 extras on screen: notes on Home (backup, payday plan, bill went up,
// "still using it?", the no-wants streak), yearly bills, subscriptions,
// the year recap, and importing a bank's CSV file.
import React, { useMemo, useState } from 'react';
import { Platform, View } from 'react-native';
import { useApp } from '../state/store';
import { useNav } from '../nav';
import { Bubble, Button, Card, Row, Screen, T, useTheme, Press as Pressable } from '../ui/kit';
import { alpha, catColor } from '../lib/look';
import { addDays, fmtShort, monthLabel, parseYmd, today } from '../lib/dates';
import { perDay } from '../lib/plan';
import { fmt, round2 } from '../lib/money';
import { live } from '../lib/ledger';
import { backupAge, billsWentUp, parseBankCsv, paydayPlan, planBankImport, recapYear, subscriptions, wantStreak, yearRecap, yearlyBills } from '../lib/more26';
import { newId } from '../lib/ids';
import { Campfire, Orbits } from '../ui/scenes';
import { mixHex } from '../ui/worlds';

const m0 = (n) => fmt(n, { decimals: 0 });

function Note({ emoji, title, children, tint, onClose }) {
  const th = useTheme();
  return (
    <Card style={{ marginTop: 12, gap: 8, borderWidth: 1, borderColor: alpha(tint || th.link || th.accent, 0.35) }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <T size={16}>{emoji}</T>
        <T size={14.5} weight="semi" style={{ flex: 1 }}>{title}</T>
        {onClose ? <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close"><T size={14} color={th.faint}>✕</T></Pressable> : null}
      </View>
      {children}
    </Card>
  );
}

function Line({ left, right, color, bold }) {
  const th = useTheme();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 2 }}>
      <T size={13.5} color={color || th.ink} weight={bold ? 'semi' : undefined} style={{ flex: 1 }} numberOfLines={1}>{left}</T>
      <T size={13.5} color={color || th.ink} weight={bold ? 'semi' : undefined}>{right}</T>
    </View>
  );
}

/* ------------------------------ Payday ritual ------------------------------ */
// 2.7: when pay lands, one card walks you through it: each bill until the
// next payday held back, the jar topped up, and what's left a day. Ticking
// the jar step really moves the money (and shows in Records); tick again to
// undo it. Holding a bill just marks it as set aside.
function Ritual({ plan }) {
  const app = useApp();
  const th = useTheme();
  const { data, money } = app;
  const now = today();
  const done = (data.ritual || {})[plan.pay.id] || {};
  const jarMove = plan.jar ? live(data.records).find((r) => r.type === 'transfer' && r.toAccountId === plan.jar.id && r.date >= plan.pay.date && !r.deleted) : null;
  const steps = [
    ...plan.bills.slice(0, 6).map((b) => {
      const c = data.categories[b.categoryId];
      return { id: `bill:${b.name}:${b.date}`, label: `Keep ${money(b.amount)} for ${b.name || 'a bill'}`, sub: fmtShort(b.date, { weekday: true }), emoji: c && !c.deleted ? c.emoji : '🧾' };
    }),
    ...(plan.save > 0 && plan.jar ? [{ id: 'save', label: `Move ${money(plan.save)} to ${plan.jar.name}`, sub: `${(data.split || {}).savings || 15}% of pay · moves the money`, emoji: '🫙', jar: true }] : []),
  ];
  const isDone = (st) => (st.jar ? !!(jarMove || done.save) : !!done[st.id]);
  const all = steps.length && steps.every(isDone);
  const set = (patch) => app.update({ ritual: { ...(data.ritual || {}), [plan.pay.id]: { ...done, ...patch } } });
  const tick = (st) => {
    if (!st.jar) { set({ [st.id]: !done[st.id] }); return; }
    if (jarMove || done.save) {
      const id = (jarMove && jarMove.id) || done.save;
      if (id && data.records[id]) app.deleteRecord(id, { silent: true });
      set({ save: null });
      return;
    }
    const from = data.accounts[plan.pay.accountId];
    const id = app.saveRecord({ type: 'transfer', amount: plan.save, currency: from ? from.currency : data.homeCurrency, accountId: plan.pay.accountId, toAccountId: plan.jar.id, date: now, name: `Save from ${plan.pay.name || 'pay'}` });
    set({ save: typeof id === 'string' ? id : true });
    app.showToast(`${money(plan.save, { show: true })} moved to ${plan.jar.name}`);
  };
  return (
    <Note emoji="💼" title={all ? 'Payday plan · done' : `Payday plan · ${steps.filter(isDone).length} of ${steps.length} done`} tint={th.in} onClose={() => app.update({ payPlanDone: { ...(data.payPlanDone || {}), [plan.pay.id]: true } })}>
      <T size={13} color={th.muted}>{money(plan.amount)} came in. Go through it once, then it's sorted until {fmtShort(plan.until, { weekday: true })}.</T>
      {steps.map((st) => {
        const ok = isDone(st);
        return (
          <Pressable key={st.id} onPress={() => tick(st)} accessibilityRole="checkbox" accessibilityState={{ checked: ok }} accessibilityLabel={st.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 }}>
            <View style={{ width: 24, height: 24, borderRadius: 8, borderWidth: 1.5, borderColor: ok ? th.in : th.lineStrong, backgroundColor: ok ? th.in : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
              {ok ? <T size={13} weight="bold" color={th.bg}>✓</T> : null}
            </View>
            <T size={16}>{st.emoji}</T>
            <View style={{ flex: 1, opacity: ok ? 0.65 : 1 }}>
              <T size={13.5} numberOfLines={1}>{st.label}</T>
              <T size={11.5} color={st.jar ? th.gold : th.faint}>{st.sub}</T>
            </View>
          </Pressable>
        );
      })}
      <View style={{ borderTopWidth: 1, borderTopColor: th.line, paddingTop: 6 }}>
        <Line left={`Left to spend until ${fmtShort(plan.until, { weekday: true })}`} right={money(plan.left)} bold color={plan.left < 0 ? th.out : all ? th.in : th.ink} />
        <T size={12.5} color={th.faint}>{plan.left > 0 ? `That's ≈ ${m0(plan.perDay)} a day for ${plan.days} ${plan.days === 1 ? 'day' : 'days'}.` : 'Bills take all of it this time.'}</T>
      </View>
      {all ? <Button small kind="secondary" label="All sorted" onPress={() => app.update({ payPlanDone: { ...(data.payPlanDone || {}), [plan.pay.id]: true } })} /> : null}
    </Note>
  );
}

/* ------------------------------ Home notes ------------------------------ */
export function Notes26() {
  const app = useApp();
  const nav = useNav();
  const th = useTheme();
  const { data, flows, money } = app;
  const now = today();
  const backup = useMemo(() => backupAge(data), [data.lastSyncAt, data.lastDriveBackupAt, data.lastExportAt, data.backupNagDay]);
  const plan = useMemo(() => paydayPlan(data, { flows, now }), [flows, data.payPlanDone, data.repeats]);
  const ups = useMemo(() => billsWentUp(data), [data.records, data.billUpSeen]);
  const subs = useMemo(() => subscriptions(data, now).list.filter((s) => s.ask), [data.repeats, data.records, data.subsAsked]);
  const streak = useMemo(() => wantStreak(data, { flows, now }), [flows, data.categories]);
  const up = ups[0];
  const sub = subs[0];
  // 2.7: in the first week of a month, last month's story.
  const lastM = addDays(`${now.slice(0, 7)}-01`, -1).slice(0, 7);
  const storyMonth = Number(now.slice(8)) <= 7 && data.storySeen !== lastM && Object.keys(data.records || {}).length > 5 ? lastM : null;
  // 2.7: a free trial within 3 days of charging.
  const trial = live(data.repeats).filter((r) => r.trialEnds && !r.paused && r.trialEnds >= now && r.trialEnds <= addDays(now, 3)).sort((a, b) => (a.trialEnds < b.trialEnds ? -1 : 1))[0];
  const trialDays = trial ? Math.round((Date.parse(trial.trialEnds) - Date.parse(now)) / 86400000) : 0;
  // 2.7: on Fridays, what the weekend can take.
  const pd = useMemo(() => (parseYmd(now).getDay() === 5 && data.weekendSeen !== now ? perDay(data, { flows, homePerUnit: app.homePerUnit, now }) : null), [flows, data.weekendSeen, data.paydays]);
  const weekend = pd && pd.each > 0 ? { each: pd.each, amount: pd.each * Math.min(3, pd.days), next: pd.next.date } : null;
  return (
    <>
      {storyMonth ? (
        <Pressable onPress={() => nav.push('story', { month: storyMonth })} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12, minHeight: 48, paddingHorizontal: 14, borderRadius: 16, backgroundColor: alpha(th.link || th.accent, 0.14), borderWidth: 1, borderColor: alpha(th.link || th.accent, 0.3) }}>
          <T size={18}>▶︎</T>
          <T size={13.5} style={{ flex: 1 }}><T size={13.5} weight="semi">Your {monthLabel(storyMonth, true).split(' ')[0]} story</T> is ready · 6 screens</T>
          <Pressable onPress={() => app.update({ storySeen: storyMonth })} hitSlop={10} accessibilityRole="button" accessibilityLabel="Not now"><T size={14} color={th.faint}>✕</T></Pressable>
        </Pressable>
      ) : null}
      {plan ? <Ritual plan={plan} /> : null}
      {trial ? (
        <Note emoji="⏰" title={`${(trial.template || {}).name || 'A free trial'} starts charging ${trialDays === 0 ? 'today' : trialDays === 1 ? 'tomorrow' : `in ${trialDays} days`}`} tint={th.out}>
          <T size={13} color={th.muted}>Then {money((trial.template || {}).amount, { currency: (trial.template || {}).currency })} {trial.freq === 'year' ? 'a year' : 'a month'}, from {fmtShort(trial.trialEnds, { weekday: true })}. Cancel in its own app if you don't want it.</T>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button small kind="secondary" label="I cancelled it" style={{ flex: 1 }} onPress={() => { app.deleteRepeat(trial.id); app.showToast('Trial removed from Upcoming'); }} />
            <Button small label="Keep it" style={{ flex: 1 }} onPress={() => app.saveRepeat({ ...trial, trialEnds: null })} />
          </View>
        </Note>
      ) : null}
      {weekend ? (
        <Note emoji="🌤" title={`This weekend: about ${money(weekend.amount, { decimals: 0 })}`} tint={th.in} onClose={() => app.update({ weekendSeen: now })}>
          <T size={13} color={th.muted}>Friday to Sunday at {money(weekend.each, { decimals: 0 })} a day keeps you on plan until payday, {fmtShort(weekend.next, { weekday: true })}.</T>
        </Note>
      ) : null}
      {up ? (
        <Note emoji="💡" title={`${up.name} went up ${fmt(up.diff, { plus: true })}`} tint={th.warn}>
          <T size={13} color={th.muted}>{fmt(up.amount)} this time, usually {fmt(up.usual)} (last 4).</T>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button small label={`Update the repeat to ${fmt(up.amount, { decimals: up.amount % 1 ? 2 : 0 })}`} style={{ flex: 1 }} onPress={() => {
              const rep = data.repeats[up.repeatId];
              if (rep) app.saveRepeat({ id: rep.id, template: { ...(rep.template || {}), amount: up.amount } });
              app.update({ billUpSeen: { ...(data.billUpSeen || {}), [up.recordId]: true } });
              app.showToast(`${up.name} now repeats at ${fmt(up.amount)}`);
            }} />
            <Button small kind="secondary" label="Just this once" onPress={() => app.update({ billUpSeen: { ...(data.billUpSeen || {}), [up.recordId]: true } })} />
          </View>
        </Note>
      ) : null}
      {sub && !up ? (
        <Note emoji="🔁" title={`Still using ${sub.name || 'this'}?`}>
          <T size={13} color={th.muted}>{money(sub.each)} {sub.how.split(' · ')[0].toLowerCase()}, {money(sub.year)} a year. Paid {sub.paidCount} times.</T>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button small label="Yes, keep it" style={{ flex: 1 }} onPress={() => app.update({ subsAsked: { ...(data.subsAsked || {}), [sub.id]: now } })} />
            <Button small kind="secondary" label="Stop it" onPress={() => { app.update({ subsAsked: { ...(data.subsAsked || {}), [sub.id]: now } }); nav.push('repeat', { id: sub.id }); }} />
          </View>
        </Note>
      ) : null}
      {backup ? (
        <Note emoji="💾" title={backup.never ? 'No backup yet' : `Last backup ${backup.days} days ago`} onClose={() => app.update({ backupNagDay: now })}>
          <T size={13} color={th.muted}>Your records live on this phone. A copy keeps them safe if it's lost.</T>
          <Button small label={data.google ? 'Back up to Drive' : 'Export to Excel'} kind="secondary" onPress={async () => {
            if (data.google && app.backupNow) { await app.backupNow({ manual: true }); app.update({ backupNagDay: now }); } else nav.openSheet('export', {});
          }} />
        </Note>
      ) : null}
      {streak.now >= 2 ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12, minHeight: 40, paddingHorizontal: 14, borderRadius: 14, backgroundColor: th.solid ? mixHex(th.solid, th.gold || '#F5C35B', 0.12) : alpha(th.gold || '#F5C35B', 0.12) }}>
          <View style={{ width: 34, height: 34, overflow: 'hidden' }}><View style={{ transform: [{ scale: 0.62 }], marginLeft: -11, marginTop: -11 }}><Campfire days={streak.now} /></View></View>
          <T size={13.5} style={{ flex: 1 }}><T size={13.5} weight="semi">{streak.now} days, no wants</T>{streak.best > streak.now ? <T size={12.5} color={th.faint}> · best this month: {streak.best}</T> : streak.now >= 3 ? <T size={12.5} color={th.faint}> · your best this month</T> : null}</T>
        </View>
      ) : null}
    </>
  );
}

/* ------------------------------ Budgets: yearly bills ------------------------------ */
export function YearlyBillsCard() {
  const app = useApp();
  const nav = useNav();
  const th = useTheme();
  const { data, money } = app;
  const list = useMemo(() => yearlyBills(data), [data.repeats]);
  return (
    <Card style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <T size={13} weight="semi" color={th.muted}>Once a year</T>
        <Pressable onPress={() => nav.push('add', { type: 'expense', repeatPreset: 'custom', prefill: { categoryId: 'bills' } })} hitSlop={8}><T size={13} color={th.link || th.accent}>+ Add</T></Pressable>
      </View>
      {list.length ? list.map((b) => {
        const c = data.categories[b.categoryId];
        return (
          <Pressable key={b.id} onPress={() => nav.push('repeat', { id: b.id })} accessibilityRole="button" style={{ gap: 5 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <T size={14}>{c && !c.deleted ? `${c.emoji} ` : ''}{b.name}</T>
              <T size={14} weight="semi">{money(b.amount)}</T>
            </View>
            <View style={{ height: 6, borderRadius: 3, backgroundColor: th.soft, overflow: 'hidden' }}>
              <View style={{ width: `${Math.round(b.share * 100)}%`, height: 6, borderRadius: 3, backgroundColor: th.gold || th.accent }} />
            </View>
            <T size={12} color={th.faint}>Due {fmtShort(b.next, { weekday: true })} · put aside {money(b.perWeek)} a week · ≈ {money(b.put)} by now</T>
          </Pressable>
        );
      }) : <T size={13} color={th.faint}>Rego, insurance, a licence? Add it as a yearly repeat and Bag works out what to put aside each week.</T>}
    </Card>
  );
}

/* ------------------------------ Spending: subscriptions ------------------------------ */
export function SubsCard() {
  const app = useApp();
  const nav = useNav();
  const { data, money } = app;
  const s = useMemo(() => subscriptions(data), [data.repeats]);
  if (!s.list.length) return null;
  return (
    <Card pad={0} style={{ paddingHorizontal: 16 }}>
      <Row first label="🔁 Subscriptions" sub={`${s.list.filter((x) => !x.paused).length} on · ${money(s.month)} a month · ${money(s.year)} a year`} onPress={() => nav.push('subs')} />
    </Card>
  );
}

// 2.7: subscriptions as moons round what they cost a year, under the stars.
// A free trial about to charge pulses red until you say what you did.
export function SubscriptionsScreen() {
  const app = useApp();
  const nav = useNav();
  const th = useTheme();
  const { data, money } = app;
  const now = today();
  const s = useMemo(() => subscriptions(data), [data.repeats, data.records]);
  const on = s.list.filter((x) => !x.paused);
  const trials = live(data.repeats).filter((r) => r.trialEnds && r.trialEnds >= now && !r.paused);
  const trialIds = new Set(trials.map((r) => r.id));
  const max = Math.max(1, ...on.map((x) => x.year));
  const items = on.slice(0, 7).map((x, i) => ({ color: ['#5FE0B9', '#F59199', '#9CC2FF', '#F5CD85', '#B9A6FF', '#7FD8FF', '#E8B48A'][i % 7], size: 7 + (x.year / max) * 9, trial: trialIds.has(x.id) }));
  return (
    <Screen title="Subscriptions" world="space">
      <Card pad={8}>
        <Orbits items={items} centre={money(s.year, { decimals: 0 })} sub="a year" />
        <T size={12} color={th.faint} center>{on.length} running · {money(s.month)} a month</T>
      </Card>
      {trials.map((r) => {
        const t = r.template || {};
        const days = Math.max(0, Math.round((Date.parse(r.trialEnds) - Date.parse(now)) / 86400000));
        return (
          <Card key={r.id} style={{ gap: 8, borderWidth: 1, borderColor: alpha(th.out, 0.45) }}>
            <T size={14.5} weight="semi">{t.name || 'Free trial'} trial ends {days === 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`}</T>
            <T size={13} color={th.muted}>Then {money(t.amount, { currency: t.currency })} {r.freq === 'year' ? 'a year' : r.freq === 'week' ? 'a week' : 'a month'}, from {fmtShort(r.trialEnds, { weekday: true })}. Cancel in its own app before then if you don't want it.</T>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button small kind="secondary" label="I cancelled it" style={{ flex: 1 }} onPress={() => { app.deleteRepeat(r.id); app.showToast(`${t.name || 'Trial'} removed`); }} />
              <Button small label="Keep it" style={{ flex: 1 }} onPress={() => { app.saveRepeat({ ...r, trialEnds: null }); app.showToast(`${t.name || 'It'} stays · ${money(t.amount, { currency: t.currency })} from ${fmtShort(r.trialEnds)}`); }} />
            </View>
          </Card>
        );
      })}
      {s.list.length ? (
        <Card pad={0} style={{ paddingHorizontal: 16 }}>
          {s.list.map((x, i) => {
            const c = data.categories[x.categoryId];
            const dot = x.paused ? th.faint : items[on.indexOf(x)] ? items[on.indexOf(x)].color : th.faint;
            return (
              <Row key={x.id} first={i === 0} left={<View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: dot }} />}
                label={x.name || (c ? c.name : 'Repeat')}
                sub={`${money(x.each)} · ${x.how}${x.paused ? ' · paused' : x.next ? ` · next ${fmtShort(x.next)}` : ''}${trialIds.has(x.id) ? ' · free trial' : x.ask ? ' · still using it?' : ''}`}
                value={`${money(x.year, { decimals: 0 })} a year`} onPress={() => nav.push('repeat', { id: x.id })} />
            );
          })}
        </Card>
      ) : <Card><T color={th.faint}>No repeats yet besides rent and bills.</T></Card>}
      <T size={12.5} color={th.faint} style={{ marginHorizontal: 4 }}>Every spending repeat except Rent and Bills. Bigger yearly cost, wider orbit. Tap one to change, pause or stop it, or to mark a free trial.</T>
    </Screen>
  );
}

/* ------------------------------ Reports: year recap ------------------------------ */
export function YearRecapCard({ year: forced }) {
  const app = useApp();
  const th = useTheme();
  const { data, flows, money } = app;
  const year = forced || recapYear();
  const r = useMemo(() => (year ? yearRecap(data, year, { flows }) : null), [flows, year]);
  if (!r) return null;
  // You can put it away; the same figures stay in the year report.
  if (!forced && String(data.recapHidden) === String(year)) return null;
  const cat = (id) => data.categories[id];
  return (
    <Card style={{ gap: 6, borderWidth: 1, borderColor: alpha(th.gold || '#F5C35B', 0.4) }}>
      {!forced ? (
        <Pressable onPress={() => { app.update({ recapHidden: year }); app.showToast && app.showToast(`Put away. ${year}'s figures stay in the Year report`); }} hitSlop={12} accessibilityRole="button" accessibilityLabel={`Hide ${year} in Bag`} style={{ position: 'absolute', right: 10, top: 10, width: 44, height: 44, alignItems: 'center', justifyContent: 'center', zIndex: 2 }}>
          <T size={18} color={th.faint}>✕</T>
        </Pressable>
      ) : null}
      <T size={12} color={th.faint}>From {fmtShort(r.since)}</T>
      <T serif size={24}>{year} in Bag</T>
      <Line left="Cash in" right={money(r.in)} color={th.in} />
      <Line left="Cash out" right={money(r.out)} color={th.out} />
      <Line left="Into the jars" right={money(r.jars)} color={th.gold} />
      <Line left="Kept" right={money(r.kept, { plus: true })} bold />
      <View style={{ borderTopWidth: 1, borderTopColor: th.line, marginTop: 4, paddingTop: 6, gap: 2 }}>
        <Line left="Top 3" right={r.top.map((id) => (cat(id) ? `${cat(id).emoji} ${cat(id).name}` : '')).filter(Boolean).join(' · ')} />
        {r.cheapest ? <Line left="Cheapest month" right={`${monthLabel(r.cheapest.month, true).split(' ')[0]} · ${m0(r.cheapest.total)}`} /> : null}
        {r.biggest ? <Line left="Biggest month" right={`${monthLabel(r.biggest.month, true).split(' ')[0]} · ${m0(r.biggest.total)}`} /> : null}
        <Line left="Best streak, no wants" right={`${r.bestStreak} days`} />
        <Line left="Records added" right={String(r.records)} />
      </View>
    </Card>
  );
}

/* ------------------------------ Import from bank ------------------------------ */
async function pickCsv() {
  const DocumentPicker = require('expo-document-picker');
  const res = await DocumentPicker.getDocumentAsync({ type: ['text/csv', 'text/comma-separated-values', 'application/vnd.ms-excel', '*/*'], copyToCacheDirectory: true, multiple: false });
  if (res.canceled || !res.assets || !res.assets[0]) return null;
  const a = res.assets[0];
  let text;
  if (Platform.OS === 'web') text = await (await fetch(a.uri)).text();
  else { const FS = require('expo-file-system/legacy'); text = await FS.readAsStringAsync(a.uri); }
  return { name: a.name || 'bank.csv', text };
}

export function BankImportScreen() {
  const app = useApp();
  const nav = useNav();
  const th = useTheme();
  const { data, money } = app;
  const banks = live(data.accounts);
  const [accountId, setAccountId] = useState((banks.find((a) => a.kind === 'bank') || banks[0] || {}).id || null);
  const [file, setFile] = useState(null);
  const [err, setErr] = useState('');
  const [cats, setCats] = useState({});
  const [skip, setSkip] = useState({});
  const [showDup, setShowDup] = useState(false);
  const plan = useMemo(() => (file && accountId ? planBankImport(data, file.rows, accountId) : null), [file, accountId, data.records]);
  const acc = accountId ? data.accounts[accountId] : null;
  const choose = async () => {
    setErr('');
    try {
      const f = await pickCsv();
      if (!f) return;
      const p = parseBankCsv(f.text);
      if (!p.rows.length) { setErr("Bag couldn't find transactions in that file. Export it from your bank as CSV, with Date and Amount columns."); setFile(null); return; }
      setFile({ name: f.name, bank: p.bank, rows: p.rows });
      setCats({});
      setSkip({});
    } catch (e) {
      setErr("Couldn't open that file.");
    }
  };
  const take = plan ? plan.fresh.filter((x) => !skip[x.key]) : [];
  const add = () => {
    const t = Date.now();
    const records = {};
    take.forEach((x) => {
      const id = newId('r');
      const categoryId = cats[x.key] || x.categoryId || (x.type === 'income' ? 'untracked-in' : 'untracked');
      records[id] = {
        id, type: x.type, amount: round2(x.amount), name: x.name, description: x.memo || '', categoryId, date: x.date, accountId,
        currency: acc ? acc.currency : data.homeCurrency, rate: 1, status: x.type === 'income' ? 'received' : 'paid', tags: [], fromBank: true, createdAt: t, updatedAt: t,
      };
    });
    app.applyImport({ records, accounts: {}, categories: {} });
    app.showToast(`Added ${take.length} ${take.length === 1 ? 'record' : 'records'}`);
    nav.pop();
  };
  return (
    <Screen title="Import from bank" footer={plan && take.length ? <Button label={`Add ${take.length} ${take.length === 1 ? 'record' : 'records'}`} onPress={add} /> : null}>
      <T size={13.5} color={th.muted} style={{ marginHorizontal: 4 }}>Works with ANZ, ASB, BNZ, Kiwibank and Westpac CSV files. Bag guesses the category from what you picked last time for the same name and skips anything already entered.</T>
      <Card pad={0} style={{ paddingHorizontal: 16 }}>
        <Row first label="Into" value={acc ? acc.name : 'Pick an account'} onPress={() => nav.openSheet('account', { title: 'Into which account?', onPick: setAccountId })} />
      </Card>
      <Button label={file ? 'Choose another file' : 'Choose a CSV file'} icon="upload" kind={file ? 'secondary' : 'primary'} onPress={choose} />
      {err ? <T color={th.warn}>{err}</T> : null}
      {plan ? (
        <>
          <Card style={{ gap: 4 }}>
            <T size={13} color={th.faint}>{file.name}{file.bank && file.bank !== 'Bank' ? ` · looks like ${file.bank}` : ''} · into {acc ? acc.name : ''}</T>
            <Line left="In the file" right={String(plan.items.length)} />
            <Line left="Already in Bag" right={String(plan.dupCount)} color={th.faint} />
            <Line left="New" right={String(plan.fresh.length)} bold />
          </Card>
          <Card pad={0} style={{ paddingHorizontal: 16 }}>
            {plan.fresh.map((x, i) => {
              const cid = cats[x.key] || x.categoryId;
              const c = cid ? data.categories[cid] : null;
              const off = !!skip[x.key];
              return (
                <Row key={x.key} first={i === 0} left={<Pressable onPress={() => setSkip({ ...skip, [x.key]: !off })} hitSlop={8} accessibilityRole="checkbox" accessibilityState={{ checked: !off }}><T size={18} color={off ? th.faint2 : th.in}>{off ? '○' : '✓'}</T></Pressable>}
                  label={x.name} sub={`${fmtShort(x.date, { weekday: true })} · ${c ? `${c.emoji} ${c.name}` : 'Pick a category'}`}
                  value={<T size={14} color={x.type === 'income' ? th.in : th.out} style={{ opacity: off ? 0.4 : 1 }}>{money(x.type === 'income' ? x.amount : -x.amount, { plus: x.type === 'income' })}</T>}
                  onPress={() => nav.openSheet('category', { kind: x.type === 'income' ? 'income' : 'expense', value: cid, onPick: (v) => setCats((m) => ({ ...m, [x.key]: v })) })} chevron={false} />
              );
            })}
            {!plan.fresh.length ? <T color={th.faint} style={{ paddingVertical: 14 }}>Everything in this file is already in Bag.</T> : null}
          </Card>
          {plan.dupCount ? <Pressable onPress={() => setShowDup(!showDup)}><T size={13} color={th.link || th.accent} center>{showDup ? 'Hide' : 'Show'} the {plan.dupCount} already in Bag</T></Pressable> : null}
          {showDup ? (
            <Card pad={0} style={{ paddingHorizontal: 16 }}>
              {plan.items.filter((x) => x.dup).map((x, i) => <Row key={x.key} first={i === 0} label={x.name} sub={fmtShort(x.date, { weekday: true })} value={money(x.type === 'income' ? x.amount : -x.amount)} chevron={false} />)}
            </Card>
          ) : null}
          <T size={12} color={th.faint} style={{ marginHorizontal: 4 }}>Tap a row to change its category, ✓ to leave it out. Records without a category go in as Untracked.</T>
        </>
      ) : null}
    </Screen>
  );
}
