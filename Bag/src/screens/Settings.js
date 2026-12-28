// Settings on one page, searchable: Account, Money, Reminders, Look, Data.
// The rarely changed ones sit behind Advanced.
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useMemo, useState } from 'react';
import { SvgXml } from 'react-native-svg';
import { harbourSvg, widgetModel } from '../widget/model';
import { Alert, Linking, Text, View } from 'react-native';
import { BACKUP_KEY, useApp, DEFAULTS } from '../state/store';
import { useNav } from '../nav';
import { Bubble, Button, Card, DISPLAY, Field, Icon, Label, Row, Screen, Seg, Sheet, Squish, T, Toggle, useTheme, Press as Pressable } from '../ui/kit';
import { accountColor, accountEmoji, accountKind } from '../lib/look';
import { DARK_SETS, LIGHT_SETS, PALETTES, setFor, swatchOf } from '../theme/palettes';
import { initials } from './Home';
import { currencyName } from '../data/currencies';
import { fmtDate, ordinal, ymd } from '../lib/dates';
import { canLock } from '../lib/lock';
import { askPermission, ensureChannel } from '../lib/reminders';
import { googleConfigured, listBackups, downloadBackup } from '../lib/google';
import { TYPE_LABEL, accountBalance, liveRecords, live } from '../lib/ledger';
import { ACCENTS } from '../data/defaults';
import { fmt, parseAmount } from '../lib/money';
import { DOW, defaultIn, groupOf, marginOf } from '../lib/plan';
import { LOOKS } from '../ui/looks';
import { NEW_IN } from './WhatsNew';

const VERSION = require('../../app.json').expo.version;
const SAMPLE = -1234.5;
const PRIVACY_URL = 'https://anisuzzamantomalmohammad-svg.github.io/Bag/Bag/docs/privacy.html';
const LOCK_AFTER = [[0, 'Straight away'], [60, 'After 1 minute'], [300, 'After 5 minutes'], [900, 'After 15 minutes']];
const NEXT_DAYS = [[3, '3 days'], [7, '7 days'], [14, '14 days'], [31, 'A month']];
const BILL_DAYS = [[0, 'On the day'], [1, '1 day before'], [2, '2 days before'], [3, '3 days before'], [7, 'A week before']];
const TIMES = ['07:00', '08:00', '09:00', '12:00', '17:00', '19:00', '21:00'];
const WEEK = [[1, 'Monday'], [0, 'Sunday'], [6, 'Saturday']];
const SHOW_AMT = { both: 'Both', original: 'Original only', home: 'NZD only' };
const WIDGET_UNDER = { by: 'Where the month ends', spend: 'To spend', perday: 'A day till payday', none: 'Nothing' };
const LOOK_MODE = { each: 'new each open', daily: 'new each day', keep: 'keep one' };
const SECOND_PLACES = [
  ['home', 'Home balance'], ['tiles', 'Cash in and out tiles'], ['accounts', 'Accounts'],
  ['record', 'Record details'], ['reports', 'Reports'], ['widget', 'Widget'],
];

const ago = (iso) => {
  if (!iso) return 'Not yet';
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return 'Just now';
  if (m < 60) return `${m} min ago`;
  if (m < 60 * 24) return `${Math.round(m / 60)} h ago`;
  return fmtDate(ymd(new Date(iso)));
};
const timeLabel = (t) => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };

// A titled card that hides rows that don't match the search.
function Section({ title, q, rows }) {
  const query = q.trim().toLowerCase();
  const shown = rows.filter(Boolean).filter((r) => !query || `${title} ${r.words}`.toLowerCase().includes(query));
  if (!shown.length) return null;
  return (
    <View>
      {title ? <Label>{title}</Label> : null}
      <Card pad={0} style={{ paddingHorizontal: 16 }}>
        {shown.map((r, i) => <React.Fragment key={r.key}>{r.node(i === 0)}</React.Fragment>)}
      </Card>
    </View>
  );
}

