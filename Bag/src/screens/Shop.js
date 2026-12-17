// 2.6: items inside a record, the place you bought them, and refunds linked
// to a spend. Pieces used by Add, the record page, Reports and the sheets.
import React, { useEffect, useMemo, useState } from 'react';
import { TextInput, View } from 'react-native';
import { useApp } from '../state/store';
import { Bubble, Button, Card, F, Field, Icon, Row, T, useTheme, Press as Pressable } from '../ui/kit';
import { catColor } from '../lib/look';
import { fmtShort, today } from '../lib/dates';
import { cleanAmount, fmt, parseAmount, round2 } from '../lib/money';
import { live } from '../lib/ledger';
import { crossShop, priceWatch, itemNames, itemsTotal, lastPrice, lastShopItems, lineTotal, nearShops, parseList, priceChanges, recentShops, shopTotals } from '../lib/shop';
import { hereNow, osmNear, whyNoPlace } from '../lib/where';
import { metres } from '../lib/shop';

const m2 = (n) => fmt(n, { decimals: 2 });
const visitsLabel = (data, name) => {
  const s = recentShops(data).find((x) => x.name.toLowerCase() === String(name).toLowerCase());
  const n = s ? s.count : 1;
  return `${n} ${n === 1 ? 'visit' : 'visits'}`;
};

