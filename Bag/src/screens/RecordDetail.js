// One record. Tap the name, amount, category, date or account to change it
// right here; the pencil opens the full form for repeats and splits.
import React, { useMemo, useState } from 'react';
import { Alert, Image, Modal, Platform, View } from 'react-native';
import { useApp } from '../state/store';
import { useNav } from '../nav';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Bubble, Button, Card, Icon, Row, Screen, T, useTheme, Press as Pressable } from '../ui/kit';
import { accountEmoji, catColor } from '../lib/look';
import { IconButton, RecordRow, recordAmount, recordEmoji, useRecordActions } from '../ui/parts';
import { TYPE_LABEL, displayName, flowsOf, homeOf, isOpen, isPending, kindOf, leftOf, liveRecords, paidOf, paymentsOf, rateOf, statusOf, byNewest } from '../lib/ledger';
import { describe } from '../lib/repeats';
import { addDays, daysBetween, fmtDate, today, ymd } from '../lib/dates';
import { fmt, fmtApprox, parseAmount, round2 } from '../lib/money';
import { pickPhoto } from '../lib/photos';
import { ItemsCard } from './Shop';
import { hoursFor } from '../lib/more26';
import { abroadCost } from '../lib/abroad';

// 2.7: what a transfer abroad really cost against the market rate.
function AbroadCard({ r }) {
  const app = useApp();
  const th = useTheme();
  const c = abroadCost(r, app.homePerUnit);
  if (!c) return null;
  return (
    <Card pad={0} style={{ paddingHorizontal: 16 }}>
      <Row first label="🌏 Sent abroad" sub={c.service || null} value={app.money(c.sent)} chevron={false} />
      <Row label="They got" value={`${fmt(c.got, { decimals: 0 })} ${c.gotCurrency}`} chevron={false} />
      <Row label="Your rate" value={`${c.rate} ${c.gotCurrency} per ${app.data.homeCurrency}`} chevron={false} />
      {c.market !== null ? <Row label="At the market rate" sub="What they'd have got with no fee or markup" value={app.money(c.market)} chevron={false} /> : null}
      {c.cost !== null ? <Row label="Real cost" value={<T size={14} weight="semi" color={c.cost > 0 ? th.warn : th.in}>{app.money(c.cost)} · {c.pct}%</T>} chevron={false} /> : <Row label="Real cost" sub={`No market rate for ${c.gotCurrency} yet`} chevron={false} />}
    </Card>
  );
}

function countsAs(r) {
  const f = flowsOf({ ...r, status: isPending(r) ? 'paid' : r.status });
  const k = kindOf(r);
  if (r.type === 'transfer') return isPending(r) ? 'Neither, and it moves nothing until you mark it moved' : 'Neither: money moved between your accounts';
  if (r.type === 'iowe' && k === 'borrowed') return 'Neither: borrowed money is not cash in';
  if (r.type === 'owed' && k === 'lent') return 'Neither: lent money is not cash out';
  if (r.type === 'iowe') return isOpen(r) ? 'Cash out, once you mark it paid' : 'Cash out, on the day you paid';
  if (r.type === 'owed') return isOpen(r) ? 'Cash in, once it arrives' : 'Cash in, on the day it arrived';
  if (isPending(r)) return `${r.type === 'income' ? 'Cash in' : 'Cash out'}, once you mark it ${r.type === 'income' ? 'received' : 'paid'}. Nothing until then.`;
  return f.some((x) => x.count === 'income') ? 'Cash in' : 'Cash out';
}

