// 2.6 extras on screen: notes on Home (backup, payday plan, bill went up,
// "still using it?", the no-wants streak), yearly bills, subscriptions,
// the year recap, and importing a bank's CSV file.
import React, { useMemo, useState } from 'react';
import { Platform, View } from 'react-native';
import { useApp } from '../state/store';
import { useNav } from '../nav';
import { Bubble, Button, Card, Row, Screen, T, useTheme, Press as Pressable } from '../ui/kit';
import { alpha, catColor } from '../lib/look';
import { fmtShort, monthLabel, today } from '../lib/dates';
import { fmt, round2 } from '../lib/money';
import { live } from '../lib/ledger';
import { backupAge, billsWentUp, parseBankCsv, paydayPlan, planBankImport, recapYear, subscriptions, wantStreak, yearRecap, yearlyBills } from '../lib/more26';
import { newId } from '../lib/ids';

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
  const streak = useMemo(() => wantStreak(data, { flows, now }), [flows]);
  const up = ups[0];
  const sub = subs[0];
  return (
    <>
      {plan ? (
        <Note emoji="💼" title="Payday plan" tint={th.in} onClose={() => app.update({ payPlanDone: { ...(data.payPlanDone || {}), [plan.pay.id]: true } })}>
          <T size={13} color={th.muted}>{money(plan.amount)} came in. Here's where it goes until {fmtShort(plan.until, { weekday: true })}.</T>
          {plan.bills.slice(0, 5).map((b, i) => {
            const c = data.categories[b.categoryId];
            return <Line key={`${b.name}${i}`} left={`${c && !c.deleted ? `${c.emoji} ` : ''}${b.name}, ${fmtShort(b.date, { weekday: true })}`} right={`−${fmt(b.amount)}`} />;
          })}
          {plan.bills.length > 5 ? <T size={12} color={th.faint}>+ {plan.bills.length - 5} more · {money(plan.billsTotal)} in bills</T> : null}
          {plan.save > 0 && plan.jar ? <Line left={`🫙 Into ${plan.jar.name} (${(data.split || {}).savings || 15}% of pay)`} right={`−${fmt(plan.save)}`} color={th.gold} /> : null}
          <View style={{ borderTopWidth: 1, borderTopColor: th.line, paddingTop: 6 }}>
            <Line left="Left until next pay" right={money(plan.left)} bold color={plan.left < 0 ? th.out : th.ink} />
            <T size={12.5} color={th.faint}>{plan.left > 0 ? `That's ≈ ${m0(plan.perDay)} a day for ${plan.days} ${plan.days === 1 ? 'day' : 'days'}.` : 'Bills take all of it this time.'}</T>
          </View>
          {plan.save > 0 && plan.jar && plan.pay.accountId ? (
            <Button small label={`Move ${m0(plan.save)} to ${plan.jar.name}`} kind="secondary" onPress={() => {
              const from = data.accounts[plan.pay.accountId];
              app.saveRecord({ type: 'transfer', amount: plan.save, currency: from ? from.currency : data.homeCurrency, accountId: plan.pay.accountId, toAccountId: plan.jar.id, date: now, name: `Save from ${plan.pay.name || 'pay'}` });
              app.update({ payPlanDone: { ...(data.payPlanDone || {}), [plan.pay.id]: true } });
              app.showToast(`${m0(plan.save)} moved to ${plan.jar.name}`);
            }} />
          ) : null}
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
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12, minHeight: 40, paddingHorizontal: 14, borderRadius: 14, backgroundColor: alpha(th.gold || '#F5C35B', 0.12) }}>
          <T size={15}>🔥</T>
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

export function SubscriptionsScreen() {
  const app = useApp();
  const nav = useNav();
  const th = useTheme();
  const { data, money } = app;
  const s = useMemo(() => subscriptions(data), [data.repeats, data.records]);
  return (
    <Screen title="Subscriptions">
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Card style={{ flex: 1 }}><T size={12} color={th.faint}>A month</T><T serif size={26}>{money(s.month)}</T></Card>
        <Card style={{ flex: 1 }}><T size={12} color={th.faint}>A year</T><T serif size={26}>{money(s.year)}</T></Card>
      </View>
      {s.list.length ? (
        <Card pad={0} style={{ paddingHorizontal: 16 }}>
          {s.list.map((x, i) => {
            const c = data.categories[x.categoryId];
            return (
              <Row key={x.id} first={i === 0} left={c && !c.deleted ? <Bubble emoji={c.emoji} color={catColor(c)} size={34} /> : null}
                label={x.name || (c ? c.name : 'Repeat')}
                sub={`${money(x.each)} · ${x.how}${x.paused ? ' · paused' : x.next ? ` · next ${fmtShort(x.next)}` : ''}${x.ask ? ' · still using it?' : ''}`}
                value={`${m0(x.year)}/yr`} onPress={() => nav.push('repeat', { id: x.id })} />
            );
          })}
        </Card>
      ) : <Card><T color={th.faint}>No repeats yet besides rent and bills.</T></Card>}
      <T size={12.5} color={th.faint} style={{ marginHorizontal: 4 }}>Every spending repeat except Rent and Bills. Tap one to change, pause or stop it. Every 6 months each one asks "still using it?" once on Home.</T>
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
  const cat = (id) => data.categories[id];
  return (
    <Card style={{ gap: 6, borderWidth: 1, borderColor: alpha(th.gold || '#F5C35B', 0.4) }}>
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
