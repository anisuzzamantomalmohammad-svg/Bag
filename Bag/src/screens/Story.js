// 2.7: your month as a story, six screens through the worlds: the city for
// what you spent, the balloon for what you kept, the aurora for the jars,
// stars for no-spend days, the campfire for your best streak. Tap to go on,
// hold to pause. It's ready on the 1st and stays in Reports.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, Share, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useApp } from '../state/store';
import { useNav } from '../nav';
import { Button, Icon, T } from '../ui/kit';
import { World } from '../ui/worlds';
import { monthRecap, wantDays } from '../lib/plan';
import { splitOf } from '../lib/split';
import { addDays, lastDayOfMonth, monthLabel, parseYmd } from '../lib/dates';
import { round2 } from '../lib/money';

const native = Platform.OS !== 'web';
const SHOW_MS = 5000;

export default function Story({ month }) {
  const app = useApp();
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const { data, flows, money } = app;
  const m = month || addDays(`${new Date().toISOString().slice(0, 7)}-01`, -1).slice(0, 7);
  const x = useMemo(() => monthRecap(data, m, { flows }), [flows, m]);
  const sp = useMemo(() => splitOf(data, `${m}-01`, lastDayOfMonth(m), { flows }), [flows, m]);
  // The day you spent most, and your best run of no-spend days.
  const extra = useMemo(() => {
    const by = {};
    flows.forEach((f) => { if (f.count === 'expense' && f.date >= x.from && f.date <= x.to) by[f.date] = (by[f.date] || 0) - f.home; });
    const top = Object.entries(by).sort((a, b) => b[1] - a[1])[0];
    const wd = wantDays(data, x.from, x.to, flows);
    let best = 0;
    let run = 0;
    for (let d = x.from; d <= x.to; d = addDays(d, 1)) { run = wd.has(d) ? 0 : run + 1; if (run > best) best = run; }
    return { topDay: top ? { date: top[0], v: round2(top[1]) } : null, best };
  }, [flows, x.from, x.to]);
  const name = monthLabel(m, true).split(' ')[0];
  const topCat = x.top[0] && x.top[0].cat ? x.top[0] : null;
  const slides = [
    { world: 'sea', kicker: 'Your month in Bag', title: monthLabel(m, true), body: `${x.days} days. Tap to go on.`, crew: 'Toru, Kai and the crew tell it after the numbers.' },
    { world: 'city', kicker: 'In the city', title: 'You spent', big: money(x.expense), body: extra.topDay ? `Your tallest day was ${parseYmd(extra.topDay.date).getDate()} ${name}: ${money(extra.topDay.v)}.` : 'No spending this month.', crew: 'Zara pushed the trolley through the city all month.' },
    { world: 'sunset', kicker: x.kept >= 0 ? 'The balloon rose' : 'The balloon dipped', title: x.kept >= 0 ? 'You kept' : 'You overspent', big: money(Math.abs(x.kept)), tone: x.kept >= 0 ? 'in' : 'out', body: `${money(x.income)} came in and ${money(x.expense)} went out.`, crew: x.kept >= 0 ? 'Kai brought the pay boats in, and Toru kept the bills in his shell.' : 'Doom came by. Toru held on to the bills.' },
    { world: 'alps', kicker: 'Under the aurora', title: 'Into the jars', big: money(x.jars), tone: 'gold', body: sp.pay > 0 ? `Your aim was ${money(sp.target.savings)} (${sp.aim.savings}% of pay).` : 'Set your pay in Your split to see your aim.', crew: 'Kenzo buried it in the sand, in the treasure chest.' },
    { world: 'space', kicker: 'Stars this month', title: 'No-spend days', big: `${x.noSpend} ★`, tone: 'gold', body: `Days with nothing spent on wants, out of ${x.days}.`, crew: 'Raven added a level to the sandcastle for each one.' },
    { world: 'forest', kicker: 'By the campfire', title: topCat ? `${topCat.cat.emoji} ${topCat.cat.name} was ${topCat.pct}%` : 'Your best streak', big: `${extra.best} ${extra.best === 1 ? 'day' : 'days'}`, body: 'Your longest run with no wants.', share: true, crew: 'Raven and the cat kept the streak going.' },
  ];
  const [i, setI] = useState(0);
  const prog = useRef(new Animated.Value(0)).current;
  const paused = useRef(false);
  useEffect(() => { app.update({ storySeen: m }); }, []);
  useEffect(() => {
    prog.setValue(0);
    const a = Animated.timing(prog, { toValue: 1, duration: SHOW_MS, easing: Easing.linear, useNativeDriver: false });
    a.start(({ finished }) => { if (finished && !paused.current && i < slides.length - 1) setI(i + 1); });
    return () => a.stop();
  }, [i]);
  const s = slides[i];
  const next = () => (i < slides.length - 1 ? setI(i + 1) : nav.pop());
  const back = () => setI(Math.max(0, i - 1));
  const color = s.tone === 'in' ? '#7FE3BE' : s.tone === 'out' ? '#F8A9B0' : s.tone === 'gold' ? '#F5CD85' : '#FFFFFF';
  const share = () => Share.share({ message: `My ${monthLabel(m, true)} in Bag: spent ${money(x.expense, { show: true })}, ${x.kept >= 0 ? 'kept' : 'overspent'} ${money(Math.abs(x.kept), { show: true })}, ${money(x.jars, { show: true })} into the jars, ${x.noSpend} no-spend days.` }).catch(() => {});
  return (
    <View style={{ flex: 1, backgroundColor: '#040A1A' }}>
      <World name={s.world} dark on />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(3,6,14,0.35)' }]} />
      <Pressable style={StyleSheet.absoluteFill} onPress={(e) => (e.nativeEvent.locationX < 110 ? back() : next())} onLongPress={() => { paused.current = true; prog.stopAnimation(); }} onPressOut={() => { if (paused.current) { paused.current = false; setI((v) => v); } }} accessibilityRole="button" accessibilityLabel={`${s.title}. Tap to go on`} />
      <View pointerEvents="box-none" style={{ position: 'absolute', left: 12, right: 12, top: insets.top + 10, flexDirection: 'row', gap: 4 }}>
        {slides.map((_, k) => (
          <View key={k} style={{ flex: 1, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.25)', overflow: 'hidden' }}>
            {k < i ? <View style={{ flex: 1, backgroundColor: '#FFFFFF' }} /> : k === i ? <Animated.View style={{ height: 3, backgroundColor: '#FFFFFF', width: prog.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} /> : null}
          </View>
        ))}
      </View>
      <Pressable onPress={() => nav.pop()} accessibilityRole="button" accessibilityLabel="Close" hitSlop={10} style={{ position: 'absolute', right: 12, top: insets.top + 22, width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="x" size={22} color="#FFFFFF" />
      </Pressable>
      <View pointerEvents="box-none" style={{ position: 'absolute', left: 24, right: 24, top: insets.top + 110, alignItems: 'center' }}>
        <T size={11} weight="semi" color="#DCE4EF" style={{ letterSpacing: 1.8 }}>{s.kicker.toUpperCase()}</T>
        <T serif size={26} color="#FFFFFF" center style={{ marginTop: 6 }}>{s.title}</T>
        {s.big ? <T serif size={50} color={color} center style={{ marginTop: 10, lineHeight: 60 }}>{s.big}</T> : null}
        <T size={15} color="#E6ECF5" center style={{ marginTop: 12, maxWidth: 300 }}>{s.body}</T>
        {s.crew ? <T size={12.5} color="#B9C6DA" center style={{ marginTop: 10, maxWidth: 300, fontStyle: 'italic' }}>{s.crew}</T> : null}
        {s.share ? <Button label="Share" icon="share" kind="secondary" onPress={share} style={{ marginTop: 22, minWidth: 160 }} /> : null}
      </View>
    </View>
  );
}