export default function RecordDetail({ id }) {
  const app = useApp();
  const nav = useNav();
  const th = useTheme();
  const { data } = app;
  const r = data.records[id];
  const [more, setMore] = useState(false);
  const [viewing, setViewing] = useState(null);
  const { remove } = useRecordActions();
  const same = useMemo(() => {
    if (!r || !r.name) return [];
    const k = r.name.trim().toLowerCase();
    return liveRecords(data).filter((x) => x.id !== r.id && x.status !== 'skipped' && (x.name || '').trim().toLowerCase() === k).sort(byNewest);
  }, [data.records, id]);

  if (!r || r.deleted) {
    return (
      <Screen title="Record">
        <Card><T color={th.muted}>This record was deleted.</T></Card>
      </Screen>
    );
  }

  const home = data.homeCurrency;
  const amt = recordAmount(r);
  const color = amt.muted ? th.faint : amt.kind === 'in' ? th.in : amt.kind === 'out' ? th.out : th.ink;
  const cat = r.categoryId ? data.categories[r.categoryId] : null;
  const acc = r.accountId ? data.accounts[r.accountId] : null;
  const toAcc = r.toAccountId ? data.accounts[r.toAccountId] : null;
  const settleAcc = r.settledAccountId ? data.accounts[r.settledAccountId] : null;
  const rep = r.repeatId ? data.repeats[r.repeatId] : null;
  const status = statusOf(r);
  const debt = r.type === 'iowe' || r.type === 'owed';
  const open = isOpen(r);
  const foreign = r.currency && r.currency !== home;
  const sec = app.second(homeOf(r), 'record');
  const pending = isPending(r);
  const money = r.type === 'expense' || r.type === 'income' || r.type === 'transfer';
  const statusColor = status === 'Overdue' || status === 'Upcoming' || status === 'Open' ? th.warn : th.muted;
  const photos = (data.photos || {})[r.id] || [];
  const sameTotal = same.reduce((s, x) => s + homeOf(x), 0) + homeOf(r);

  // Change one thing and save straight away.
  const set = (patch) => app.saveRecord({ ...r, ...patch });
  const editName = () => nav.openSheet('text', { title: 'Name', value: r.name, placeholder: cat && !cat.deleted ? cat.name : 'Name', onPick: (v) => set({ name: v }) });
  const editAmount = () => nav.openSheet('text', { title: 'Amount', value: String(r.amount), number: true, placeholder: '0.00', onPick: (v) => { const n = parseAmount(v); if (n > 0) set({ amount: n }); } });
  const editCategory = () => nav.openSheet('category', { kind: r.type === 'income' || (r.type === 'owed' && kindOf(r) === 'work') ? 'income' : 'expense', value: r.categoryId, onPick: (cid) => set({ categoryId: cid }) });
  const editAccount = (key, title, exclude) => nav.openSheet('account', { title, value: r[key], exclude, onPick: (aid) => set({ [key]: aid }) });
  const tone = cat && !cat.deleted ? catColor(cat) : r.type === 'transfer' ? th.chipOn : debt ? '#B79CF0' : color;
  const an = (a) => (a && !a.deleted ? `${accountEmoji(a)} ${a.name}` : 'Choose');
  const showBadge = status && !(status === 'Paid' || status === 'Received');

  return (
    <Screen title="" right={<IconButton name="edit-2" label="Edit" onPress={() => nav.push('add', { id: r.id })} />}>
      <View style={{ alignItems: 'center', gap: 6, paddingTop: 18, paddingBottom: 18, borderRadius: 26, overflow: 'hidden' }}>
        <Svg style={{ position: 'absolute', top: 0, left: 0 }} width="100%" height="100%" pointerEvents="none">
          <Defs><LinearGradient id="rdg" x1="0" y1="0" x2="0.4" y2="1"><Stop offset="0" stopColor={tone} stopOpacity={0.22} /><Stop offset="1" stopColor={tone} stopOpacity={0.02} /></LinearGradient></Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#rdg)" />
        </Svg>
        <Bubble emoji={recordEmoji(r, data.categories)} color={tone} size={60} />
        <Pressable onPress={editName} accessibilityRole="button" accessibilityLabel={`Name: ${displayName(r, data)}. Tap to change`} hitSlop={6}>
          <T size={18} weight="semi" center>{displayName(r, data)}</T>
        </Pressable>
        <Pressable onPress={editAmount} accessibilityRole="button" accessibilityLabel="Amount. Tap to change" hitSlop={4}>
          <T size={38} serif color={color} style={{ letterSpacing: -0.3 }}>{app.money(amt.value, { currency: r.currency, plus: amt.kind === 'in', decimals: Math.abs(amt.value) >= 100000 ? 0 : undefined })}</T>
        </Pressable>
        {r.type === 'expense' && hoursFor(data, homeOf(r)) ? <T size={13} color={th.faint}>{hoursFor(data, homeOf(r))}</T> : null}
        {foreign ? <T size={13} color={r.rate === null ? th.warn : th.faint}>{r.rate === null ? 'Rate not in yet: not counted until it comes in, or tap Edit to type one' : `≈ ${app.money(homeOf(r))} ${home} at ${fmt(r.rate, { decimals: 4 })}${r.rateCheck ? ' · rate to check' : ''}`}</T>
          : sec ? <T size={13} color={th.faint}>{fmtApprox(sec.amount, sec.currency)}</T> : null}
        {showBadge ? (
          <View style={{ paddingHorizontal: 12, paddingVertical: 4, borderRadius: 999, backgroundColor: pending || status === 'Open' || status === 'Overdue' ? th.warnSoft : th.soft, marginTop: 2 }}>
            <T size={13} weight="medium" color={statusColor}>{status}{r.status === 'settled' && r.settledDate ? ` · ${fmtDate(r.settledDate)}` : pending ? ` · ${fmtDate(r.date, { weekday: true, year: false })}` : ''}</T>
          </View>
        ) : null}
      </View>

      {pending ? (
        <>
          <Button label={r.type === 'income' ? 'Mark received' : r.type === 'transfer' ? 'Mark moved' : 'Mark paid'} onPress={() => app.markPaid(r.id)} />
          <Pressable onPress={() => nav.openSheet('confirm', { id: r.id })} accessibilityRole="button" hitSlop={6} style={{ alignSelf: 'center', marginTop: -4 }}>
            <T size={13} weight="medium" color={th.accent}>{r.type === 'income' ? 'Got a different amount?' : 'Paid a different amount?'}</T>
          </Pressable>
        </>
      ) : null}
      {money && !pending && r.status !== 'skipped' ? <Button label={r.type === 'income' ? 'Not received yet' : r.type === 'transfer' ? 'Not moved yet' : 'Not paid yet'} kind="secondary" onPress={() => app.unpay(r.id)} /> : null}
      {debt ? (() => {
        const left = leftOf(r);
        const paid = paidOf(r);
        const share = r.amount > 0 ? Math.min(1, (r.status === 'settled' ? r.amount : paid) / r.amount) : 0;
        const pays = paymentsOf(r).slice().sort((a, b) => (a.date < b.date ? 1 : -1));
        const removeP = (p) => {
          const go = () => app.removePayment(r.id, p.id);
          if (Platform.OS === 'web') { go(); return; }
          Alert.alert('Remove this payment?', `${app.money(p.amount, { currency: p.currency })} on ${fmtDate(p.date)}`, [{ text: 'Keep', style: 'cancel' }, { text: 'Remove', style: 'destructive', onPress: go }]);
        };
        return (
          <>
            <Card style={{ alignItems: 'center' }}>
              <T size={11} color={th.faint} style={{ letterSpacing: 1.4 }}>{r.type === 'iowe' ? 'LEFT TO PAY' : 'LEFT TO GET BACK'}</T>
              <T serif size={32}>{app.money(left, { currency: r.currency, decimals: left >= 100000 ? 0 : undefined })}</T>
              {foreign && left > 0 ? <T size={13} color={th.faint}>≈ {app.money(left * rateOf(r))} {home}{r.dueDate ? ` · by ${fmtDate(r.dueDate, { year: true })}` : ''}</T> : r.dueDate && left > 0 ? <T size={13} color={th.faint}>by {fmtDate(r.dueDate, { year: true })}</T> : null}
              <View style={{ alignSelf: 'stretch', height: 8, borderRadius: 4, backgroundColor: th.soft, overflow: 'hidden', marginTop: 12 }}>
                <View style={{ width: `${Math.round(share * 1000) / 10}%`, height: '100%', borderRadius: 4, backgroundColor: th.in }} />
              </View>
              <T size={12.5} color={th.muted} style={{ marginTop: 6 }}>{app.money(r.status === 'settled' ? r.amount : paid, { currency: r.currency, decimals: r.amount >= 100000 ? 0 : undefined })} {r.type === 'iowe' ? 'paid' : 'back'} of {app.money(r.amount, { currency: r.currency, decimals: r.amount >= 100000 ? 0 : undefined })} · {Math.round(share * 100)}%</T>
            </Card>
            {open ? <Button label={r.type === 'iowe' ? 'Pay some back' : 'Got some back'} onPress={() => nav.openSheet('paydebt', { id: r.id })} /> : null}
            {open && r.type === 'iowe' && left > 0 ? <Payoff leftHome={round2(left * rateOf(r))} due={r.dueDate} /> : null}
            {open ? (
              <Pressable onPress={() => nav.openSheet('settle', { id: r.id })} accessibilityRole="button" hitSlop={6} style={{ alignSelf: 'center', marginTop: -4 }}>
                <T size={13} weight="medium" color={th.accent}>{r.type === 'iowe' ? 'Paid it all back' : 'Got it all back'}</T>
              </Pressable>
            ) : null}
            {pays.length ? (
              <>
                <T size={13} weight="semi" color={th.muted} style={{ marginHorizontal: 4 }}>{r.type === 'iowe' ? 'Paid back' : 'Got back'}</T>
                <Card pad={0} style={{ paddingHorizontal: 16 }}>
                  {pays.map((p, i) => {
                    const a = p.accountId ? data.accounts[p.accountId] : null;
                    return (
                      <Row key={p.id} first={i === 0} label={a ? `${r.type === 'iowe' ? 'From' : 'Into'} ${a.name}` : 'Not from an account'}
                        sub={`${fmtDate(p.date, { weekday: true, year: false })}${p.currency !== r.currency ? ` · ${app.money(p.amount, { currency: p.currency })}` : ''}`}
                        value={app.money(p.debtAmount, { currency: r.currency })} valueColor={th.in} onPress={() => removeP(p)} chevron={false} />
                    );
                  })}
                </Card>
                <T size={12} color={th.faint} style={{ marginHorizontal: 4 }}>Each one is a {r.type === 'iowe' ? 'Cash out from' : 'Cash in to'} that account on that day. Tap one to remove it.</T>
              </>
            ) : null}
          </>
        );
      })() : null}
      {r.type === 'expense' ? <ItemsCard r={r} /> : null}
      {r.abroad ? <AbroadCard r={r} /> : null}
      {r.refundOf && data.records[r.refundOf] && !data.records[r.refundOf].deleted ? (
        <Card pad={0} style={{ paddingHorizontal: 16 }}>
          <Row first label="Refund for" value={displayName(data.records[r.refundOf], data)} sub={`Comes off ${((data.categories[r.refundCat] || {}).name) || 'that category'}, not counted as income`} onPress={() => nav.push('record', { id: r.refundOf })} />
        </Card>
      ) : null}
      {debt && r.status === 'settled' ? <Button label={r.type === 'iowe' ? 'Not paid back yet' : 'Not back yet'} kind="secondary" onPress={() => app.reopenRecord(r.id)} /> : null}

      <Card pad={0} style={{ paddingHorizontal: 16 }}>
        <Row first label="Kind" value={debt ? `People · ${TYPE_LABEL[r.type]}` : TYPE_LABEL[r.type]} />
        {r.type !== 'transfer' && !debt ? <Row label="Category" value={cat && !cat.deleted ? `${cat.emoji} ${cat.name}` : 'Choose'} onPress={editCategory} /> : null}
        {debt ? <Row label="Added" value={fmtDate(r.date, { weekday: true })} /> : <Row label={pending ? 'Due' : 'Date'} value={fmtDate(r.date, { weekday: true })} onPress={() => nav.openSheet('date', { value: r.date, onPick: (d) => d && set({ date: d }) })} />}
        {debt ? <Row label="Pay back by" value={r.dueDate ? fmtDate(r.dueDate, { weekday: true }) : 'No date'} valueColor={status === 'Overdue' ? th.out : undefined} onPress={() => nav.openSheet('date', { long: true,  value: r.dueDate || r.date, title: 'Pay back by', onPick: (d) => d && set({ dueDate: d }) })} /> : null}
        {r.who ? <Row label={r.type === 'iowe' ? 'To' : 'Who'} value={r.who} /> : null}
        {r.type === 'transfer' ? (
          <>
            <Row label="From" value={acc ? an(acc) : '?'} onPress={() => editAccount('accountId', 'From', [r.toAccountId])} />
            <Row label="To" value={toAcc ? `${an(toAcc)}${r.toAmount ? ` · ${app.money(r.toAmount, { currency: r.toCurrency })}` : ''}` : '?'} onPress={() => editAccount('toAccountId', 'To', [r.accountId])} />
          </>
        ) : (
          debt && !acc ? <Row label="Account" value="None, just keeping track" /> : <Row label={r.type === 'income' || (r.type === 'iowe' && kindOf(r) === 'borrowed') ? 'Into' : r.type === 'owed' && kindOf(r) === 'work' ? 'Into' : 'Paid from'} value={an(acc)} onPress={() => editAccount('accountId', 'Account')} />
        )}
        {r.status === 'settled' && settleAcc && settleAcc.id !== r.accountId ? <Row label={r.type === 'iowe' ? 'Paid from' : 'Paid into'} value={settleAcc.name} /> : null}
        {rep ? <Row label="Repeats" value={rep.deleted ? 'Stopped' : rep.paused ? 'Paused' : describe(rep)} onPress={!rep.deleted ? () => nav.push('repeat', { id: rep.id }) : undefined} /> : null}
        {r.splitWith ? <Row label="Split with" value={`${r.splitWith} · your share`} /> : null}
        {r.splitOf && data.records[r.splitOf] && !data.records[r.splitOf].deleted ? <Row label="Split from" value={data.records[r.splitOf].name || 'Expense'} onPress={() => nav.push('record', { id: r.splitOf })} /> : null}
        <Row label="Description" sub={r.description || undefined} value={r.description ? undefined : 'Add'} onPress={() => nav.openSheet('text', { title: 'Description', value: r.description, placeholder: 'Optional', clearLabel: r.description ? 'Remove' : undefined, onPick: (v) => set({ description: v }) })} />
        <Pressable onPress={() => setMore(!more)} accessibilityRole="button" style={{ minHeight: 48, justifyContent: 'center', borderTopWidth: 1, borderTopColor: th.line }}>
          <T size={14} weight="medium" color={th.accent}>{more ? 'Fewer details' : 'More details'}</T>
        </Pressable>
        {more ? (
          <>
            <Row label="Counts as" sub={countsAs(r)} />
            {foreign ? <Row label="Rate" value={`1 ${r.currency} = ${fmt(r.rate, { decimals: 4 })} ${home}${r.rateManual ? ' (yours)' : ''}`} /> : null}
            <Row label="Added on this phone" value={r.createdAt ? fmtDate(ymd(new Date(r.createdAt))) : '?'} />
            {r.updatedAt && r.updatedAt !== r.createdAt ? <Row label="Last changed" value={fmtDate(ymd(new Date(r.updatedAt)))} /> : null}
            {r.imported ? <Row label="From" value="Excel import" /> : null}
          </>
        ) : null}
      </Card>

      {r.type !== 'transfer' ? (
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <T>Receipt</T>
            <Button label="Add photo" icon="camera" kind="secondary" small onPress={() => nav.openSheet('choice', {
              title: 'Add a receipt photo', options: [{ id: 'camera', label: 'Take a photo' }, { id: 'library', label: 'Choose from photos' }],
              onPick: async (from) => {
                try { const uri = await pickPhoto(from); if (uri) await app.addPhoto(r.id, uri); } catch (e) { app.showToast('Allow the camera for Bag in your phone settings'); }
              },
            })} />
          </View>
          {photos.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
              {photos.map((u) => (
                <Pressable key={u} onPress={() => setViewing(u)} accessibilityRole="imagebutton" accessibilityLabel="Open receipt photo">
                  <Image source={{ uri: u }} style={{ width: 84, height: 84, borderRadius: 12, backgroundColor: th.soft }} />
                </Pressable>
              ))}
            </View>
          ) : <T size={13} color={th.faint} style={{ marginTop: 6 }}>No photo yet. Kept on this phone only.</T>}
        </Card>
      ) : null}

      <Modal visible={!!viewing} transparent animationType="fade" onRequestClose={() => setViewing(null)} statusBarTranslucent navigationBarTranslucent>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', justifyContent: 'center' }}>
          {viewing ? <Image source={{ uri: viewing }} style={{ width: '100%', height: '75%' }} resizeMode="contain" accessibilityLabel="Receipt photo" /> : null}
          <View style={{ flexDirection: 'row', gap: 10, padding: 20 }}>
            <Button label="Close" kind="secondary" style={{ flex: 1 }} onPress={() => setViewing(null)} />
            <Button label="Remove" kind="danger" icon="trash-2" style={{ flex: 1 }} onPress={() => { app.removePhoto(r.id, viewing); setViewing(null); }} />
          </View>
        </View>
      </Modal>

      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button label="Duplicate" kind="secondary" icon="copy" style={{ flex: 1 }} onPress={() => { const nid = app.duplicateRecord(r.id); if (nid) { nav.pop(); setTimeout(() => nav.push('record', { id: nid }), 250); } }} />
        <Button label="Delete" kind="dangerText" icon="trash-2" style={{ flex: 1 }} onPress={() => remove(r, () => nav.pop())} />
      </View>

      {same.length ? (
        <Card pad={0} style={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: 2 }}>
          <T size={12} color={th.muted} style={{ letterSpacing: 1 }}>Other “{r.name}” records</T>
          <T size={13} color={th.faint}>{same.length + 1} in total · {app.money(sameTotal)}</T>
          {same.slice(0, 5).map((x, i) => <RecordRow key={x.id} record={x} showDate first={i === 0} onPress={() => nav.push('record', { id: x.id })} />)}
        </Card>
      ) : null}
      {cat && !cat.deleted ? <Button label={`See all ${cat.name}`} kind="ghost" onPress={() => nav.push('category', { id: cat.id })} /> : null}
    </Screen>
  );
}

