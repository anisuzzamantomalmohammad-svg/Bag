// Add or edit a record. Four kinds: Cash out, Cash in, Move, People. The
// chips decide which fields show. A later date, or "Not paid yet", makes it
// Upcoming: it counts for nothing until you mark it paid.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Animated, Image, Platform, ScrollView, TextInput, View } from 'react-native';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';
import { useApp } from '../state/store';
import { useNav } from '../nav';
import { Bubble, Button, Card, Chip, Chips, F, Field, displayFont, Icon, Row, Screen, Seg, Squish, T, Toggle, useTheme, Press as Pressable } from '../ui/kit';
import { accountColor, accountEmoji, alpha, catColor } from '../lib/look';
import { accountBalance, budgetStatus, descriptionSuggestions, displayName, findDuplicate, isPending, splitNameAmount, live, nameSuggestions, peopleSuggestions } from '../lib/ledger';
import { fmtShort, today } from '../lib/dates';
import { cleanAmount, fmt, parseAmount, round2 } from '../lib/money';
import { describe, presetRule } from '../lib/repeats';
import { savedRate } from '../lib/rates';
import { pickPhoto } from '../lib/photos';
import { defaultIn, homeGroups } from '../lib/plan';
import { cleanItems, itemsTotal, lastShopItems, nearShops, recentShops } from '../lib/shop';
import { hereNow } from '../lib/where';
import { abroadCost } from '../lib/abroad';
import { feel } from '../lib/feel';
import { hoursFor } from '../lib/more26';
import { ItemsEditor, RefundFor } from './Shop';

const TYPES = [['expense', 'Out'], ['income', 'In'], ['transfer', 'Move'], ['people', 'People']];
const PEOPLE_COLOR = '#B79CF0';

function AccButton({ a, label, on, onPress, onLongPress, star, app, th, flex = 1, more }) {
  const bal = a ? accountBalance(app.data, a, { flows: app.flows, homePerUnit: app.homePerUnit }) : null;
  const col = a ? accountColor(a) : th.faint;
  return (
    <Squish onPress={onPress} onLongPress={onLongPress} accessibilityLabel={`${label ? `${label} ` : ''}${a ? a.name : 'Choose account'}${star ? ', default' : ''}`} style={{ flex, minHeight: 52, borderRadius: 16, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 9, backgroundColor: on ? alpha(col, 0.16) : th.soft, borderWidth: 1.5, borderColor: on ? col : 'transparent' }}>
      <T size={18}>{a ? accountEmoji(a) : '＋'}</T>
      <View style={{ flex: 1 }}>
        <T size={13.5} weight="medium" numberOfLines={1}>{label ? `${label} ` : ''}{a ? a.name : 'Choose'}{star ? <T size={13} color={th.gold}> ★</T> : null}{more ? ' ▾' : ''}</T>
        {bal ? <T size={11.5} color={bal.native < 0 ? th.out : th.faint}>{app.money(bal.native, { currency: a.currency })}</T> : null}
      </View>
    </Squish>
  );
}
const PEOPLE = [{ id: 'iowe', label: 'I owe' }, { id: 'owed', label: 'Owed to me' }];
const PEOPLE_HINT = {
  owed: 'Lent or split. Not cash out, and getting it back is not cash in',
  iowe: 'Borrowed. Not cash in, and paying it back is not cash out',
};

function presetOf(rep) {
  if (!rep) return 'never';
  if (rep.freq === 'week' && (rep.every || 1) === 1 && (rep.weekdays || []).length <= 1) return 'weekly';
  if (rep.freq === 'week' && rep.every === 2 && (rep.weekdays || []).length <= 1) return 'fortnightly';
  if (rep.freq === 'month' && (rep.every || 1) === 1 && rep.monthDay !== 'last') return 'monthly';
  return 'custom';
}