/* ------------------------------ Place sheet ------------------------------ */
// Recent places (how often, what you usually buy there), a new one, or near you.
export function ShopSheet({ p, done }) {
  const app = useApp();
  const th = useTheme();
  const { data } = app;
  const [typed, setTyped] = useState('');
  const [here, setHere] = useState(null);
  const [looking, setLooking] = useState(false);
  const [noLoc, setNoLoc] = useState(null); // 'off' | 'slow'
  const [osm, setOsm] = useState(null); // null: not looked, []: none
  const shops = useMemo(() => recentShops(data), [data.records]);
  const near = useMemo(() => nearShops(shops, here), [shops, here]);
  const q = typed.trim().toLowerCase();
  const list = q ? shops.filter((s) => s.name.toLowerCase().includes(q)) : shops.slice(0, 8);
  // 2.7: a place picked while Bag knows where you are keeps that spot, so
  // "Near you" finds it next time.
  const pick = (s) => {
    const withSpot = s && !Number.isFinite(s.lat) && here ? { ...s, lat: here.lat, lng: here.lng } : s;
    p.onPick && p.onPick(withSpot);
    done();
  };
  const lookNear = async () => {
    setLooking(true);
    setNoLoc(null);
    const h = await hereNow({ ask: true, timeout: 10000 });
    setLooking(false);
    if (!h) { setNoLoc(await whyNoPlace()); return; }
    setHere(h);
    const mine = new Set(shops.map((x) => x.name.toLowerCase()));
    const found = await osmNear(h, { radius: 300, timeout: 5000 });
    setOsm(found.filter((x) => !mine.has(x.name.toLowerCase())).map((x) => ({ ...x, away: metres(h, x) })).sort((a, b) => a.away - b.away));
  };
  const catOf = (s) => (s.categoryId && data.categories[s.categoryId] && !data.categories[s.categoryId].deleted ? data.categories[s.categoryId] : null);
  const shopRow = (s, i, sub) => {
    const c = catOf(s);
    return (
      <Row key={s.name} first={i === 0} label={`📍 ${s.name}`} sub={sub || `${s.count} ${s.count === 1 ? 'visit' : 'visits'}${c ? ` · usually ${c.name}` : ''}`}
        onPress={() => pick({ name: s.name, lat: s.lat, lng: s.lng, categoryId: s.categoryId })} chevron={false} />
    );
  };
  return (
    <View style={{ gap: 10 }}>
      <Field value={typed} onChangeText={setTyped} placeholder="Type a place, like Countdown" autoCapitalize="words" accessibilityLabel="Place name" />
      {typed.trim() && !shops.some((s) => s.name.toLowerCase() === q) ? (
        <Button label={`Use “${typed.trim()}”${here ? ' · save it here' : ''}`} icon="map-pin" kind="secondary" onPress={() => pick({ name: typed.trim(), ...(here ? { lat: here.lat, lng: here.lng } : {}) })} />
      ) : null}
      {here ? (
        <View>
          {near.length ? (
            <View>
              <T size={12} color={th.faint} style={{ marginLeft: 4, marginBottom: 2 }}>Your places near you</T>
              {near.slice(0, 4).map((s, i) => shopRow(s, i, `${s.away < 1000 ? `${s.away} m` : `${round2(s.away / 1000)} km`} away · ${s.count} ${s.count === 1 ? 'visit' : 'visits'}`))}
            </View>
          ) : null}
          {osm && osm.length ? (
            <View style={{ marginTop: near.length ? 8 : 0 }}>
              <T size={12} color={th.faint} style={{ marginLeft: 4, marginBottom: 2 }}>Shops nearby</T>
              {osm.slice(0, 6).map((s, i) => (
                <Row key={`osm${s.name}`} first={i === 0} label={`📍 ${s.name}`} sub={`${s.away} m away${s.kind ? ` · ${s.kind.replace(/_/g, ' ')}` : ''}`} chevron={false}
                  onPress={() => pick({ name: s.name, lat: s.lat, lng: s.lng })} />
              ))}
            </View>
          ) : null}
          {!near.length && osm && !osm.length ? <T size={13} color={th.faint} center>Nothing found close by. Type the name and Bag saves it here.</T> : null}
          {!near.length && !osm ? <T size={13} color={th.faint} center>Looking for shops nearby…</T> : null}
        </View>
      ) : (
        <Pressable onPress={lookNear} accessibilityRole="button" style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 14, backgroundColor: th.soft, paddingHorizontal: 12 }}>
          <Icon name="navigation" size={15} color={th.link || th.accent} />
          <T size={14} weight="medium" color={th.link || th.accent} center>{looking ? 'Looking…' : noLoc === 'off' ? 'Location is off for Bag · tap to ask again' : noLoc === 'slow' ? "Couldn't get a fix · tap to try again" : 'Near you'}</T>
        </Pressable>
      )}
      {list.length ? (
        <View>
          <T size={12} color={th.faint} style={{ marginLeft: 4, marginBottom: 2 }}>{q ? 'Your places' : 'Recent places'}</T>
          {list.map((s, i) => shopRow(s, i))}
        </View>
      ) : !typed.trim() ? <T size={13} color={th.faint} center>No places yet. Type one, and next time it's here.</T> : null}
      {p.value ? <Button label="No place" kind="ghost" onPress={() => pick(null)} /> : null}
    </View>
  );
}