function RestoreSheet({ visible, onClose }) {
  const app = useApp();
  const th = useTheme();
  const [list, setList] = useState(null);
  const [err, setErr] = useState('');
  React.useEffect(() => {
    if (!visible) return;
    setList(null); setErr('');
    listBackups().then(setList).catch(() => setErr("Couldn't reach Google Drive. Check your internet."));
  }, [visible]);
  const restore = (f) => {
    Alert.alert('Replace what is on this phone?', `Records, accounts, categories, budgets, goals and repeats go back to how they were on ${fmtDate(ymd(new Date(f.modifiedTime)))}. Settings on this phone stay.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Restore', style: 'destructive', onPress: async () => {
        try { const d = await downloadBackup(f.id); app.restoreData(d); onClose(); } catch (e) { app.showToast("Couldn't restore that backup"); }
      } },
    ]);
  };
  return (
    <Sheet visible={visible} onClose={onClose} title="Restore a backup">
      <T size={14} color={th.muted}>Bag keeps your 4 newest backups in a private Bag folder in your Google Drive.</T>
      {err ? <T color={th.danger}>{err}</T> : !list ? <T color={th.faint}>Looking…</T> : !list.length ? <T color={th.faint}>No backups yet.</T> : (
        <View>
          {list.map((f, i) => (
            <Row key={f.id} first={i === 0} label={fmtDate(ymd(new Date(f.modifiedTime)), { weekday: true })} sub={`${new Date(f.modifiedTime).toTimeString().slice(0, 5)} · ${Math.max(1, Math.round((Number(f.size) || 0) / 1024))} KB`} onPress={() => restore(f)} />
          ))}
        </View>
      )}
    </Sheet>
  );
}

export default function Settings({ section }) {
  const app = useApp();
  const nav = useNav();
  const th = useTheme();
  const { data, update } = app;
  const [q, setQ] = useState('');
  const [only, setOnly] = useState(section || null);
  const [restoring, setRestoring] = useState(false);
  const restoreBeforeUpdate = async () => {
    let b = null;
    try { b = JSON.parse(await AsyncStorage.getItem(BACKUP_KEY)); } catch (e) { b = null; }
    if (!b || !b.raw) { app.showToast('No copy from before an update on this phone'); return; }
    const go = () => { try { app.restoreData(JSON.parse(b.raw)); } catch (e) { app.showToast("Couldn't read that copy"); } };
    nav.openSheet('choice', {
      title: 'Go back to before the update?',
      text: `This puts back your records, accounts and categories as they were on ${new Date(b.at).toLocaleDateString()}, before version ${VERSION} opened. Anything added since is replaced.`,
      options: [{ id: 'go', label: 'Yes, put it back', emoji: '↺' }, { id: 'no', label: 'Cancel', emoji: '✕' }],
      onPick: (k) => { if (k === 'go') go(); },
    });
  };
  const [adv, setAdv] = useState(false);
  const cards = data.homeCards || [];
  const moveCard = (i, dir) => {
    const j = i + dir;
    if (j < 0 || j >= cards.length) return;
    const next = cards.slice();
    [next[i], next[j]] = [next[j], next[i]];
    update({ homeCards: next });
  };
  const g = data.google;
  const configured = googleConfigured();
  const set = (k, v) => update((d) => ({ [k]: { ...d[k], ...v } }));
  const choose = (title, options, value, onPick) => nav.openSheet('choice', { title, options: options.map(([id, label]) => ({ id, label })), value, onPick });
  const hasData = liveRecords(data).length > 0 || live(data.accounts).some((a) => Number(a.opening));

  const toggleLock = async (on) => {
    if (on && !(await canLock())) { app.showToast('Set up a fingerprint, face or screen lock on your phone first'); return; }
    if (on && !(await app.tryUnlock())) return;
    set('lock', { on });
  };
  const toggleReminders = async (on) => {
    if (on) {
      await ensureChannel();
      if (!(await askPermission())) { app.showToast('Allow notifications for Bag in your phone settings'); return; }
    }
    set('reminders', { on });
  };
  const changeHome = () => {
    if (hasData) {
      Alert.alert('Home currency is set', `Every amount is saved against ${data.homeCurrency}. Changing it now would make your totals wrong. Records in other currencies are fine: pick the currency on each record.`);
      return;
    }
    nav.openSheet('currency', { value: data.homeCurrency, title: 'Home currency', onPick: (c) => update({ homeCurrency: c }) });
  };

  const margin = marginOf(data);
  const banks = live(data.accounts).filter((a) => groupOf(a) === 'bank');
  const marginBank = data.accounts[(data.margin || {}).accountId] || data.accounts[defaultIn(data, 'bank')];
  const pickedLooks = ((data.looks || {}).pick || ['bag']);
  const pd = data.paydays || {};
  const paydayText = pd.how === 'varies' ? 'It varies' : (pd.items || []).length
    ? (pd.how === 'monthly' ? `Monthly · ${(pd.items || []).map((x) => ordinal(x.dom)).join(', ')}` : `${pd.how === 'fortnightly' ? 'Fortnightly' : 'Weekly'} · ${(pd.items || []).map((x) => DOW[x.dow]).join(', ')}`)
    : 'Not set';
  const toggleMargin = (on) => {
    if (!on) { set('margin', { on: false }); return; }
    const bankId = (data.margin || {}).accountId || defaultIn(data, 'bank');
    const b = data.accounts[bankId];
    const amt = Number((data.margin || {}).amount) || 280;
    set('margin', { on: true, amount: amt, accountId: bankId });
    if (!b) return;
    // If they'd been hiding the margin by keeping the balance low, put it back
    // so the Bank pill shows what the bank app says.
    Alert.alert('Was it hidden before?', `If you've kept ${b.name} about ${app.money(amt, { decimals: 0 })} lower in Bag on purpose, Bag can add it back so ${b.name} matches your bank app. The margin now keeps it out of To spend instead.`, [
      { text: 'No, leave it', style: 'cancel' },
      { text: `Add ${app.money(amt, { decimals: 0 })} back`, onPress: () => { app.saveAccount({ ...b, opening: Math.round((Number(b.opening || 0) + amt) * 100) / 100 }); app.showToast(`${b.name} opening balance +${app.money(amt, { decimals: 0 })}`); } },
    ]);
  };

  const rows = {
    account: [
      g ? { key: 'g', words: 'google account email sync', node: (f) => <Row first={f} minHeight={64} left={<View style={{ width: 40, height: 40, borderRadius: 20, borderWidth: 2, borderColor: th.accent, alignItems: 'center', justifyContent: 'center' }}><T size={14} weight="semi" color={th.accent}>{initials(g.name) || 'G'}</T></View>} label={g.name || 'Google account'} sub={g.email} /> } : null,
      g ? { key: 'sync', words: 'sync now phones drive', node: (f) => <Row first={f} label="Sync now" sub={app.syncing ? 'Syncing…' : `Last synced ${ago(data.lastSyncAt).toLowerCase()}`} onPress={() => app.syncNow({ manual: true })} /> } : null,
      g ? { key: 'backup', words: 'back up backup drive', node: (f) => <Row first={f} label="Back up now" sub={`Last backup ${ago(data.lastDriveBackupAt).toLowerCase()}. Bag also backs up on its own when something changes.`} onPress={() => app.backupNow({ manual: true })} /> } : null,
      g ? { key: 'restore', words: 'restore backup drive', node: (f) => <Row first={f} label="Restore a backup" onPress={() => setRestoring(true)} /> } : null,
      { key: 'beforeupdate', words: 'restore backup update undo before', node: (f) => <Row first={f} label="Go back to before the last update" sub="Bag saved a copy of everything the first time this version opened" onPress={restoreBeforeUpdate} /> },
      g ? { key: 'out', words: 'sign out google', node: (f) => <Row first={f} label={<T color={th.danger}>Sign out</T>} onPress={() => Alert.alert('Sign out of Google?', 'Your records stay on this phone. Syncing and Drive backups stop.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Sign out', style: 'destructive', onPress: () => app.signOutGoogle() }])} chevron={false} /> } : null,
      !g ? { key: 'in', words: 'google sign in account sync drive backup', node: (f) => <Row first={f} minHeight={64} left={<Icon name="cloud" size={20} color={th.accent} />} label="Sign in with Google" sub={configured ? 'Sync between phones and back up to your Google Drive. Optional.' : "Google sign-in isn't set up in this build yet"} onPress={configured ? () => app.signInGoogle() : undefined} /> } : null,
      !g ? { key: 'name', words: 'name you', node: (f) => <Row first={f} label="Your name" value={data.ownerName || 'Not set'} onPress={() => nav.openSheet('text', { title: 'Your name', value: data.ownerName, placeholder: 'Name', onPick: (v) => update({ ownerName: v }) })} /> } : null,
      { key: 'lock', words: 'lock fingerprint face pin security', node: (f) => <Row first={f} label="App lock" sub="Fingerprint, face or your phone's PIN" right={<Toggle value={!!data.lock.on} onChange={toggleLock} label="App lock" />} /> },
    ],
    defaults: [
      ...[['expense', 'Out from'], ['income', 'In into'], ['moveFrom', 'Move from'], ['moveTo', 'Move to'], ['saveFrom', 'Save button from'], ['saveTo', 'Save button into']].map(([k, label]) => ({
        key: `def-${k}`, words: `default account star ${label} out in move save`,
        node: (f) => {
          const id = (data.typeDefaults || {})[k];
          const a = id && data.accounts[id] && !data.accounts[id].deleted ? data.accounts[id] : null;
          const pool = k === 'saveTo' ? live(data.accounts).filter((x) => accountKind(x) === 'savings') : live(data.accounts);
          return <Row first={f} label={label} value={a ? `★ ${a.name}` : k === 'saveTo' ? 'The matching jar' : 'Last one used'} onPress={() => choose(label, [['none', k === 'saveTo' ? 'The matching jar' : 'Last one used'], ...pool.map((x) => [x.id, x.name])], id || 'none', (v) => set('typeDefaults', { [k]: v === 'none' ? null : v }))} />;
        },
      })),
      { key: 'deftip', words: 'default hold star', node: (f) => <T size={12} color={th.faint} style={{ paddingVertical: 10, borderTopWidth: f ? 0 : 1, borderTopColor: th.line }}>Or hold an account on the Add screen to make it the ★ default.</T> },
    ],
    money: [
      { key: 'travel', words: 'travel mode trip abroad currency bdt taka', node: (f) => <Row first={f} label="✈️ Travel mode" sub={data.travel && data.travel.on ? `New records start in ${data.travel.currency}` : 'New records start in another currency while you travel'} right={<Toggle value={!!(data.travel && data.travel.on)} onChange={(v) => set('travel', { on: v })} label="Travel mode" />} /> },
      data.travel && data.travel.on ? { key: 'travelCur', words: 'travel currency', node: (f) => <Row first={f} label="Travel currency" value={`${data.travel.currency} · ${currencyName(data.travel.currency)}`} onPress={() => nav.openSheet('currency', { title: 'Travel currency', value: data.travel.currency, onPick: (c) => c && set('travel', { currency: c }) })} /> } : null,
      { key: 'split', words: 'split needs wants savings 50 30 20 budget pay', node: (f) => <Row first={f} label="Your split" sub="Needs, wants and savings against your pay" value={`${(data.split || {}).needs || 75} / ${(data.split || {}).wants || 10} / ${(data.split || {}).savings || 15}`} onPress={() => nav.push('split')} /> },
      { key: 'subs', words: 'subscriptions repeats yearly cost still using', node: (f) => <Row first={f} label="Subscriptions" sub="Every repeat except Rent and Bills, with its yearly cost" onPress={() => nav.push('subs')} /> },
      { key: 'hours', words: 'cost in hours work hourly rate wage', node: (f) => <Row first={f} label="Cost in hours" sub="Under spends over 50: how many hours of work it took" right={<Toggle value={!!(data.hours || {}).on} onChange={(v) => set('hours', { on: v })} label="Cost in hours" />} /> },
      (data.hours || {}).on ? { key: 'hrate', words: 'hourly rate pay an hour', node: (f) => <Row first={f} label="Pay an hour" right={<Field value={String((data.hours || {}).rate || '')} onChangeText={(v) => set('hours', { rate: v.replace(/[^0-9.]/g, '') })} keyboardType="decimal-pad" placeholder="23.50" inputStyle={{ minHeight: 40, minWidth: 90, textAlign: 'right', paddingHorizontal: 0, backgroundColor: 'transparent' }} accessibilityLabel="Pay an hour" />} /> } : null,
      (data.hours || {}).on ? { key: 'hjob', words: 'job work name hours', node: (f) => <Row first={f} label="Where you work" right={<Field value={(data.hours || {}).job || ''} onChangeText={(v) => set('hours', { job: v })} placeholder="Optional" inputStyle={{ minHeight: 40, minWidth: 120, textAlign: 'right', paddingHorizontal: 0, backgroundColor: 'transparent' }} accessibilityLabel="Where you work" />} /> } : null,
      { key: 'everyday', words: 'everyday spending average calendar forecast history last month', node: (f) => <Row first={f} label="Everyday spending" sub="For the Upcoming calendar. Rent, bills and subscriptions are left out." value={data.everyday === 'lastMonth' ? 'Last month only' : 'All my history'} onPress={() => choose('Everyday spending from', [['all', 'All my history'], ['lastMonth', 'Last month only']], data.everyday === 'lastMonth' ? 'lastMonth' : 'all', (v) => update({ everyday: v }))} /> },
      { key: 'nextup', words: 'next up home days upcoming bills window', node: (f) => <Row first={f} label="Next up on Home" sub="The 3 soonest, each bill once" value={NEXT_DAYS.find((x) => x[0] === Number(data.nextUpDays || 7)) ? NEXT_DAYS.find((x) => x[0] === Number(data.nextUpDays || 7))[1] : `${data.nextUpDays} days`} onPress={() => choose('Next up looks ahead', [...NEXT_DAYS, ['other', 'Another number…']], NEXT_DAYS.some((x) => x[0] === Number(data.nextUpDays || 7)) ? Number(data.nextUpDays || 7) : 'other', (v) => {
        if (v !== 'other') { update({ nextUpDays: v }); return; }
        setTimeout(() => nav.openSheet('text', { title: 'Days ahead', number: true, value: String(data.nextUpDays || 7), placeholder: '10', onPick: (t) => { const n = Math.round(parseAmount(t)); if (n >= 1 && n <= 90) update({ nextUpDays: n }); } }), 250);
      })} /> },
      { key: 'home', words: 'home currency nzd', node: (f) => <Row first={f} label="Home currency" value={`${data.homeCurrency} · ${currencyName(data.homeCurrency)}`} onPress={changeHome} /> },
      { key: 'second', words: 'second currency bdt taka', node: (f) => <Row first={f} label="Second currency" sub="A small ≈ line in another currency" right={<Toggle value={!!data.secondOn} onChange={(v) => update({ secondOn: v, secondCurrency: data.secondCurrency && data.secondCurrency !== data.homeCurrency ? data.secondCurrency : data.homeCurrency === 'BDT' ? 'USD' : 'BDT' })} label="Second currency" />} /> },
      data.secondOn ? { key: 'secondCur', words: 'second currency bdt taka', node: (f) => <Row first={f} label="Currency" value={`${data.secondCurrency} · ${currencyName(data.secondCurrency)}`} onPress={() => nav.openSheet('currency', { title: 'Second currency', value: data.secondCurrency, onPick: (c) => c && update({ secondCurrency: c }) })} /> } : null,
      { key: 'paydays', words: 'payday pay salary wages income weekly fortnightly', node: (f) => <Row first={f} label="Paydays" value={paydayText} onPress={() => nav.push('paydays')} /> },
      { key: 'margin', words: 'safety margin aside buffer 280 shield', node: (f) => <Row first={f} label="🐢 Safety margin (Toru's shell)" sub={margin.on ? `${app.money(margin.amount, { decimals: 0 })} kept in ${marginBank ? marginBank.name : 'your bank'}. To spend leaves it out.` : 'Keep some money aside that To spend never counts'} right={<Toggle value={margin.on} onChange={toggleMargin} label="Safety margin" />} /> },
      margin.on ? { key: 'marginAmt', words: 'safety margin amount', node: (f) => <Row first={f} label="Margin amount" value={app.money(margin.amount, { decimals: 0 })} onPress={() => nav.openSheet('text', { title: 'Safety margin', number: true, value: String(margin.amount), placeholder: '280', onPick: (v) => { const n = parseAmount(v); if (n > 0) set('margin', { amount: n }); } })} /> } : null,
      banks.length > 1 ? { key: 'defbank', words: 'default bank star which bank', node: (f) => <Row first={f} label="Default bank" value={(data.accounts[defaultIn(data, 'bank')] || {}).name} onPress={() => nav.openSheet('which', { group: 'bank', title: 'Default bank', onPick: (id) => update({ defaultAccount: { ...(data.defaultAccount || {}), bank: id } }) })} /> } : null,
      { key: 'showamt', words: 'show amounts original currency both home nzd foreign', node: (f) => <Row first={f} label="Other currencies show" sub="Tap any amount on a record to flip it" value={SHOW_AMT[data.showAmounts] || SHOW_AMT.both} onPress={() => choose('Records in other currencies show', Object.entries(SHOW_AMT), data.showAmounts || 'both', (v) => update({ showAmounts: v }))} /> },
      { key: 'roll', words: 'budget rollover carry over left', node: (f) => <Row first={f} label="Roll over budgets" sub="Last month's leftover adds to this month" right={<Toggle value={!!data.budgetRollover} onChange={(v) => update({ budgetRollover: v })} label="Roll over budgets" />} /> },
    ],
    secondPlaces: data.secondOn ? SECOND_PLACES.map(([k, label, sub]) => ({
      key: `sp-${k}`, words: `second currency show ${label}`,
      node: (f) => <Row first={f} label={label} sub={sub} right={<Toggle value={!!(data.secondShow || {})[k]} onChange={(v) => set('secondShow', { [k]: v })} label={`Show second currency on ${label}`} />} />,
    })) : [],
    reminders: [
      { key: 'on', words: 'reminders notifications', node: (f) => <Row first={f} label="Reminders" right={<Toggle value={data.reminders.on !== false} onChange={toggleReminders} label="Reminders" />} /> },
      data.reminders.on !== false ? { key: 'low', words: 'low balance warning below zero overdrawn', node: (f) => <Row first={f} label="Low balance warning" sub={`${(data.lowWarn || {}).days || 3} days before your bank looks like going below 0`} right={<Toggle value={!data.lowWarn || data.lowWarn.on !== false} onChange={(v) => set('lowWarn', { on: v })} label="Low balance warning" />} /> } : null,
      data.reminders.on !== false ? { key: 'evening', words: 'evening 9pm log today nothing added reminder', node: (f) => <Row first={f} label="Log today?" sub="At 9pm, only on days you've added nothing" right={<Toggle value={!data.evening || data.evening.on !== false} onChange={(v) => set('evening', { on: v })} label="Log today reminder" />} /> } : null,
      data.reminders.on !== false ? { key: 'days', words: 'bill reminder days before due', node: (f) => <Row first={f} label="Bills, ahead of time" value={(BILL_DAYS.find((x) => x[0] === Number(data.reminders.billDays)) || BILL_DAYS[2])[1]} onPress={() => choose('Remind me about bills', BILL_DAYS, Number(data.reminders.billDays), (v) => set('reminders', { billDays: v }))} /> } : null,
      data.reminders.on !== false ? { key: 'time', words: 'reminder time morning', node: (f) => <Row first={f} label="At" value={timeLabel(data.reminders.time || '09:00')} onPress={() => choose('Reminder time', TIMES.map((t) => [t, timeLabel(t)]), data.reminders.time, (v) => set('reminders', { time: v }))} /> } : null,
      data.reminders.on !== false ? { key: 'rep', words: 'repeats confirm pending', node: (f) => <Row first={f} label="Did you pay it?" sub="On the day something Upcoming is due" right={<Toggle value={data.reminders.repeats !== false} onChange={(v) => set('reminders', { repeats: v })} label="Did you pay it?" />} /> } : null,
      data.reminders.on !== false ? { key: 'payday', words: 'payday how much came in', node: (f) => <Row first={f} label="Payday" sub="Asks how much came in on the day" right={<Toggle value={data.reminders.payday !== false} onChange={(v) => set('reminders', { payday: v })} label="Payday" />} /> } : null,
      data.reminders.on !== false ? { key: 'monthly', words: 'monthly check in first month summary', node: (f) => <Row first={f} label="Monthly check-in" sub="On the 1st: how last month went" right={<Toggle value={data.reminders.monthly !== false} onChange={(v) => set('reminders', { monthly: v })} label="Monthly check-in" />} /> } : null,
      data.reminders.on !== false ? { key: 'nudges', words: 'nudges tips budget', node: (f) => <Row first={f} label="Nudges" sub="A heads-up when a budget is running out, or a part of your split goes over. Once a week at most." right={<Toggle value={data.reminders.nudges !== false} onChange={(v) => set('reminders', { nudges: v })} label="Nudges" />} /> } : null,
      data.reminders.on !== false ? { key: 'sunday', words: 'sunday check in week summary', node: (f) => <Row first={f} label="Sunday check-in" sub="7pm: your week in one line" right={<Toggle value={data.reminders.sunday !== false} onChange={(v) => set('reminders', { sunday: v })} label="Sunday check-in" />} /> } : null,
      data.reminders.on !== false ? { key: 'owed', words: 'owed to me due', node: (f) => <Row first={f} label="Money I lent" sub="On the day it's due back" right={<Toggle value={data.reminders.owed !== false} onChange={(v) => set('reminders', { owed: v })} label="Money I lent" />} /> } : null,
    ],
    look: [
      { key: 'theme', words: 'dark mode light theme appearance day night auto', node: (f) => (
        <View style={{ paddingVertical: 12, borderTopWidth: f ? 0 : 1, borderTopColor: th.line, gap: 8 }}>
          <T>Mode</T>
          <Seg small items={[{ id: 'dark', label: 'Dark' }, { id: 'light', label: 'Light' }, { id: 'daynight', label: 'Day & night' }, { id: 'auto', label: 'Auto' }]} value={data.themeMode} onChange={(v) => update({ themeMode: v })} />
          <T size={12.5} color={th.faint}>{data.themeMode === 'daynight' ? 'Light from sunrise, dark from sunset.' : data.themeMode === 'auto' ? 'Follows your phone.' : ' '}</T>
        </View>
      ) },
      { key: 'pickhow', words: 'colour random each day each open shuffle', node: (f) => (
        <View style={{ paddingVertical: 12, borderTopWidth: f ? 0 : 1, borderTopColor: th.line, gap: 8 }}>
          <T>Which colour</T>
          <Seg small items={[{ id: 'keep', label: 'Keep one' }, { id: 'day', label: 'New each day' }, { id: 'open', label: 'Each open' }]} value={data.colourPick || 'keep'} onChange={(v) => update({ colourPick: v })} />
          <T size={12.5} color={th.faint}>{(data.colourPick || 'keep') === 'keep' ? 'Tap a colour below to use it.' : 'Picks at random from the ones you tick below, never the same twice in a row.'}</T>
        </View>
      ) },
      ...[['darkSet', 'darkPick', 'Dark colours', DARK_SETS, true], ['lightSet', 'lightPick', 'Light colours', LIGHT_SETS, false]].map(([k, pk, label, sets, dark]) => ({
        key: k, words: `colours palette ${label} blue glass navy midnight steel ice teal aurora sunset night sky sand mint lilac`, node: (f) => {
          const mix = (data.colourPick || 'keep') !== 'keep';
          const ticked = data[pk] || [];
          const cur = setFor(data[k], dark);
          return (
            <View style={{ paddingVertical: 12, borderTopWidth: f ? 0 : 1, borderTopColor: th.line, gap: 10 }}>
              <T>{label}{mix ? <T size={12.5} color={th.faint}>{`  ·  ${ticked.length} ticked`}</T> : null}</T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {sets.map((id) => {
                  const pal = PALETTES[id];
                  const on = cur === id;
                  const tick = ticked.includes(id);
                  const sw = swatchOf(id);
                  const pick = () => {
                    if (mix) update({ [pk]: tick ? ticked.filter((x) => x !== id) : [...ticked, id] });
                    else update({ [k]: id, ...(dark && data.themeMode === 'light' ? { themeMode: 'dark' } : !dark && data.themeMode === 'dark' ? { themeMode: 'light' } : {}) });
                  };
                  return (
                    <Pressable key={id} onPress={pick} onLongPress={() => update({ [k]: id })} accessibilityRole={mix ? 'checkbox' : 'radio'} accessibilityState={mix ? { checked: tick } : { selected: on }} accessibilityLabel={pal.name}
                      style={{ alignItems: 'center', gap: 4, width: 62 }}>
                      <View style={{ width: 50, height: 50, borderRadius: 25, backgroundColor: sw[0], borderWidth: on ? 2 : 1, borderColor: on ? th.ink : th.line, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 4 }}>
                        <View style={{ width: 11, height: 11, borderRadius: 6, backgroundColor: sw[1] }} />
                        <View style={{ width: 11, height: 11, borderRadius: 6, backgroundColor: sw[2] }} />
                        {mix && tick ? <View style={{ position: 'absolute', top: -2, right: -2, width: 18, height: 18, borderRadius: 9, backgroundColor: th.plusA, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: th.bg }}><Icon name="check" size={11} color="#FFFFFF" /></View> : null}
                      </View>
                      <T size={11} color={on ? th.ink : th.muted} center numberOfLines={1}>{pal.name}</T>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          );
        },
      })),
      (data.colourPick || 'keep') !== 'keep' ? { key: 'shuffle', words: 'shuffle today colour', node: (f) => {
        const dark = th.mode === 'dark';
        const k = dark ? 'darkSet' : 'lightSet';
        const cur = setFor(data[k], dark);
        return <Row first={f} label={`Today: ${PALETTES[cur].name}`} sub="Tap a colour above and hold it to keep it for today" value="Shuffle" onPress={() => {
          const list = (dark ? data.darkPick : data.lightPick) || [];
          const others = list.filter((x) => x !== cur);
          if (others.length) update({ [k]: others[Math.floor(Math.random() * others.length)] });
        }} />;
      } } : null,
      { key: 'font', words: 'font fraunces numbers titles typeface', node: (f) => (
        <View style={{ paddingVertical: 12, borderTopWidth: f ? 0 : 1, borderTopColor: th.line, gap: 10 }}>
          <T>Font for titles and numbers</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {[['fraunces', 'Fraunces'], ['bricolage', 'Bricolage'], ['unbounded', 'Unbounded'], ['syne', 'Syne'], ['inter', 'Plain']].map(([id, name]) => {
              const on = (data.font || 'fraunces') === id;
              return (
                <Pressable key={id} onPress={() => update({ font: id })} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={`${name} font`}
                  style={{ minWidth: 96, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 14, borderWidth: on ? 2 : 1, borderColor: on ? th.ink : th.line, backgroundColor: th.card }}>
                  <Text style={{ fontFamily: DISPLAY[id][1], fontSize: id === 'unbounded' ? 17 : 20, color: th.ink }}>1,403</Text>
                  <T size={11.5} color={th.muted}>{name}</T>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) },
      { key: 'worlds', words: 'look background world sea forest city moving scene', node: (f) => <Row first={f} label="Moving worlds" sub="A different scene behind each screen: the sea on Home, a forest on Records, a city on Spending. The light follows the time of day." right={<Toggle value={data.worlds !== false} onChange={(v) => update({ worlds: v })} label="Moving worlds" />} /> },
      { key: 'activity', words: 'activity crowd busy calm crew characters people low mid high battery', node: (f) => <Row first={f} label="Activity" sub={(data.activity || 'mid') === 'low' ? 'Low: 2 crew at once, a small crowd, a still picture. Easiest on the battery' : (data.activity || 'mid') === 'high' ? 'High: up to 6 crew, a busy crowd, smoother movement' : 'Mid: up to 4 crew and a normal crowd'} right={<Seg small style={{ width: 150 }} items={[{ id: 'low', label: 'Low' }, { id: 'mid', label: 'Mid' }, { id: 'high', label: 'High' }]} value={data.activity || 'mid'} onChange={(v) => update({ activity: v })} />} /> },
      { key: 'holidays', words: 'holiday decorations christmas eid diwali lunar matariki boishakh fireworks', node: (f) => <Row first={f} label="Holiday decorations" sub="Lights, lanterns and fireworks on the harbour for Eid, Diwali, Christmas, Lunar New Year, Matariki and Pohela Boishakh" right={<Toggle value={data.holidayDeco !== false} onChange={(v) => update({ holidayDeco: v })} label="Holiday decorations" />} /> },
      { key: 'glass', words: 'glass cards see through clear strong readable contrast', node: (f) => <Row first={f} label="Glass" sub={data.glass === 'clear' ? 'Clear: see-through cards, more of the world shows' : 'Strong: nearly solid cards, easiest to read'} right={<Seg small style={{ width: 150 }} items={[{ id: 'clear', label: 'Clear' }, { id: 'strong', label: 'Strong' }]} value={data.glass === 'clear' ? 'clear' : 'strong'} onChange={(v) => update({ glass: v })} />} /> },
      { key: 'hide', words: 'hide amounts privacy dots bus show numbers', node: (f) => <Row first={f} label="Hide amounts" sub="Every amount shows as dots. The eye on Home does the same." right={<Toggle value={!!data.hideAmounts} onChange={(v) => update({ hideAmounts: v })} label="Hide amounts" />} /> },
      { key: 'vibe', words: 'vibration haptic feedback buzz', node: (f) => <Row first={f} label="Vibration" sub="A small tap when you press things" right={<Toggle value={data.vibration !== false} onChange={(v) => update({ vibration: v })} label="Vibration" />} /> },
      { key: 'reduce', words: 'reduce motion calm animations battery', node: (f) => <Row first={f} label="Reduce motion" sub="Stops the moving worlds, the waves, folding cards and tilt." right={<Toggle value={!!data.reduceMotion} onChange={(v) => update({ reduceMotion: v })} label="Reduce motion" />} /> },
      !data.reduceMotion ? { key: 'tilt', words: 'tilt 3d motion sensor lean', node: (f) => <Row first={f} label="Tilt" sub="Cards lean a little as you tilt the phone" right={<Toggle value={data.tilt !== false} onChange={(v) => update({ tilt: v })} label="Tilt" />} /> } : null,
      { key: 'wunder', words: 'widget home screen under number', node: (f) => <Row first={f} label="Widget: under the number" value={WIDGET_UNDER[(data.widget || {}).under || 'by']} onPress={() => choose('Under the widget number', Object.entries(WIDGET_UNDER), (data.widget || {}).under || 'by', (v) => set('widget', { under: v }))} /> },
      { key: 'wsmall', words: 'widget small 2x1 wants left to spend', node: (f) => <Row first={f} label="Small widget shows" value={(data.widget || {}).small === 'wants' ? 'Wants left this week' : 'To spend'} onPress={() => choose('Small widget shows', [['spend', 'To spend'], ['wants', 'Wants left this week']], (data.widget || {}).small || 'spend', (v) => set('widget', { small: v }))} /> },
      { key: 'wcoming', words: 'widget coming upcoming bills', node: (f) => <Row first={f} label="Widget: what's coming" sub="On a taller widget" right={<Toggle value={(data.widget || {}).coming !== false} onChange={(v) => set('widget', { coming: v })} label="Widget shows what's coming" />} /> },
      { key: 'whatsnew', words: 'whats new changes version', node: (f) => <Row first={f} label={`What's new in ${NEW_IN}`} onPress={() => nav.push('whatsnew')} /> },
      { key: 'cashcheck', words: 'cash check wallet sunday count', node: (f) => <Row first={f} label="Sunday wallet count" sub="Home asks you to count your wallet if you haven't that week" right={<Toggle value={data.cashCheck !== false} onChange={(v) => update({ cashCheck: v })} label="Sunday cash check" />} /> },
      { key: 'accent', words: 'accent colour color slate blue teal purple pink', node: (f) => (
        <View style={{ paddingVertical: 12, borderTopWidth: f ? 0 : 1, borderTopColor: th.line, gap: 10 }}>
          <T>Colour</T>
          <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
            {Object.entries(ACCENTS).map(([k, a]) => {
              const on = data.accent === k;
              return (
                <Pressable key={k} onPress={() => update({ accent: k })} accessibilityRole="button" accessibilityLabel={a.label} accessibilityState={{ selected: on }} style={{ width: 44, height: 44, borderRadius: 22, borderWidth: on ? 3 : 0, borderColor: th.ink, padding: 3 }}>
                  <View style={{ flex: 1, borderRadius: 20, backgroundColor: th.mode === 'dark' ? a.dark : a.light }} />
                </Pressable>
              );
            })}
          </View>
        </View>
      ) },
      { key: 'size', words: 'text size font large small', node: (f) => (
        <View style={{ paddingVertical: 12, borderTopWidth: f ? 0 : 1, borderTopColor: th.line, gap: 8 }}>
          <T>Text size</T>
          <Seg small items={[{ id: 0.9, label: 'Small' }, { id: 1, label: 'Normal' }, { id: 1.12, label: 'Large' }, { id: 1.25, label: 'Larger' }]} value={data.textSize} onChange={(v) => update({ textSize: v })} />
        </View>
      ) },
      ...cards.map((c, i) => ({
        key: `card-${c.id}`, words: `home cards show hide ${c.label}`,
        node: (f) => (
          <Row first={f} label={i === 0 ? `Home: ${c.label}` : c.label} right={
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Pressable onPress={() => moveCard(i, -1)} disabled={i === 0} accessibilityRole="button" accessibilityLabel={`Move ${c.label} up`} style={{ width: 36, height: 44, alignItems: 'center', justifyContent: 'center', opacity: i === 0 ? 0.25 : 1 }}>
                <Icon name="chevron-up" size={20} color={th.muted} />
              </Pressable>
              <Pressable onPress={() => moveCard(i, 1)} disabled={i === cards.length - 1} accessibilityRole="button" accessibilityLabel={`Move ${c.label} down`} style={{ width: 36, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: 8, opacity: i === cards.length - 1 ? 0.25 : 1 }}>
                <Icon name="chevron-down" size={20} color={th.muted} />
              </Pressable>
              <Toggle value={!c.hidden} onChange={(v) => update({ homeCards: cards.map((x, k) => (k === i ? { ...x, hidden: !v } : x)) })} label={`Show ${c.label} on Home`} />
            </View>
          } />
        ),
      })),
    ],
    data: [
      { key: 'export', words: 'export excel xlsx file', node: (f) => <Row first={f} left={<Icon name="download" size={18} color={th.muted} />} label="Export to Excel" onPress={() => nav.openSheet('export', {})} /> },
      { key: 'bank', words: 'import bank csv anz asb bnz kiwibank westpac statement', node: (f) => <Row first={f} left={<Icon name="file-text" size={18} color={th.muted} />} label="Import from bank" sub="A CSV file from ANZ, ASB, BNZ, Kiwibank or Westpac" onPress={() => nav.push('bankimport')} /> },
      { key: 'import', words: 'import excel xlsx cash book file', node: (f) => <Row first={f} left={<Icon name="upload" size={18} color={th.muted} />} label="Import from Excel" onPress={() => nav.push('import')} /> },
      { key: 'acc', words: 'accounts bank cash', node: (f) => <Row first={f} left={<Icon name="credit-card" size={18} color={th.muted} />} label="Accounts" onPress={() => nav.push('accounts')} /> },
      { key: 'cat', words: 'categories emoji', node: (f) => <Row first={f} left={<Icon name="tag" size={18} color={th.muted} />} label="Categories" onPress={() => nav.push('categories')} /> },
    ],
    advanced: [
      data.lock.on ? { key: 'after', words: 'lock after time', node: (f) => <Row first={f} label="Lock" value={(LOCK_AFTER.find((x) => x[0] === Number(data.lock.after)) || LOCK_AFTER[1])[1]} onPress={() => choose('Lock', LOCK_AFTER, Number(data.lock.after), (v) => set('lock', { after: v }))} /> } : null,
      data.lock.on ? { key: 'wnum', words: 'widget numbers lock home screen', node: (f) => <Row first={f} label="Show numbers on the widget" sub="Off: the widget says Bag is locked" right={<Toggle value={!!data.lock.widgetNumbers} onChange={(v) => set('lock', { widgetNumbers: v })} label="Show numbers on the widget" />} /> } : null,
      { key: 'hide', words: 'hide recent apps screenshot privacy', node: (f) => <Row first={f} label="Hide in recent apps" sub="Also blocks screenshots" right={<Toggle value={!!data.lock.hideRecents} onChange={(v) => set('lock', { hideRecents: v })} label="Hide in recent apps" />} /> },
      { key: 'week', words: 'week starts monday sunday', node: (f) => <Row first={f} label="Week starts on" value={(WEEK.find((w) => w[0] === data.weekStart) || WEEK[0])[1]} onPress={() => choose('Week starts on', WEEK, data.weekStart, (v) => update({ weekStart: v }))} /> },
      { key: 'month', words: 'month starts payday budget', node: (f) => <Row first={f} label="Month starts on" sub="Set it to payday if you budget from pay to pay" value={`The ${ordinal(data.monthStartDay || 1)}`} onPress={() => choose('Month starts on', Array.from({ length: 28 }, (_, i) => [i + 1, `The ${ordinal(i + 1)}`]), data.monthStartDay || 1, (v) => update({ monthStartDay: v }))} /> },
      { key: 'rates', words: 'exchange rates refresh', node: (f) => <Row first={f} label="Update exchange rates" sub="Saved on the phone. Each record keeps the rate of its own day." onPress={async () => { await app.refreshRates(); app.showToast('Rates updated'); }} /> },
      { key: 'dec', words: 'decimals cents numbers', node: (f) => <Row first={f} label="Decimals" value={Number(data.numbers.decimals) === 0 ? `None · ${fmt(SAMPLE, { decimals: 0 })}` : `Two · ${fmt(SAMPLE)}`} onPress={() => choose('Decimals', [[2, `Two · ${fmt(SAMPLE)}`], [0, `None · ${fmt(SAMPLE, { decimals: 0 })}`]], Number(data.numbers.decimals), (v) => set('numbers', { decimals: v }))} /> },
      { key: 'neg', words: 'negative minus brackets numbers', node: (f) => <Row first={f} label="Negative amounts" value={fmt(SAMPLE, { negative: data.numbers.negative })} onPress={() => choose('Negative amounts', [['minus', fmt(SAMPLE, { negative: 'minus' })], ['brackets', fmt(SAMPLE, { negative: 'brackets' })]], data.numbers.negative, (v) => set('numbers', { negative: v }))} /> },
      { key: 'mcol', words: 'money colours green red blue orange', node: (f) => <Row first={f} label="Cash in and out colours" value={data.moneyColours === 'blueOrange' ? 'Blue and orange' : 'Green and red'} onPress={() => choose('Cash in and out colours', [['greenRed', 'Green and red'], ['blueOrange', 'Blue and orange']], data.moneyColours, (v) => update({ moneyColours: v }))} /> },
      { key: 'dtype', words: 'new records start as default type', node: (f) => <Row first={f} label="New records start as" value={TYPE_LABEL[data.defaults.type] || 'Cash out'} onPress={() => choose('New records start as', Object.entries(TYPE_LABEL), data.defaults.type, (v) => set('defaults', { type: v }))} /> },
      { key: 'dacc', words: 'default account new records', node: (f) => <Row first={f} label="Account for new records" value={data.defaults.account === 'last' ? 'Last one used' : (data.accounts[data.defaults.account] || {}).name || 'Last one used'} onPress={() => choose('Account for new records', [['last', 'Last one used'], ...live(data.accounts).map((a) => [a.id, a.name])], data.defaults.account, (v) => set('defaults', { account: v }))} /> },
      { key: 'fill', words: 'fill category from name suggestions', node: (f) => <Row first={f} label="Fill in the category" sub="When you pick a name you've used before" right={<Toggle value={data.defaults.fillCategory !== false} onChange={(v) => set('defaults', { fillCategory: v })} label="Fill in the category" />} /> },
      { key: 'addopen', words: 'add open with details items quick save', node: (f) => <Row first={f} label="Open Add with details" sub="Off: quick Add, details one tap away" right={<Toggle value={data.addOpen === 'details'} onChange={(v) => update({ addOpen: v ? 'details' : 'quick' })} label="Open Add with details" />} /> },
      { key: 'guess', words: 'guess the place shop location near', node: (f) => <Row first={f} label="Guess the place" sub="When you're near a place you've saved, and location is allowed" right={<Toggle value={data.guessPlace !== false} onChange={(v) => update({ guessPlace: v })} label="Guess the place" />} /> },
      { key: 'reset', words: 'reset look colours defaults', node: (f) => <Row first={f} label={<T color={th.danger}>Reset look and defaults</T>} chevron={false} onPress={() => Alert.alert('Reset look and defaults?', 'Your records stay as they are.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Reset', onPress: () => update({ homeCards: DEFAULTS.homeCards, themeMode: DEFAULTS.themeMode, accent: DEFAULTS.accent, moneyColours: DEFAULTS.moneyColours, textSize: DEFAULTS.textSize, defaults: DEFAULTS.defaults, numbers: DEFAULTS.numbers }) }])} /> },
    ],
    about: [
      { key: 'ver', words: 'version about', node: (f) => <Row first={f} label="Version" value={VERSION} /> },
      { key: 'privacy', words: 'privacy policy', node: (f) => <Row first={f} label="Privacy policy" onPress={() => Linking.openURL(PRIVACY_URL).catch(() => app.showToast("Couldn't open the link"))} /> },
      { key: 'by', words: 'created designed by anisuzzaman tamal', node: (f) => <Row first={f} label="Created and designed by Anisuzzaman Tamal" /> },
    ],
  };
  const searching = !!q.trim();
  // 2.8.1: Settings is a short list of sections; each one opens its own page.
  const pool = {};
  Object.entries(rows).forEach(([sec, list]) => (list || []).filter(Boolean).forEach((r) => { pool[`${sec}.${r.key}`] = r; }));
  pool['widget.wharb'] = { key: 'wharb', words: 'widget harbour look water turtle toru background', node: (f) => <Row first={f} label="Harbour look" sub="The water level and Toru behind the widget" right={<Toggle value={(data.widget || {}).harbour !== false} onChange={(v) => set('widget', { harbour: v })} label="Harbour look" />} /> };
  const ALL = (sec) => (rows[sec] || []).filter(Boolean).map((r) => `${sec}.${r.key}`);
  const SECTIONS = [
    { id: 'account', emoji: '👤', bg: '#1E3A8A', title: 'Account and sync', desc: 'Google, backups and your lock', keys: ALL('account') },
    { id: 'money', emoji: '💵', bg: '#065F46', title: 'Money', desc: 'Currencies, pay and how Bag counts', keys: ['money.home', 'money.second', 'money.secondCur', 'money.showamt', 'money.paydays', 'money.margin', 'money.marginAmt', 'money.split', 'money.everyday', 'money.defbank', ...ALL('defaults'), 'money.roll', 'money.subs', 'money.hours', 'money.hrate', 'money.hjob', 'money.travel', 'money.travelCur'], extra: 'secondPlaces' },
    { id: 'home', emoji: '🏠', bg: '#0E7490', title: 'Home screen', desc: 'The harbour and what Home shows', keys: ['money.nextup', 'look.activity', 'look.holidays', 'look.worlds', 'look.hide'] },
    { id: 'widget', emoji: '📱', bg: '#7C3AED', title: 'Home screen widget', desc: "What's on your phone's home screen", keys: ['widget.wharb', 'advanced.wnum', 'look.wunder', 'look.wsmall', 'look.wcoming'], preview: true },
    { id: 'reminders', emoji: '🔔', bg: '#B45309', title: 'Reminders', desc: 'Bills, payday and check-ins', keys: [...ALL('reminders'), 'look.cashcheck'] },
    { id: 'look', emoji: '🎨', bg: '#BE185D', title: 'Look', desc: 'Theme, colours, text and motion', keys: ['look.theme', 'look.pickhow', 'look.shuffle', 'look.accent', 'look.font', 'look.size', 'look.glass', 'look.tilt', 'look.reduce', 'look.vibe'] },
    { id: 'data', emoji: '🗂️', bg: '#334155', title: 'Your data', desc: 'Export, import, accounts, categories', keys: ALL('data') },
    { id: 'advanced', emoji: '⚙️', bg: '#1F2937', title: 'Advanced', desc: 'Lock timing, week start, number style, defaults', keys: ALL('advanced').filter((k) => k !== 'advanced.wnum') },
    { id: 'about', emoji: 'ℹ️', bg: '#1F2937', title: 'About', desc: "Version, what's new, privacy", keys: ['look.whatsnew', ...ALL('about')] },
  ];
  // Anything not placed above still shows, in Advanced, so no setting can go missing.
  const placed = new Set(SECTIONS.flatMap((x) => x.keys));
  const stray = Object.keys(pool).filter((k) => !placed.has(k));
  SECTIONS.find((x) => x.id === 'advanced').keys.push(...stray);
  const rowsOf = (x) => x.keys.map((k) => pool[k]).filter(Boolean);
  const page = SECTIONS.find((x) => x.id === only) || null;
  const matchQ = (x, r) => `${x.title} ${r.words}`.toLowerCase().includes(q.trim().toLowerCase());
  const anyMatch = SECTIONS.some((x) => rowsOf(x).some((r) => matchQ(x, r)));

  if (page) {
    return (
      <Screen title={page.title}>
        <T size={13} color={th.muted} style={{ marginHorizontal: 4 }}>{page.desc}</T>
        {page.preview ? <WidgetPreview /> : null}
        <Section title="" q="" rows={rowsOf(page)} />
        {page.extra && rows[page.extra] && rows[page.extra].filter(Boolean).length ? <Section title={`Show ${data.secondCurrency || 'it'} on`} q="" rows={rows[page.extra]} /> : null}
        <RestoreSheet visible={restoring} onClose={() => setRestoring(false)} />
      </Screen>
    );
  }

  return (
    <Screen title="Settings">
      {!searching ? (
        <Squish onPress={() => nav.push('accounts')} accessibilityLabel="Accounts" style={{ borderRadius: 24, overflow: 'hidden', backgroundColor: th.card, borderWidth: th.cardBorder ? 1 : 0, borderColor: th.cardBorder || 'transparent', padding: 16 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <T size={13} color={th.muted}>Accounts</T>
            <Icon name="chevron-right" size={18} color={th.faint} />
          </View>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 10, flexWrap: 'wrap' }}>
            {live(data.accounts).sort((a, b) => (a.order || 0) - (b.order || 0)).slice(0, 4).map((a) => {
              const b = accountBalance(data, a, { flows: app.flows, homePerUnit: app.homePerUnit });
              return (
                <View key={a.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minWidth: '45%' }}>
                  <Bubble emoji={accountEmoji(a)} color={accountColor(a)} size={34} />
                  <View><T size={13} color={th.muted}>{a.name}</T><T size={15} weight="semi" color={b.native < 0 ? th.out : th.ink}>{app.money(b.native, { currency: a.currency })}</T></View>
                </View>
              );
            })}
          </View>
        </Squish>
      ) : null}
      <Field value={q} onChangeText={setQ} placeholder="Search settings" autoCorrect={false} />
      {searching ? SECTIONS.map((x) => <Section key={x.id} title={x.title} q={q} rows={rowsOf(x).map((r) => ({ ...r, words: `${x.title} ${r.words}` }))} />) : (
        [SECTIONS.slice(0, 4), SECTIONS.slice(4, 7), SECTIONS.slice(7)].map((group, gi) => (
          <Card key={gi} pad={0} style={{ paddingHorizontal: 16 }}>
            {group.map((x, i) => (
              <Row key={x.id} first={i === 0} minHeight={62} accessibilityLabel={x.title}
                left={<View style={{ width: 36, height: 36, borderRadius: 11, backgroundColor: x.bg, alignItems: 'center', justifyContent: 'center' }}><T size={18}>{x.emoji}</T></View>}
                label={<T weight="semi">{x.title}</T>} sub={x.desc} onPress={() => nav.push('settings', { section: x.id })} />
            ))}
          </Card>
        ))
      )}
      {searching && !anyMatch ? <T color={th.faint} center style={{ marginTop: 12 }}>No setting matches “{q}”</T> : null}
      <RestoreSheet visible={restoring} onClose={() => setRestoring(false)} />
    </Screen>
  );
}

// The widget as it'll look, from the same figures the real one uses.
function WidgetPreview() {
  const app = useApp();
  const th = useTheme();
  const { data } = app;
  const m = useMemo(() => { try { return widgetModel(data, { homePerUnit: app.homePerUnit }); } catch (e) { return null; } }, [data, app.homePerUnit]);
  if (!m) return null;
  const dark = th.mode === 'dark';
  const harb = m.harbour;
  const hide = data.lock && data.lock.on && !data.lock.widgetNumbers;
  const under = m.underText || (m.spendText ? `${m.spendText} to spend` : '');
  const box = (w, h, svg, children) => (
    <View style={{ width: w, height: h, borderRadius: 20, overflow: 'hidden', backgroundColor: dark ? '#040A1A' : '#EAF2FC', borderWidth: 1, borderColor: th.line }}>
      {svg ? <View style={{ position: 'absolute', left: 0, top: 0 }}><SvgXml xml={svg} width={w} height={h} /></View> : null}
      <View style={{ padding: 11 }}>{children}</View>
    </View>
  );
  const ink = harb || dark ? '#FFFFFF' : th.ink;
  return (
    <View style={{ flexDirection: 'row', gap: 10, justifyContent: 'center', marginVertical: 6 }}>
      <View style={{ alignItems: 'center', gap: 4 }}>
        {box(206, 112, harb ? harbourSvg({ width: 206, height: 112, dark, level: m.harbourLevel, storm: m.harbourStorm }) : null, (
          <>
            <T size={10.5} color={harb || dark ? '#CBD5E1' : th.muted}>{m.date}</T>
            <T size={22} serif color={ink}>{hide ? 'Bag is locked' : m.balanceText}</T>
            {!hide && under ? <T size={11} weight="semi" color={ink}>{under}</T> : null}
          </>
        ))}
        <T size={10.5} color={th.faint}>4×2</T>
      </View>
      <View style={{ alignItems: 'center', gap: 4 }}>
        {box(100, 112, harb ? harbourSvg({ width: 100, height: 112, dark, level: Math.max(0.1, Math.min(0.7, m.jarFill || 0)), jar: true }) : null, (
          <>
            <T size={10.5} color={harb || dark ? '#CBD5E1' : th.muted}>🫙 Jars</T>
            <T size={16} serif color={ink}>{hide ? '•••' : app.money(m.jarTotal || 0, { decimals: 0 })}</T>
          </>
        ))}
        <T size={10.5} color={th.faint}>2×2</T>
      </View>
    </View>
  );
}