export default function AddRecord({ id, type: startType, prefill, upcoming: startUpcoming, repeatPreset }) {
  const app = useApp();
  const nav = useNav();
  const th = useTheme();
  const { data } = app;
  const home = data.homeCurrency;
  const old = id ? data.records[id] : null;
  const oldRep = old && old.repeatId ? data.repeats[old.repeatId] : null;
  const accounts = live(data.accounts);
  const lastOk = data.defaults.account === 'last' && data.lastAccountId && data.accounts[data.lastAccountId] && !data.accounts[data.lastAccountId].deleted;
  const fallbackAcc = (lastOk ? data.lastAccountId : defaultIn(data, 'bank') || defaultIn(data, 'cash') || (accounts[0] && accounts[0].id)) || null;
  // Your ★ default for each kind of record (Settings › Defaults, or hold an account here).
  const okAcc = (aid) => (aid && data.accounts[aid] && !data.accounts[aid].deleted ? aid : null);
  const typeDefault = (t, side = 'from') => {
    const d = data.typeDefaults || {};
    if (t === 'transfer') return okAcc(side === 'to' ? d.moveTo : d.moveFrom);
    if (t === 'income') return okAcc(d.income);
    if (t === 'expense') return okAcc(d.expense);
    return null;
  };
  const startT = startType || data.defaults.type || 'expense';
  const defAcc = typeDefault(startT) || fallbackAcc;
  // Travel mode: every new record starts in the travel currency.
  const travelCur = data.travel && data.travel.on && data.travel.currency ? data.travel.currency : null;
  const init = old || {
    type: startT, date: today(), accountId: startT === 'iowe' || startT === 'owed' ? null : defAcc,
    toAccountId: startT === 'transfer' ? typeDefault('transfer', 'to') : undefined,
    currency: travelCur || (defAcc && data.accounts[defAcc] && data.accounts[defAcc].currency) || home, ...(prefill || {}),
  };

  const [type, setType] = useState(init.type);
  const [amount, setAmount] = useState(init.amount ? String(init.amount) : '');
  const amountRef = useRef(null);
  const [currency, setCurrency] = useState(init.currency || home);
  const [name, setName] = useState(init.name || '');
  const [categoryId, setCategoryId] = useState(init.categoryId || null);
  const [date, setDate] = useState(init.date || today());
  const [dueDate, setDueDate] = useState(old ? old.dueDate || null : init.dueDate || null);
  const [accountId, setAccountId] = useState(old ? old.accountId || null : init.accountId === undefined ? defAcc : init.accountId);
  const [tags, setTags] = useState(old && old.tags ? old.tags.map((t) => `#${t}`).join(' ') : '');
  const [toAccountId, setToAccountId] = useState(() => {
    if (init.toAccountId) return init.toAccountId;
    if (old || init.type !== 'transfer') return null;
    // A Move with no ★ To: the first other account (cash from a bank, a bank from cash).
    const from = init.accountId === undefined ? defAcc : init.accountId;
    const other = accounts.find((x) => x.id !== from && !x.deleted && x.kind !== 'savings') || accounts.find((x) => x.id !== from);
    return other ? other.id : null;
  });
  const [toAmount, setToAmount] = useState(init.toAmount ? String(init.toAmount) : '');
  const [who, setWho] = useState(init.who || '');
  const [description, setDescription] = useState(init.description || '');
  const [rateText, setRateText] = useState(old && old.rateManual ? String(old.rate) : '');
  const [preset, setPreset] = useState(oldRep ? presetOf(oldRep) : repeatPreset || 'never');
  // Not paid yet: waits in Upcoming even though its date has come.
  const [notPaid, setNotPaid] = useState(old ? isPending(old) : !!startUpcoming);
  const [customRule, setCustomRule] = useState(oldRep ? { freq: oldRep.freq, every: oldRep.every, weekdays: oldRep.weekdays, monthDay: oldRep.monthDay, end: oldRep.end, amountMode: oldRep.amountMode, confirm: oldRep.confirm } : null);
  const [repeatOpen, setRepeatOpen] = useState(false);
  const [split, setSplit] = useState(false);
  const [splitWho, setSplitWho] = useState('');
  const [splitHow, setSplitHow] = useState('equal');
  const [splitShare, setSplitShare] = useState('');
  const [nameFocus, setNameFocus] = useState(false);
  const [descFocus, setDescFocus] = useState(false);
  const [hintAmount, setHintAmount] = useState('');
  // Repeats, split, description and receipt sit behind "More options". Open
  // when this record already uses one, or when you used them last time.
  const [more, setMore] = useState(old ? !!(old.repeatId || old.description || (old.tags || []).length || ((data.photos || {})[old.id] || []).length) : (data.addOpen === 'details' ? true : data.addOpen === 'quick' ? false : !!data.addMore) || !!repeatPreset || !!(init.items && init.items.length));
  // Receipt photos: the ones already saved, new ones, and ones to remove.
  const [photos, setPhotos] = useState(old ? (data.photos || {})[old.id] || [] : []);
  const savedPhotos = old ? (data.photos || {})[old.id] || [] : [];
  const [whoFocus, setWhoFocus] = useState(false);
  // 2.6: items, the place, and a refund linked to a spend.
  const toRows = (its) => (its || []).map((it) => ({ name: it.name || '', qty: String(it.qty || 1), price: it.price ? String(it.price) : '' }));
  const [rows, setRows] = useState(toRows(init.items));
  const [paid, setPaid] = useState(() => (init.items && init.items.length && Math.abs(itemsTotal(init.items) - (Number(init.amount) || 0)) > 0.004 ? String(init.amount) : null));
  const [shop, setShop] = useState(init.shop || null);
  const [shopGuess, setShopGuess] = useState(false);
  const [itemsOpen, setItemsOpen] = useState(!!(init.items && init.items.length));
  const [refundOf, setRefundOf] = useState(old ? old.refundOf || null : null);
  // 2.7: sent abroad: what they got, in their currency, and the service.
  const [abroadOn, setAbroadOn] = useState(!!(old ? old.abroad : init.abroad));
  const [abroadGot, setAbroadGot] = useState(old && old.abroad ? String(old.abroad.got || '') : '');
  const [abroadCur, setAbroadCur] = useState((old && old.abroad && old.abroad.gotCurrency) || (data.secondCurrency && data.secondCurrency !== home ? data.secondCurrency : 'BDT'));
  const [abroadService, setAbroadService] = useState((old && old.abroad && old.abroad.service) || '');
  const [errors, setErrors] = useState({});
  const dirty = useRef(false);
  const touch = (fn) => (v) => { dirty.current = true; setErrors({}); fn(v); };

  const isDebt = type === 'iowe' || type === 'owed';
  const kind = old && old.type === type && old.kind ? old.kind : type === 'iowe' ? 'borrowed' : 'lent';
  const isMoney = !isDebt;
  const future = date > today();
  const willWait = isMoney && (future || notPaid);
  const catKind = type === 'income' ? 'income' : 'expense';
  const cat = categoryId ? data.categories[categoryId] : null;
  const acc = accountId ? data.accounts[accountId] : null;
  const toAcc = toAccountId ? data.accounts[toAccountId] : null;
  const amt = parseAmount(amount);
  const foreign = currency !== home;
  const autoRate = foreign ? savedRate(isDebt ? today() : date, currency, home) : 1;
  const rate = foreign ? (rateText ? parseAmount(rateText) : autoRate) : 1;
  const crossTransfer = type === 'transfer' && toAcc && toAcc.currency && toAcc.currency !== currency;
  const arrivesGuess = crossTransfer && amt > 0 && app.homePerUnit(toAcc.currency) ? round2((amt * (foreign ? rate || 1 : 1)) / app.homePerUnit(toAcc.currency)) : null;

  // Before typing: your most used names. While typing: names that match.
  const suggestions = useMemo(() => (nameFocus ? nameSuggestions(data, name, type === 'transfer' ? null : type).filter((s) => s.name.toLowerCase() !== name.trim().toLowerCase()) : []), [nameFocus, name, type]);
  const descs = useMemo(() => (descFocus ? descriptionSuggestions(data, description, name) : []), [descFocus, description, name]);
  // An amount Bag can offer but never fills in by itself: a number typed
  // after the name ("Countdown 45.20"), or what this name cost last time.
  const typedAmount = !amount ? splitNameAmount(name) : null;
  const offer = amount ? null : typedAmount ? { amount: typedAmount.amount, name: typedAmount.name, why: 'from the name' } : hintAmount ? { amount: hintAmount, why: 'last time' } : null;
  const useOffer = () => {
    if (!offer) return;
    dirty.current = true;
    setErrors({});
    setAmount(offer.amount);
    if (offer.name) setName(offer.name);
    setHintAmount('');
  };
  const addPhoto = async (from) => {
    try {
      const uri = await pickPhoto(from);
      if (uri) { dirty.current = true; setPhotos((p) => [...p, uri]); }
    } catch (e) {
      app.showToast('Allow the camera for Bag in your phone settings');
    }
  };
  const people = useMemo(() => (whoFocus ? peopleSuggestions(data, who).filter((p) => p.name !== who) : []), [whoFocus, who]);

  // Items add up to the amount, unless you typed what you paid.
  const itemList = cleanItems(rows.map((r) => ({ name: r.name, qty: parseAmount(r.qty) || 0, price: parseAmount(r.price) || 0 })));
  const itemsSum = itemsTotal(itemList);
  const paidNum = paid !== null && paid !== '' ? parseAmount(paid) : null;
  useEffect(() => {
    if (!itemList.length) return;
    const v = paidNum !== null && paidNum > 0 ? paidNum : itemsSum;
    if (v > 0 && Math.abs(v - (parseAmount(amount) || 0)) > 0.004) setAmount(String(round2(v)));
  }, [itemsSum, paidNum]);
  const discount = itemList.length && itemsSum > (amt || 0) ? round2(itemsSum - (amt || 0)) : 0;
  // Guess the place: if you're near one of your places (and location is
  // already allowed), it's filled in, and its usual category too.
  const shops = useMemo(() => (type === 'expense' ? recentShops(data) : []), [type]);
  useEffect(() => {
    if (old || type !== 'expense' || shop || data.guessPlace === false || !shops.some((x) => Number.isFinite(x.lat))) return undefined;
    let live2 = true;
    hereNow().then((h) => {
      if (!live2 || !h) return;
      const n = nearShops(shops, h, 150)[0];
      if (!n) return;
      setShop({ name: n.name, lat: n.lat, lng: n.lng });
      setShopGuess(true);
      if (!categoryId && n.categoryId && data.categories[n.categoryId] && !data.categories[n.categoryId].deleted) setCategoryId(n.categoryId);
    });
    return () => { live2 = false; };
  }, [type]);
  const pickShop = () => nav.openSheet('shop', { value: shop, onPick: (s) => {
    dirty.current = true;
    setShopGuess(false);
    if (!s) { setShop(null); return; }
    setShop({ name: s.name, ...(Number.isFinite(s.lat) ? { lat: s.lat, lng: s.lng } : {}) });
    // 2.7: no spot saved for this place yet? If location is already allowed,
    // keep where you are now, so "Near you" can find it next time.
    if (!Number.isFinite(s.lat)) hereNow({ timeout: 4000 }).then((h) => { if (h) setShop((cur) => (cur && cur.name === s.name && !Number.isFinite(cur.lat) ? { ...cur, lat: h.lat, lng: h.lng } : cur)); });
    if (!categoryId && s.categoryId && data.categories[s.categoryId] && !data.categories[s.categoryId].deleted) setCategoryId(s.categoryId);
  } });
  const isRefund = type === 'income' && categoryId === 'refunds';
  const lastShop = useMemo(() => (type === 'expense' && shop && shop.name ? lastShopItems(data, shop.name, { not: old ? old.id : null }) : null), [type, shop && shop.name]);

  const share = split ? (splitHow === 'equal' ? round2((amt || 0) / 2) : parseAmount(splitShare) || 0) : 0;

  const pickSuggestion = (s) => {
    dirty.current = true;
    setName(s.name);
    if (data.defaults.fillCategory !== false && s.categoryId && data.categories[s.categoryId] && !data.categories[s.categoryId].deleted) setCategoryId(s.categoryId);
    if (s.accountId && data.accounts[s.accountId] && !data.accounts[s.accountId].deleted) setAccountId(s.accountId);
    if (!amount && s.amount) setHintAmount(String(s.amount));
    setNameFocus(false);
  };

  const changeType = (t) => {
    dirty.current = true;
    setErrors({});
    const next = t === 'people' ? (isDebt ? type : 'iowe') : t;
    setType(next);
    setSplit(false);
    // Bank and Cash: a move goes from the one you picked to the other one.
    if (next === 'transfer') {
      const f = typeDefault('transfer', 'from');
      const to = typeDefault('transfer', 'to');
      if (f) setAccountId(f); else if (!accountId) setAccountId(fallbackAcc);
      if (to && to !== (f || accountId)) setToAccountId(to);
      else if (!toAccountId) { const other = accounts.find((x) => x.id !== (f || accountId)); if (other) setToAccountId(other.id); }
    } else if (next === 'iowe' || next === 'owed' || next === 'people') {
      // A debt doesn't have to touch an account: "No, just keep track".
      if (!old) setAccountId(null);
    } else {
      const d = typeDefault(next);
      if (d) setAccountId(d); else if (!accountId) setAccountId(toAccountId || fallbackAcc);
    }
    if (cat && cat.kind !== (next === 'income' ? 'income' : 'expense')) setCategoryId(null);
  };

  const rule = () => {
    if (preset === 'never') return old && old.repeatId ? null : undefined;
    const base = { confirm: isMoney, amountMode: 'same', end: { type: 'never' } };
    if (preset === 'custom') return { ...base, ...(customRule || presetRule('monthly', date)) };
    return { ...base, ...(oldRep ? { confirm: oldRep.confirm, amountMode: oldRep.amountMode, end: oldRep.end } : {}), ...presetRule(preset, isDebt ? dueDate : date) };
  };

  const save = (confirmed, again) => {
    const e = {};
    const amtUse = amt;
    const nameUse = name;
    if (!(amtUse > 0)) e.amount = offer ? `Enter an amount, or tap “Use ${offer.amount}”` : 'Enter an amount';
    if (type === 'transfer') {
      if (!accountId || !toAccountId) e.account = 'Pick both accounts';
      else if (accountId === toAccountId) e.account = 'Pick two different accounts';
    } else if (!categoryId && !isDebt) e.category = 'Pick a category';
    if (!accountId && type !== 'transfer' && !isDebt) e.account = 'Add an account first';
    if (isDebt && !who.trim()) e.who = type === 'owed' ? 'Who did you lend it to?' : 'Who did you borrow from?';
    if (split && !(share > 0 && share < amtUse)) e.split = 'Their share has to be less than the total';
    if (split && !splitWho.trim()) e.split = 'Who are you splitting with?';
    if (foreign && rateText && !(rate > 0)) e.rate = 'Enter a rate like 1.79';
    if (Object.keys(e).length) { setErrors(e); return; }
    const draft = {
      id: old ? old.id : undefined,
      type, kind: isDebt ? kind : null, amount: amtUse, currency, name: nameUse.trim() || (isDebt ? who.trim() : '') || '',
      categoryId: type === 'transfer' ? null : categoryId, date: isDebt ? (old ? old.date : today()) : date, accountId,
      toAccountId: type === 'transfer' ? toAccountId : null,
      toAmount: type === 'transfer' ? (crossTransfer ? parseAmount(toAmount) || null : null) : null,
      toCurrency: type === 'transfer' && toAcc ? toAcc.currency : null,
      who: isDebt ? who.trim() : '', dueDate: isDebt ? dueDate : null, description: description.trim(),
      rateManual: foreign && !!rateText, rate: foreign ? rate || null : 1,
      upcoming: isMoney ? willWait : undefined,
      items: type === 'expense' && itemList.length ? itemList : undefined,
      shop: type === 'expense' && shop && shop.name ? shop : undefined,
      refundOf: isRefund && refundOf ? refundOf : undefined,
      refundCat: isRefund && refundOf && data.records[refundOf] ? data.records[refundOf].categoryId : undefined,
      tags: tags.split(/[\s,]+/).map((t) => t.replace(/^#/, '').trim().toLowerCase()).filter(Boolean),
      abroad: type === 'expense' && abroadOn && parseAmount(abroadGot) > 0 ? { got: parseAmount(abroadGot), gotCurrency: abroadCur, service: abroadService.trim() } : undefined,
    };
    const dup = !old && (type === 'expense' || type === 'income') ? findDuplicate(data, draft) : null;
    if (dup && !confirmed) {
      nav.openSheet('choice', {
        title: 'Already added?',
        text: `${displayName(dup, data)} for ${app.money(dup.amount, { currency: dup.currency })} is already in ${fmtShort(dup.date, { weekday: true })}.`,
        options: [{ id: 'add', label: 'Add it again', emoji: '＋', sub: 'It really happened twice' }, { id: 'no', label: "Don't add it", emoji: '✕' }],
        onPick: (k) => { if (k === 'add') setTimeout(() => save(true, again), 260); else { dirty.current = false; setTimeout(() => nav.pop(), 260); } },
      });
      return;
    }
    const savedId = app.saveRecord(draft, { repeat: rule(), split: split ? { who: splitWho.trim(), share } : undefined });
    if (!old) app.update({ addMore: !!(preset !== 'never' || split || description.trim() || photos.length || itemList.length) });
    if (savedId) {
      photos.filter((u) => !savedPhotos.includes(u)).forEach((u) => app.addPhoto(savedId, u));
      savedPhotos.filter((u) => !photos.includes(u)).forEach((u) => app.removePhoto(savedId, u));
    }
    // The Saved bar says what's left in that budget, when there is one.
    let leftNote = '';
    const bud = type === 'expense' && !willWait && categoryId && data.budgets && data.budgets[categoryId] && !data.budgets[categoryId].deleted ? data.budgets[categoryId] : null;
    if (bud && !old) {
      const st = budgetStatus(data, bud, { flows: app.flows });
      if (date >= st.from && date <= st.to && st.limit > 0) {
        const left = round2(st.left - (amtUse - (split ? share : 0)) * (foreign ? rate || 1 : 1));
        leftNote = left >= 0 ? ` · ${app.money(left)} left in ${cat ? cat.name : 'the budget'}` : ` · ${cat ? cat.name : 'Budget'} over by ${app.money(-left)}`;
      }
    }
    feel.firm();
    app.showToast(willWait ? `In Upcoming. Not counted until it's paid.` : old ? 'Saved' : isRefund && refundOf && data.records[refundOf] ? `Saved. Comes off ${((data.categories[data.records[refundOf].categoryId] || {}).name) || 'that spend'}` : type === 'expense' && split ? `Saved. ${splitWho.trim()} owes you ${app.money(share)}` : (again ? 'Saved. Next one' : 'Saved') + leftNote);
    if (again && !old) {
      // Save + next: clear the form, keep the type, account and date.
      dirty.current = false;
      setAmount(''); setName(''); setCategoryId(null); setDescription(''); setWho(''); setSplit(false); setPhotos([]); setTags(''); setHintAmount(''); setRows([]); setPaid(null); setItemsOpen(false); setRefundOf(null); setShop(null); setShopGuess(false);
      setTimeout(() => amountRef.current && amountRef.current.focus(), 50);
      return;
    }
    nav.pop();
  };

  const close = () => {
    if (!dirty.current) { nav.pop(); return; }
    Alert.alert('Discard this record?', "What you typed won't be saved.", [{ text: 'Keep editing', style: 'cancel' }, { text: 'Discard', style: 'destructive', onPress: () => nav.pop() }]);
  };

  const pickAccount = (setter, title) => nav.openSheet('account', { title, onPick: (aid) => { dirty.current = true; setErrors({}); setter(aid); if (setter === setAccountId && data.accounts[aid] && data.accounts[aid].currency && !old) setCurrency(data.accounts[aid].currency); } });
  const repeatLabel = preset === 'never' ? 'Never' : preset === 'custom' ? describe({ ...(customRule || {}), start: isDebt ? dueDate : date }) : preset[0].toUpperCase() + preset.slice(1);

  const kindColor = type === 'income' ? th.in : type === 'transfer' ? th.chipOn : isDebt ? PEOPLE_COLOR : th.out;
  const onColor = th.mode === 'dark' ? th.bg : '#FFFFFF';
  const shake = useRef(new Animated.Value(0)).current;
  const motion = !data.reduceMotion;
  useEffect(() => {
    if (!errors.amount || !motion) return;
    shake.setValue(0);
    Animated.sequence([-8, 8, -5, 0].map((v) => Animated.timing(shake, { toValue: v, duration: 60, useNativeDriver: Platform.OS !== 'web' }))).start();
  }, [errors.amount]);
  // Your most used categories, one tap away.
  const topCats = useMemo(() => {
    const n = {};
    live(data.records).forEach((r) => { if (r.categoryId && r.type === type) n[r.categoryId] = (n[r.categoryId] || 0) + 1; });
    return live(data.categories).filter((c) => c.kind === catKind && c.id !== 'untracked' && c.id !== 'untracked-in')
      .sort((a, b) => (n[b.id] || 0) - (n[a.id] || 0) || (a.order || 0) - (b.order || 0)).slice(0, 8);
  }, [type]);
  // Your usual places, one tap away before you type a name.
  const usual = useMemo(() => (type === 'transfer' || isDebt || name ? [] : nameSuggestions(data, '', type).slice(0, 3)), [type, name]);
  // Where it's paid from: one button per group (all your banks share one),
  // each savings jar on its own. With more than one bank, tapping Bank
  // again asks which, with your default (★) already picked.
  const places = useMemo(() => {
    const out = [];
    homeGroups(data, { flows: app.flows, homePerUnit: app.homePerUnit }).forEach((g) => {
      if (g.id === 'savings') g.accounts.forEach((a) => out.push({ key: a.id, group: g.id, accounts: [a] }));
      else out.push({ key: g.id, group: g.id, accounts: g.accounts });
    });
    return out;
  }, [data.accounts]);
  const starFor = (aid, side = 'from') => !!aid && typeDefault(type, side) === aid;
  const setDefault = (aid, side = 'from') => {
    if (!aid || isDebt || !data.accounts[aid]) return;
    const d = { ...(data.typeDefaults || {}) };
    if (type === 'transfer') d[side === 'to' ? 'moveTo' : 'moveFrom'] = aid; else d[type === 'income' ? 'income' : 'expense'] = aid;
    app.update({ typeDefaults: d });
    app.showToast(`★ ${data.accounts[aid].name} is your default for ${type === 'transfer' ? (side === 'to' ? 'Move to' : 'Move from') : type === 'income' ? 'In' : 'Out'}`);
  };
  const pickAcc = (aid) => { dirty.current = true; setErrors({}); setAccountId(aid); if (data.accounts[aid] && data.accounts[aid].currency && !old) setCurrency(data.accounts[aid].currency); };
  const pressPlace = (pl, cur, setter = pickAcc) => {
    const inIt = pl.accounts.some((a) => a.id === cur);
    if (pl.accounts.length > 1 && inIt) {
      nav.openSheet('which', { group: pl.group, title: pl.group === 'bank' ? 'Which bank?' : pl.group === 'cash' ? 'Which cash?' : 'Which one?', onPick: setter });
      return;
    }
    if (!inIt) setter(pl.accounts.length > 1 ? (defaultIn(data, pl.group) || pl.accounts[0].id) : pl.accounts[0].id);
  };
  const placeAcc = (pl, cur) => (pl.accounts.length === 1 ? pl.accounts[0] : pl.accounts.find((a) => a.id === cur) || data.accounts[defaultIn(data, pl.group)] || pl.accounts[0]);
  const accLabel = type === 'income' || type === 'iowe' ? 'Into' : type === 'owed' ? 'From' : 'Paid from';
  const swap = () => { if (!accountId || !toAccountId) return; dirty.current = true; const f = accountId; setAccountId(toAccountId); setToAccountId(f); };
  const datePill = date === today() ? 'Today' : fmtShort(date, { weekday: true });
  const pill = { minHeight: 38, paddingHorizontal: 12, borderRadius: 14, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: th.soft };

  return (
    <Screen
      title={old ? 'Edit record' : 'New record'}
      back="close"
      onBack={close}
      footer={old ? <Button label={willWait && !isPending(old) ? 'Save as Upcoming' : 'Save'} onPress={() => save(false)} /> : (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button kind="secondary" label="Save + next" onPress={() => save(false, true)} style={{ flex: 1 }} />
          <Button label={willWait ? 'Save as Upcoming' : 'Save'} onPress={() => save(false)} style={{ flex: 1.3 }} />
        </View>
      )}
    >
      <View style={{ alignItems: 'center', paddingTop: 10, paddingBottom: 2 }}>
        <Svg width={260} height={170} style={{ position: 'absolute', top: -14 }} pointerEvents="none">
          <Defs><RadialGradient id="glow" cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor={kindColor} stopOpacity={0.3} /><Stop offset="1" stopColor={kindColor} stopOpacity={0} /></RadialGradient></Defs>
          <Ellipse cx={130} cy={85} rx={130} ry={85} fill="url(#glow)" />
        </Svg>
        <Animated.View style={{ transform: [{ translateX: shake }] }}>
          {/* Your phone's own number keyboard. A comma works as the decimal point too. */}
          <TextInput
            ref={amountRef}
            value={amount}
            onChangeText={(v) => { dirty.current = true; setErrors({}); setAmount(cleanAmount(v)); }}
            autoFocus={!old}
            keyboardType="decimal-pad"
            inputMode="decimal"
            placeholder={offer ? offer.amount : '0'}
            placeholderTextColor={th.faint2}
            selectionColor={kindColor}
            accessibilityLabel="Amount"
            style={{ fontFamily: displayFont(th), fontSize: 54, color: th.ink, textAlign: 'center', minWidth: 160, paddingVertical: 2, outlineStyle: 'none' }}
          />
        </Animated.View>
        <Pressable onPress={() => nav.openSheet('currency', { onPick: (c) => { dirty.current = true; setCurrency(c); setRateText(''); } })} accessibilityRole="button" accessibilityLabel={`Currency ${currency}`} hitSlop={8} style={{ minHeight: 26, paddingHorizontal: 10, borderRadius: 999, justifyContent: 'center' }}>
          <T size={12} weight="medium" color={th.faint}>{currency} ▾</T>
        </Pressable>
        {offer ? (
          <Pressable onPress={useOffer} accessibilityRole="button" accessibilityLabel={`Use ${offer.amount} as the amount, ${offer.why}`} style={{ marginTop: 6, minHeight: 32, paddingHorizontal: 14, borderRadius: 999, backgroundColor: th.accentSoft, justifyContent: 'center' }}>
            <T size={13} weight="medium" color={th.accent}>Use {offer.amount} · {offer.why}</T>
          </Pressable>
        ) : null}
        {type === 'expense' && amt > 0 && hoursFor(data, amt * (foreign ? rate || 1 : 1)) ? <T size={12.5} color={th.faint} style={{ marginTop: 2 }}>{hoursFor(data, amt * (foreign ? rate || 1 : 1))}</T> : null}
        {discount > 0 ? <T size={12.5} color={th.faint} style={{ marginTop: 2 }}><T size={12.5} color={th.faint} style={{ textDecorationLine: 'line-through' }}>{fmt(itemsSum, { decimals: 2 })}</T>  <T size={12.5} color={th.in}>{fmt(discount, { decimals: 2 })} discount</T></T> : null}
        {errors.amount ? <T size={13} color={th.danger} style={{ marginTop: 6 }}>{errors.amount}</T> : null}
        {foreign ? (
          <Pressable onPress={() => nav.openSheet('rate2', { currency, home, amount: amt, date: isDebt ? today() : date, dateLabel: fmtShort(isDebt ? today() : date), value: rateText || '', onPick: (v) => { dirty.current = true; setRateText(v); } })} accessibilityRole="button" style={{ marginTop: 6 }}>
            <T size={13} color={rate ? th.faint : th.warn} center>
              {rate ? `1 ${currency} = ${fmt(rate, { decimals: 4 })} ${home}${rateText ? ' (your rate)' : ''} · ≈ ${app.money((amt || 0) * rate)} ${home}` : 'Rate to check: no rate saved yet. Tap to type one.'}
            </T>
          </Pressable>
        ) : null}
        {errors.rate ? <T size={13} color={th.danger}>{errors.rate}</T> : null}
      </View>

      <View style={{ flexDirection: 'row', gap: 6, justifyContent: 'center' }}>
        {TYPES.map(([t, l]) => {
          const on = t === 'people' ? isDebt : type === t;
          return (
            <Squish key={t} onPress={() => changeType(t)} accessibilityRole="tab" accessibilityLabel={l} style={{ height: 36, paddingHorizontal: 16, borderRadius: 12, justifyContent: 'center', backgroundColor: on ? kindColor : th.soft, transform: [{ scale: on ? 1.05 : 1 }] }}>
              <T size={13.5} weight={on ? 'semi' : 'medium'} color={on ? onColor : th.muted}>{l}</T>
            </Squish>
          );
        })}
      </View>

      {isDebt ? (
        <View>
          <Seg items={PEOPLE} value={type} onChange={touch(setType)} />
          <T size={13} color={th.faint} center style={{ marginTop: 8 }}>{PEOPLE_HINT[type]}</T>
        </View>
      ) : null}

      {usual.length ? (
        <View style={{ flexDirection: 'row', gap: 6, justifyContent: 'center', flexWrap: 'wrap' }}>
          {usual.map((s) => {
            const c = data.categories[s.categoryId];
            return (
              <Squish key={s.name} onPress={() => pickSuggestion(s)} accessibilityLabel={`Use ${s.name}`} style={{ height: 30, paddingHorizontal: 10, borderRadius: 10, borderWidth: 1, borderStyle: 'dashed', borderColor: th.lineStrong, justifyContent: 'center' }}>
                <T size={12.5} weight="medium" color={th.muted}>{c && !c.deleted ? `${c.emoji} ` : ''}{s.name}</T>
              </Squish>
            );
          })}
        </View>
      ) : null}

      {!isDebt && type !== 'transfer' && !categoryId && topCats.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 6, paddingHorizontal: 2 }}>
          {topCats.map((c) => (
            <Squish key={c.id} onPress={() => { dirty.current = true; setErrors({}); setCategoryId(c.id); }} accessibilityLabel={`Category ${c.name}`} style={{ height: 34, paddingLeft: 4, paddingRight: 11, borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: th.soft }}>
              <Bubble emoji={c.emoji} color={catColor(c)} size={26} />
              <T size={13} weight="medium" color={th.muted}>{c.name}</T>
            </Squish>
          ))}
        </ScrollView>
      ) : null}

      {type !== 'transfer' ? (
        <View>
          <Field value={name} onChangeText={(v) => { dirty.current = true; setErrors({}); setHintAmount(''); setName(v); }} onFocus={() => setNameFocus(true)} onBlur={() => setTimeout(() => setNameFocus(false), 150)} placeholder={type === 'income' ? 'Name, like Salary' : type === 'iowe' ? 'Name, optional, like Rent help' : type === 'owed' ? 'Name, optional, like Dinner' : 'Name, like Countdown'} autoCapitalize="sentences" accessibilityLabel="Name" />
          {suggestions.length ? (
            <Card pad={0} style={{ marginTop: 6, paddingHorizontal: 14 }}>
              {suggestions.map((s, i) => {
                const c = data.categories[s.categoryId];
                return <Row key={s.name} first={i === 0} minHeight={48} label={s.name} sub={`${c && !c.deleted ? `${c.emoji} ${c.name} · ` : ''}${s.count} ${s.count === 1 ? 'time' : 'times'}`} onPress={() => pickSuggestion(s)} chevron={false} />;
              })}
            </Card>
          ) : null}
        </View>
      ) : null}

      {isDebt ? (
        <Card pad={0} style={{ paddingHorizontal: 16 }}>
          <Row first label="Who" right={
            <TextInput value={who} onChangeText={touch(setWho)} onFocus={() => setWhoFocus(true)} onBlur={() => setTimeout(() => setWhoFocus(false), 150)} placeholder="Name" placeholderTextColor={th.faint2} accessibilityLabel="Who" style={{ fontFamily: F.regular, fontSize: 15 * (th.textScale || 1), color: th.ink, minWidth: 140, textAlign: 'right' }} />
          } />
          {people.length ? <Chips style={{ paddingBottom: 10 }}>{people.map((p) => <Chip key={p.name} label={p.name} onPress={() => { dirty.current = true; setWho(p.name); setWhoFocus(false); }} />)}</Chips> : null}
          <Row label="Pay back by" value={dueDate ? fmtShort(dueDate, { weekday: true }) : 'No date'} onPress={() => nav.openSheet('date', { value: dueDate, title: 'Pay back by', long: true, clearLabel: 'No date', onPick: touch(setDueDate) })} />
        </Card>
      ) : (
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
          {type !== 'transfer' ? (
            <Squish onPress={() => nav.openSheet('category', { kind: catKind, value: categoryId, onPick: (cid) => { dirty.current = true; setErrors({}); setCategoryId(cid); } })} accessibilityLabel={`Category ${cat && !cat.deleted ? cat.name : 'not picked'}`} style={[pill, { paddingLeft: 6 }, errors.category ? { borderWidth: 1.5, borderColor: th.danger } : null]}>
              {cat && !cat.deleted ? <Bubble emoji={cat.emoji} color={catColor(cat)} size={28} /> : <View style={{ width: 28, height: 28, borderRadius: 10, borderWidth: 1.5, borderStyle: 'dashed', borderColor: th.lineStrong }} />}
              <T size={14} weight="medium" color={cat && !cat.deleted ? th.ink : th.muted}>{cat && !cat.deleted ? cat.name : 'Category'}</T>
            </Squish>
          ) : null}
          <Squish onPress={() => nav.openSheet('date', { value: date, onPick: touch(setDate) })} accessibilityLabel={`Date ${datePill}`} style={[pill, willWait ? { backgroundColor: th.warnSoft } : null]}>
            <Icon name="calendar" size={15} color={willWait ? th.warn : th.muted} />
            <T size={14} weight="medium" color={willWait ? th.warn : th.ink}>{datePill}</T>
          </Squish>
          {type === 'expense' ? (
            <Squish onPress={pickShop} accessibilityLabel={shop ? `Place ${shop.name}` : 'Pick a place'} style={[pill, shopGuess ? { borderWidth: 1, borderColor: th.lineStrong } : null]}>
              <Icon name="map-pin" size={15} color={shop ? th.ink : th.muted} />
              <T size={14} weight="medium" color={shop ? th.ink : th.muted} numberOfLines={1} style={{ maxWidth: 170 }}>{shop ? shop.name : 'Place'}</T>
            </Squish>
          ) : null}
          {!future ? (
            <Squish onPress={() => { dirty.current = true; setNotPaid(!notPaid); }} accessibilityRole="switch" accessibilityLabel="Not paid yet" style={[pill, notPaid ? { backgroundColor: th.warnSoft, borderWidth: 1, borderColor: th.warnBorder } : null]}>
              <T size={13.5} weight="medium" color={notPaid ? th.warn : th.muted}>{notPaid ? '✓ ' : ''}{type === 'income' ? 'Not arrived yet' : type === 'transfer' ? 'Not moved yet' : 'Not paid yet'}</T>
            </Squish>
          ) : null}
        </View>
      )}

      {type === 'transfer' ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <AccButton a={acc} label="From" on={!!acc} star={starFor(accountId, 'from')} app={app} th={th} onPress={() => pickAccount(setAccountId, 'From')} onLongPress={() => setDefault(accountId, 'from')} />
          <Squish onPress={swap} accessibilityLabel="Swap From and To" style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: th.soft, alignItems: 'center', justifyContent: 'center' }}><T size={17}>⇄</T></Squish>
          <AccButton a={toAcc} label="To" on={!!toAcc} star={starFor(toAccountId, 'to')} app={app} th={th} onPress={() => pickAccount(setToAccountId, 'To')} onLongPress={() => setDefault(toAccountId, 'to')} />
        </View>
      ) : (
        <View style={{ gap: 6 }}>
          <T size={12} color={th.faint} style={{ marginLeft: 4 }}>{isDebt ? (type === 'iowe' ? 'Did the money come into an account?' : 'Did the money leave an account?') : accLabel}</T>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8, paddingRight: 4 }}>
            {isDebt ? (
              <Squish onPress={() => { dirty.current = true; setAccountId(null); }} accessibilityRole="radio" accessibilityLabel="No, just keep track" style={{ minHeight: 52, borderRadius: 16, paddingHorizontal: 14, justifyContent: 'center', backgroundColor: !accountId ? alpha(PEOPLE_COLOR, 0.16) : th.soft, borderWidth: 1.5, borderColor: !accountId ? PEOPLE_COLOR : 'transparent' }}>
                <T size={13.5} weight="medium">No, just keep track</T>
              </Squish>
            ) : null}
            {places.map((pl) => {
              const shown = placeAcc(pl, accountId);
              return (
                <View key={pl.key} style={{ minWidth: 150 }}>
                  <AccButton a={shown} more={pl.accounts.length > 1} on={pl.accounts.some((x) => x.id === accountId)} star={!isDebt && pl.accounts.some((x) => starFor(x.id))} app={app} th={th} onPress={() => pressPlace(pl, accountId)} onLongPress={() => setDefault(shown.id)} />
                </View>
              );
            })}
            {!places.length ? <View style={{ minWidth: 150 }}><AccButton a={null} app={app} th={th} onPress={() => nav.push('account', {})} /></View> : null}
          </ScrollView>
          {isDebt ? <T size={11.5} color={th.faint} style={{ marginLeft: 4 }}>{accountId ? 'That balance changes today. Pay it back later from any account.' : 'None of your balances change. Pay it back from any account, any time.'}</T>
            : !old ? <T size={11.5} color={th.faint} style={{ marginLeft: 4 }}>Hold an account to make it your ★ default for {type === 'income' ? 'In' : 'Out'}</T> : null}
        </View>
      )}
      {crossTransfer ? (
        <Card pad={0} style={{ paddingHorizontal: 16 }}>
          <Row first label={`Arrives as (${toAcc.currency})`} right={<TextInput value={toAmount} onChangeText={touch(setToAmount)} keyboardType="decimal-pad" placeholder={arrivesGuess ? `≈ ${fmt(arrivesGuess, { decimals: 0 })}` : 'Amount'} placeholderTextColor={th.faint2} accessibilityLabel="Amount that arrives" style={{ fontFamily: F.regular, fontSize: 15, color: th.ink, minWidth: 110, textAlign: 'right' }} />} />
        </Card>
      ) : null}
      {shopGuess && shop ? <T size={12} color={th.faint} center>Place: you're near {shop.name}. Tap it to change.</T> : null}
      {isRefund && !old ? <RefundFor amount={amt} accountId={accountId} value={refundOf} onPick={(v) => { dirty.current = true; setRefundOf(v); }} /> : null}
      {willWait ? <T size={13} color={th.warn} center>Upcoming: not in your balance yet. {future ? `On ${fmtShort(date, { weekday: true })} Home asks` : 'Home asks'} “{type === 'income' ? 'Did it arrive?' : 'Did you pay it?'}”</T> : null}
      {errors.account || errors.category || errors.who ? <T size={13} color={th.danger} center>{errors.account || errors.category || errors.who}</T> : null}


      <Card pad={0} style={{ paddingHorizontal: 16 }}>
        <Pressable onPress={() => setMore(!more)} accessibilityRole="button" accessibilityState={{ expanded: more }} style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <T size={14} weight="medium" color={more ? th.muted : th.link || th.accent} numberOfLines={1} style={{ flex: 1 }}>{more ? 'Details' : '+ Details'}<T size={13} color={th.faint}>{'  '}{[itemList.length ? `${itemList.length} ${itemList.length === 1 ? 'item' : 'items'}` : type === 'expense' ? 'items' : null, tags.trim() || null, preset === 'never' ? null : repeatLabel.toLowerCase(), description ? 'note' : null, photos.length ? 'receipt' : null, type === 'expense' && !old ? 'split' : null].filter(Boolean).join(' · ')}</T></T>
          <Icon name={more ? 'chevron-up' : 'chevron-down'} size={18} color={th.faint} />
        </Pressable>
        {more ? (
          <>
        {type === 'expense' ? (
          itemsOpen || rows.length ? (
            <View style={{ paddingVertical: 10, borderTopWidth: 1, borderTopColor: th.line }}>
              <ItemsEditor rows={rows} paid={paid} shopName={shop ? shop.name : ''} notId={old ? old.id : null} onChange={(v) => { dirty.current = true; setRows(v.rows); setPaid(v.paid); if (!v.rows.length) setPaid(null); }} />
            </View>
          ) : (
            <>
              <Row label="🧾 Items" sub="Item, quantity, price. The total adds itself up." onPress={() => { setItemsOpen(true); setRows([{ name: '', qty: '1', price: '' }]); }} />
              {lastShop ? <Row label={`Same as last time? (${lastShop.items.length} ${lastShop.items.length === 1 ? 'item' : 'items'})`} sub={`From ${shop.name}, ${fmtShort(lastShop.date, { weekday: true })}. Fix the quantities after.`} onPress={() => { dirty.current = true; setItemsOpen(true); setPaid(null); setRows(toRows(lastShop.items)); }} /> : null}
            </>
          )
        ) : null}
        <Row label="Repeats" value={repeatLabel} onPress={() => setRepeatOpen(!repeatOpen)} right={null} chevron={false} />
        {repeatOpen ? (
          <Chips style={{ paddingBottom: 14 }}>
            {[['never', 'Never'], ['weekly', 'Weekly'], ['fortnightly', 'Fortnightly'], ['monthly', 'Monthly']].map(([pr, l]) => (
              <Chip key={pr} label={l} on={preset === pr} onPress={() => { dirty.current = true; setPreset(pr); setRepeatOpen(false); }} />
            ))}
            <Chip label="Custom" on={preset === 'custom'} onPress={() => nav.push('repeat', { draftRule: customRule, start: isDebt ? dueDate : date, type, onDone: (r) => { dirty.current = true; setCustomRule(r); setPreset('custom'); setRepeatOpen(false); } })} />
          </Chips>
        ) : null}
        {type === 'expense' ? (
          <Row label="🌏 Sent abroad" sub={abroadOn ? null : 'Wise, Remitly, a bank: see what it really cost'} right={<Toggle value={abroadOn} onChange={(v) => { dirty.current = true; setAbroadOn(v); }} label="Sent abroad" />} />
        ) : null}
        {type === 'expense' && abroadOn ? (
          <View style={{ paddingBottom: 12, gap: 10 }}>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
              <Field label="They got" value={abroadGot} onChangeText={touch(setAbroadGot)} keyboardType="decimal-pad" placeholder="10,412" style={{ flex: 1 }} inputStyle={{ backgroundColor: th.soft }} />
              <Button small kind="secondary" label={abroadCur} onPress={() => nav.openSheet('currency', { value: abroadCur, onPick: (c) => { dirty.current = true; setAbroadCur(c); } })} style={{ minHeight: 50 }} />
            </View>
            <Field label="Service" value={abroadService} onChangeText={touch(setAbroadService)} placeholder="Wise" autoCapitalize="words" inputStyle={{ backgroundColor: th.soft }} />
            {(() => {
              const c = abroadCost({ amount: amt || 0, rate: foreign ? rate || 1 : 1, abroad: { got: parseAmount(abroadGot), gotCurrency: abroadCur } }, app.homePerUnit);
              if (!c) return <T size={12.5} color={th.faint}>Type the amount you sent above, fees included, and what arrived here.</T>;
              if (c.cost === null) return <T size={12.5} color={th.faint}>No market rate for {abroadCur} yet. It shows once Bag has one.</T>;
              return <T size={13} color={c.cost > 0 ? th.warn : th.in}>Real cost {app.money(c.cost)} ({c.pct}%) against the market rate. You got {c.rate} {abroadCur} per {home}.</T>;
            })()}
          </View>
        ) : null}
        {type === 'expense' && !old ? (
          <Row label="Split with someone" right={<Toggle value={split} onChange={(v) => { dirty.current = true; setSplit(v); }} label="Split with someone" />} />
        ) : null}
        {split ? (
          <View style={{ paddingBottom: 12, gap: 10 }}>
            <Field label="With" value={splitWho} onChangeText={touch(setSplitWho)} placeholder="Name" inputStyle={{ backgroundColor: th.soft }} />
            <Seg small items={[{ id: 'equal', label: 'Equally' }, { id: 'amount', label: 'Their share' }]} value={splitHow} onChange={setSplitHow} />
            {splitHow === 'amount' ? <Field value={splitShare} onChangeText={touch(setSplitShare)} keyboardType="decimal-pad" placeholder="Their share" inputStyle={{ backgroundColor: th.soft }} /> : null}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T color={th.muted}>Your share</T><T color={th.out}>{app.money(-Math.max(0, (amt || 0) - share), { currency })}</T></View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T color={th.muted}>{splitWho.trim() || 'They'} owe{splitWho.trim() ? 's' : ''} you</T><T>{app.money(share, { currency })}</T></View>
            {errors.split ? <T size={13} color={th.danger}>{errors.split}</T> : null}
          </View>
        ) : null}
          </>
        ) : null}
      </Card>

      {more ? (
      <View>
        <Field label="Tags" value={tags} onChangeText={touch(setTags)} placeholder="#trip #birthday" autoCapitalize="none" accessibilityLabel="Tags" style={{ marginBottom: 10 }} />
        <Field label="Note" value={description} onChangeText={touch(setDescription)} onFocus={() => setDescFocus(true)} onBlur={() => setTimeout(() => setDescFocus(false), 150)} placeholder="Optional" multiline inputStyle={{ paddingTop: 14, paddingBottom: 14 }} />
        {descs.length ? (
          <Chips style={{ marginTop: 8 }}>
            {descs.map((d) => <Chip key={d.text} label={d.text.length > 28 ? `${d.text.slice(0, 27)}…` : d.text} onPress={() => { dirty.current = true; setDescription(d.text); setDescFocus(false); }} />)}
          </Chips>
        ) : null}
      </View>
      ) : null}
      {more && type !== 'transfer' ? (
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <T>Receipt</T>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button label="Camera" icon="camera" kind="secondary" small onPress={() => addPhoto('camera')} />
              <Button label="Photos" icon="image" kind="secondary" small onPress={() => addPhoto('library')} />
            </View>
          </View>
          {photos.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
              {photos.map((u) => (
                <View key={u}>
                  <Image source={{ uri: u }} style={{ width: 72, height: 72, borderRadius: 12, backgroundColor: th.soft }} accessibilityLabel="Receipt photo" />
                  <Pressable onPress={() => { dirty.current = true; setPhotos((ps) => ps.filter((x) => x !== u)); }} accessibilityRole="button" accessibilityLabel="Remove photo" hitSlop={8} style={{ position: 'absolute', top: -6, right: -6, width: 24, height: 24, borderRadius: 12, backgroundColor: th.ink, alignItems: 'center', justifyContent: 'center' }}>
                    <T size={12} color={th.bg}>✕</T>
                  </Pressable>
                </View>
              ))}
            </View>
          ) : <T size={13} color={th.faint} style={{ marginTop: 6 }}>Kept on this phone only.</T>}
        </Card>
      ) : null}
      {old && old.repeatId && preset !== 'never' ? <T size={13} color={th.faint}>Changes apply to this record and to the repeat from now on.</T> : null}
    </Screen>
  );
}