// When will it be paid off? Pick a weekly amount and see the month; and what
// it takes to finish by the date you set.
function Payoff({ leftHome, due }) {
  const app = useApp();
  const th = useTheme();
  const [week, setWeek] = useState(Math.max(10, Math.round(leftHome / 520 / 10) * 10 || 50));
  const weeks = week > 0 ? Math.ceil(leftHome / week) : 0;
  const end = addDays(today(), weeks * 7);
  const byDue = due && due > today() ? round2(leftHome / Math.max(1, daysBetween(today(), due) / 7)) : null;
  const step = week >= 200 ? 25 : 10;
  return (
    <Card style={{ gap: 6 }}>
      <T size={11} color={th.faint} style={{ letterSpacing: 1.4 }}>WHEN WILL IT BE PAID OFF?</T>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <T size={13.5} color={th.muted}>Paying a week</T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Pressable onPress={() => setWeek((v) => Math.max(step, v - step))} accessibilityRole="button" accessibilityLabel="Less a week" style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: th.soft, alignItems: 'center', justifyContent: 'center' }}><Icon name="minus" size={18} /></Pressable>
          <T serif size={26}>{app.money(week, { decimals: 0 })}</T>
          <Pressable onPress={() => setWeek((v) => v + step)} accessibilityRole="button" accessibilityLabel="More a week" style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: th.soft, alignItems: 'center', justifyContent: 'center' }}><Icon name="plus" size={18} /></Pressable>
        </View>
      </View>
      <Row first label="Paid off" value={<T size={14} weight="semi">{fmtDate(end, { year: true }).split(' ').slice(-2).join(' ')}</T>} chevron={false} minHeight={42} />
      {byDue ? <Row label={`To finish by ${fmtDate(due, { year: true }).split(' ').slice(-2).join(' ')}`} value={<T size={14} weight="semi" color={th.gold}>≈ {app.money(byDue, { decimals: 0 })} a week</T>} chevron={false} minHeight={42} /> : null}
      <T size={11.5} color={th.faint}>Uses today's rate.</T>
    </Card>
  );
}