/* ------------------------------ Items on Add ------------------------------ */
// rows: [{ name, qty, price }] as typed text. paid: the total paid text when
// you changed it. Calls onChange({ rows, paid }).
export function ItemsEditor({ rows, paid, shopName, onChange, notId }) {
  const app = useApp();
  const th = useTheme();
  const { data } = app;
  const [focus, setFocus] = useState(-1);
  const [paste, setPaste] = useState(null);
  const sum = itemsTotal(rows.map((r) => ({ qty: parseAmount(r.qty) || 0, price: parseAmount(r.price) || 0 })));
  const paidNum = paid !== null && paid !== undefined && paid !== '' ? parseAmount(paid) : null;
  const disc = paidNum !== null && sum > paidNum ? round2(sum - paidNum) : 0;
  const set = (i, patch) => onChange({ rows: rows.map((r, k) => (k === i ? { ...r, ...patch } : r)), paid });
  const add = (r = { name: '', qty: '1', price: '' }) => onChange({ rows: [...rows, r], paid });
  const drop = (i) => onChange({ rows: rows.filter((_, k) => k !== i), paid });
  const last = useMemo(() => lastShopItems(data, shopName, { not: notId }), [shopName, data.records]);
  const sugg = focus >= 0 && rows[focus] ? itemNames(data, rows[focus].name, shopName).filter((s) => s.name.toLowerCase() !== String(rows[focus].name).trim().toLowerCase()).slice(0, 4) : [];
  const cell = { fontFamily: F.regular, fontSize: 14.5 * (th.textScale || 1), color: th.ink, paddingVertical: 6, paddingHorizontal: 6, borderRadius: 8, backgroundColor: th.soft, outlineStyle: 'none' };
  const fillPrice = (i, name) => {
    const lp = lastPrice(data, name, shopName);
    if (lp && !rows[i].price) set(i, { name, price: String(lp.price) });
    else set(i, { name });
  };
  return (
    <View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
        <T size={13} weight="semi" color={th.muted}>Items{rows.length ? ` · ${rows.length}` : ''}</T>
        <Pressable onPress={() => setPaste(paste === null ? '' : null)} hitSlop={8} accessibilityRole="button"><T size={12.5} color={th.link || th.accent}>{paste === null ? 'Paste a list' : 'Close'}</T></Pressable>
      </View>
      {paste !== null ? (
        <View style={{ gap: 6, marginBottom: 8 }}>
          <Field value={paste} onChangeText={setPaste} multiline placeholder={'Bread 3.50\nMilk 2L 2 x 4.29'} inputStyle={{ minHeight: 80, paddingTop: 10 }} accessibilityLabel="Paste a list" />
          <Button small label="Add these" kind="secondary" onPress={() => { const got = parseList(paste).map((it) => ({ name: it.name, qty: String(it.qty), price: it.price ? String(it.price) : '' })); if (got.length) onChange({ rows: [...rows.filter((r) => r.name || r.price), ...got], paid }); setPaste(null); }} />
        </View>
      ) : null}
      {!rows.length && last ? (
        <Pressable onPress={() => onChange({ rows: last.items.map((it) => ({ name: it.name, qty: String(it.qty), price: String(it.price) })), paid: null })} accessibilityRole="button" style={{ minHeight: 40, justifyContent: 'center', marginBottom: 6 }}>
          <T size={13.5} color={th.link || th.accent}>Same as last time? ({last.items.length} {last.items.length === 1 ? 'item' : 'items'}, {fmtShort(last.date, { weekday: true })}) ›</T>
        </Pressable>
      ) : null}
      {rows.length ? (
        <View style={{ flexDirection: 'row', gap: 6, paddingHorizontal: 2, marginBottom: 2 }}>
          <T size={11} color={th.faint} style={{ flex: 1 }}>Item</T>
          <T size={11} color={th.faint} style={{ width: 44, textAlign: 'center' }}>Qty</T>
          <T size={11} color={th.faint} style={{ width: 62, textAlign: 'right' }}>Price</T>
          <T size={11} color={th.faint} style={{ width: 62, textAlign: 'right' }}>Total</T>
          <View style={{ width: 22 }} />
        </View>
      ) : null}
      {rows.map((r, i) => (
        <View key={i}>
          <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', paddingVertical: 4, borderTopWidth: 1, borderTopColor: th.line }}>
            <TextInput value={r.name} onChangeText={(v) => set(i, { name: v })} onFocus={() => setFocus(i)} onBlur={() => setTimeout(() => { setFocus(-1); if (r.name && !r.price) fillPrice(i, r.name); }, 150)} placeholder="Item" placeholderTextColor={th.faint2} accessibilityLabel={`Item ${i + 1}`} style={[cell, { flex: 1, flexBasis: 0, minWidth: 0 }]} />
            <TextInput value={r.qty} onChangeText={(v) => set(i, { qty: cleanAmount(v) })} keyboardType="decimal-pad" accessibilityLabel={`Quantity ${i + 1}`} style={[cell, { width: 44, minWidth: 0, textAlign: 'center' }]} />
            <TextInput value={r.price} onChangeText={(v) => set(i, { price: cleanAmount(v) })} keyboardType="decimal-pad" placeholder="0.00" placeholderTextColor={th.faint2} accessibilityLabel={`Price ${i + 1}`} style={[cell, { width: 62, minWidth: 0, textAlign: 'right' }]} />
            <T size={14} weight="semi" style={{ width: 62, textAlign: 'right' }}>{m2(lineTotal({ qty: parseAmount(r.qty) || 0, price: parseAmount(r.price) || 0 }))}</T>
            <Pressable onPress={() => drop(i)} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Remove ${r.name || 'item'}`} style={{ width: 22, alignItems: 'center' }}><T size={13} color={th.faint}>✕</T></Pressable>
          </View>
          {focus === i && sugg.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingBottom: 6 }}>
              {sugg.map((s) => (
                <Pressable key={s.name} onPress={() => set(i, { name: s.name, price: r.price || String(s.price) })} style={{ paddingHorizontal: 10, minHeight: 28, justifyContent: 'center', borderRadius: 9, borderWidth: 1, borderStyle: 'dashed', borderColor: th.lineStrong }}>
                  <T size={12} color={th.muted}>{s.name} · {m2(s.price)}{s.shop ? ` at ${s.shop}` : ''}</T>
                </Pressable>
              ))}
            </View>
          ) : null}
        </View>
      ))}
      <Pressable onPress={() => add()} accessibilityRole="button" style={{ minHeight: 40, justifyContent: 'center', borderTopWidth: rows.length ? 1 : 0, borderTopColor: th.line }}>
        <T size={13.5} color={th.muted}>+ Add item</T>
      </Pressable>
      {rows.length ? (
        <View style={{ borderTopWidth: 1, borderTopColor: th.line, paddingTop: 8, gap: 6 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T size={14}>Items add up to</T><T size={14}>{m2(sum)}</T></View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <T size={14}>Total paid{paidNum !== null ? <T size={11.5} color={th.faint}> · edited</T> : null}</T>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              {paidNum !== null ? <Pressable onPress={() => onChange({ rows, paid: null })} hitSlop={8} accessibilityRole="button" accessibilityLabel="Back to the items' total"><T size={15} color={th.link || th.accent}>↺</T></Pressable> : null}
              <TextInput value={paidNum !== null ? paid : ''} onChangeText={(v) => onChange({ rows, paid: cleanAmount(v) })} keyboardType="decimal-pad" placeholder={m2(sum)} placeholderTextColor={th.ink} accessibilityLabel="Total paid" style={[cell, { minWidth: 82, textAlign: 'right', fontFamily: F.semi || F.regular }]} />
            </View>
          </View>
          {disc > 0 ? <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T size={14} color={th.in}>Discount</T><T size={14} color={th.in}>−{m2(disc)}</T></View> : null}
          {paidNum !== null && paidNum > sum + 0.004 ? <T size={12} color={th.warn}>That's more than the items add up to. Bag keeps what you typed.</T> : null}
          <T size={11.5} color={th.faint}>Tap Total paid to type what the receipt says. ↺ goes back to the items' total.</T>
        </View>
      ) : null}
    </View>
  );
}

/* ------------------------------ Record page ------------------------------ */
export function ItemsCard({ r }) {
  const app = useApp();
  const th = useTheme();
  const nav = require('../nav').useNav();
  const { data } = app;
  const items = r.items || [];
  const changes = useMemo(() => priceChanges(data, r), [data.records, r.id]);
  if (!items.length && !(r.shop && r.shop.name)) return null;
  const sum = itemsTotal(items);
  const disc = sum > r.amount ? round2(sum - r.amount) : 0;
  return (
    <>
      {r.shop && r.shop.name ? (
        <Card pad={0} style={{ paddingHorizontal: 16 }}>
          <Row first label={`📍 ${r.shop.name}`} sub={visitsLabel(data, r.shop.name)} chevron={false} />
        </Card>
      ) : null}
      {items.length ? (
        <Card>
          {items.map((it, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: 6, paddingVertical: 7, borderTopWidth: i ? 1 : 0, borderTopColor: th.line }}>
              <T size={14} style={{ flex: 1 }} numberOfLines={1}>{it.name}</T>
              <T size={13} color={th.muted} style={{ width: 80, textAlign: 'right' }}>{fmt(it.qty, { decimals: it.qty % 1 ? 2 : 0 })} × {m2(it.price)}</T>
              <T size={14} weight="semi" style={{ width: 70, textAlign: 'right' }}>{m2(lineTotal(it))}</T>
            </View>
          ))}
          {disc > 0 ? <View style={{ flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: th.line, paddingTop: 8 }}><T size={14} color={th.in}>Discount</T><T size={14} color={th.in}>−{m2(disc)}</T></View> : null}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}><T size={15} weight="semi">Paid</T><T size={15} weight="semi">{m2(r.amount)}</T></View>
          <Button small kind="ghost" label="Copy as new list" icon="copy" onPress={() => nav.push('add', { prefill: { type: 'expense', name: r.name, categoryId: r.categoryId, accountId: r.accountId, shop: r.shop || null, items: items.map((it) => ({ ...it })), date: today() } })} style={{ marginTop: 6 }} />
        </Card>
      ) : null}
      {changes.length ? (
        <Card>
          <T size={13} weight="semi" color={th.muted} style={{ marginBottom: 4 }}>Prices you've paid before</T>
          {changes.map((c) => (
            <View key={c.name} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5 }}>
              <T size={14}>{c.name}</T>
              <T size={13.5}>{m2(c.price)} <T size={12} color={th.faint}>· {c.diff === 0 ? `same as ${fmtShort(c.beforeDate)}` : `${m2(c.before)} on ${fmtShort(c.beforeDate)}`}</T>{c.diff ? <T size={12} color={c.diff > 0 ? th.out : th.in}> {c.diff > 0 ? '▲' : '▼'} {m2(Math.abs(c.diff))}</T> : null}</T>
            </View>
          ))}
        </Card>
      ) : null}
    </>
  );
}

/* ------------------------------ Price watch ------------------------------ */
// 2.7: things you buy often that cost more now, from the items you type in.
export function PriceWatchCard() {
  const app = useApp();
  const th = useTheme();
  const { data, money } = app;
  const list = useMemo(() => priceWatch(data), [data.records]);
  if (!list.length) return null;
  return (
    <Card style={{ gap: 6, borderWidth: 1, borderColor: th.warnBorder }}>
      <T size={11} weight="semi" color={th.faint} style={{ letterSpacing: 1.4 }}>PRICE WATCH</T>
      {list.map((x) => (
        <View key={x.name} style={{ paddingVertical: 4 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <T size={14} weight="medium">{x.name}</T>
            <T size={14} weight="semi" color={th.out}>▲ {money(x.diff)} <T size={12} color={th.faint}>({x.pct}%)</T></T>
          </View>
          <T size={12} color={th.faint}>{money(x.now)} now, {money(x.was)} on {fmtShort(x.wasDate)}{x.cheapest ? ` · ${money(x.cheapest.price)} last time at ${x.cheapest.shop}` : ''}</T>
        </View>
      ))}
      <T size={11.5} color={th.faint}>From the items you've typed into your spends.</T>
    </Card>
  );
}

/* ------------------------------ Reports › Spending ------------------------------ */
export function ShopsCard({ from, to }) {
  const app = useApp();
  const th = useTheme();
  const { data, money } = app;
  const list = useMemo(() => shopTotals(data, from, to), [data.records, from, to]);
  const cross = useMemo(() => crossShop(data), [data.records]);
  if (!list.length) return null;
  const all = list.reduce((t, s) => t + s.total, 0) || 1;
  return (
    <Card>
      <T size={13} weight="semi" color={th.muted} style={{ marginBottom: 4 }}>Where you shop</T>
      {list.slice(0, 6).map((s) => (
        <View key={s.name} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 }}>
          <T size={14} style={{ flex: 1 }} numberOfLines={1}>📍 {s.name} <T size={12} color={th.faint}>· {s.count} {s.count === 1 ? 'visit' : 'visits'} · {Math.round((s.total / all) * 100)}%</T></T>
          <T size={14} weight="semi">{money(s.total)}</T>
        </View>
      ))}
      {cross.length ? (
        <View style={{ borderTopWidth: 1, borderTopColor: th.line, marginTop: 6, paddingTop: 8 }}>
          <T size={13} weight="semi" color={th.muted} style={{ marginBottom: 4 }}>Same item, different shop</T>
          {cross.map((c) => (
            <View key={c.name} style={{ paddingVertical: 5 }}>
              <T size={14}>{c.name}</T>
              <T size={12.5} color={th.muted}>{c.at.map((a, i) => `${m2(a.price)} ${a.shop}${i === 0 ? ' ✓' : ''}`).join(' · ')}</T>
            </View>
          ))}
          <T size={11.5} color={th.faint} style={{ marginTop: 4 }}>From the items you've added. ✓ is the cheapest last price.</T>
        </View>
      ) : null}
    </Card>
  );
}

/* ------------------------------ Refund picker on Add ------------------------------ */
// Recent spends from that account, closest amount first.
export function RefundFor({ amount, accountId, value, onPick }) {
  const app = useApp();
  const th = useTheme();
  const { data, money } = app;
  const list = useMemo(() => {
    const from = new Date(Date.now() - 90 * 864e5).toISOString().slice(0, 10);
    return live(data.records).filter((r) => r.type === 'expense' && r.status !== 'pending' && r.status !== 'skipped' && r.date >= from && (!accountId || r.accountId === accountId))
      .sort((a, b) => (amount > 0 ? Math.abs(a.amount - amount) - Math.abs(b.amount - amount) : (a.date < b.date ? 1 : -1))).slice(0, 5);
  }, [data.records, amount, accountId]);
  const picked = value ? data.records[value] : null;
  const cat = picked ? data.categories[picked.categoryId] : null;
  useEffect(() => { if (value && !data.records[value]) onPick(null); }, [value]);
  if (!list.length) return <T size={12.5} color={th.faint} center>No spends in the last 90 days to link it to. It goes in as income.</T>;
  return (
    <Card pad={0} style={{ paddingHorizontal: 16 }}>
      <T size={12} color={th.faint} style={{ paddingTop: 10 }}>Refund for · recent spends{accountId ? ' from this account' : ''}, closest amount first</T>
      {list.map((r, i) => {
        const c = data.categories[r.categoryId];
        return (
          <Row key={r.id} first={i === 0} left={c ? <Bubble emoji={c.emoji} color={catColor(c)} size={30} /> : null} label={r.name || (c ? c.name : 'Spend')}
            sub={`${fmtShort(r.date, { weekday: true })}${c ? ` · ${c.name}` : ''} · ${money(r.amount, { currency: r.currency })}`}
            right={<T size={16} color={value === r.id ? th.in : th.faint2}>{value === r.id ? '✓' : '○'}</T>}
            onPress={() => onPick(value === r.id ? null : r.id)} chevron={false} />
        );
      })}
      {picked && cat ? <T size={12.5} color={th.muted} style={{ paddingBottom: 10 }}>Comes off {cat.name} instead of counting as income.</T> : <T size={12.5} color={th.faint} style={{ paddingBottom: 10 }}>Not linked: it counts as income.</T>}
    </Card>
  );
}
