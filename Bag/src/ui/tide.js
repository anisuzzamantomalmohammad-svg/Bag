// 2.7: Home's balance as a tide. Three layers of water, darker the deeper
// they go: on top everything you have (with what you carried in), in the
// middle what came in this week or month, at the bottom the jars. The
// surface rises in a slow swell on payday and sinks on rent. Water before
// today is almost still; water after today rolls, because it's a guess.
// Bills and paydays float on the surface on their dates. Drag along it to
// see any day; a tap shows or hides the figures (same as the old line).
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, View } from 'react-native';
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { feel } from '../lib/feel';
import { useTheme, F } from './kit';
import { daysUntil } from '../lib/ledger';
import { mixHex } from './worlds';
import { Twinkle } from './motion';

const sm = (e) => (e <= 0 ? 0 : e >= 1 ? 1 : e * e * (3 - 2 * e));

// Catmull-Rom through the points, as a smooth SVG path.
export function smoothPath(p) {
  if (!p.length) return '';
  let d = `M${p[0][0].toFixed(1)} ${p[0][1].toFixed(1)}`;
  for (let i = 0; i < p.length - 1; i += 1) {
    const a = p[i - 1] || p[i];
    const b = p[i];
    const c = p[i + 1];
    const e = p[i + 2] || c;
    d += ` C${(b[0] + (c[0] - a[0]) / 6).toFixed(1)} ${(b[1] + (c[1] - a[1]) / 6).toFixed(1)} ${(c[0] - (e[0] - b[0]) / 6).toFixed(1)} ${(c[1] - (e[1] - b[1]) / 6).toFixed(1)} ${c[0].toFixed(1)} ${c[1].toFixed(1)}`;
  }
  return d;
}

// A value along x from key points [[x, v]], easing from one to the next.
function easeAlong(keys, x) {
  if (!keys.length) return 0;
  if (x <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i += 1) {
    if (x <= keys[i][0]) {
      const [x0, v0] = keys[i - 1];
      const [x1, v1] = keys[i];
      return x1 === x0 ? v1 : v0 + (v1 - v0) * sm((x - x0) / (x1 - x0));
    }
  }
  return keys[keys.length - 1][1];
}

const WAVE = [
  { a: [2.4, 0.9], k: [0.035, 0.09], w: [1, -1.5] },
  { a: [1.8, 0.7], k: [0.03, 0.08], w: [0.75, -1] },
  { a: [1.4, 0.5], k: [0.024, 0.065], w: [0.5, -0.7] },
];

export default function Tide({ line, ticks = [], onScrub, money, motion = true, alive = true, shown = 1, period = false, details = false, onTap, height, gold = null, periodWord = 'week', overlay = null, overlayKey = '' }) {
  const H = height || 180;
  const th = useTheme();
  const [w, setW] = useState(0);
  const [hover, setHover] = useState(null);
  const from = line.pts.length ? line.pts[0].date : line.fut[0].date;
  const last = line.fut[line.fut.length - 1].date;
  const dark = th.mode === 'dark';
  const blue = th.lineA || '#7FB2F0';
  const col = {
    top: dark ? mixHex(blue, '#2456C8', 0.35) : blue,
    mid: mixHex(blue, dark ? '#1A3378' : '#3B5BA8', 0.6),
    deep: dark ? mixHex(th.bg, blue, 0.28) : mixHex('#FFFFFF', blue, 0.4),
    gold: th.gold || '#F2C977',
  };

  const g = useMemo(() => {
    if (!w) return null;
    const padL = 14;
    const padR = 14;
    const top = 26;
    const bot = 24;
    const span = Math.max(1, daysUntil(from, last) + 1);
    const dayW = (w - padL - padR) / span;
    const hd = Math.min(dayW * 0.48, 16);
    const xOf = (date) => padL + (daysUntil(from, date) + 0.5) * dayW;
    // The surface: each day's change eases in across that day.
    const keys = [];
    let prev = line.start;
    // Over a long stretch, each week's change eases in across the week, so
    // the past reads as a slow tide instead of a saw.
    const long = line.pts.length > 45;
    const pastPts = long ? line.pts.filter((p, i) => i % 7 === 6 || i === line.pts.length - 1) : line.pts;
    const hdP = long ? Math.min(dayW * 3.4, 40) : hd;
    pastPts.forEach((p) => {
      const x = xOf(p.date);
      if (Math.abs(p.v - prev) > 0.004) { keys.push([x - hdP, prev]); keys.push([x + (long ? 0 : hdP), p.v]); } else if (!keys.length) keys.push([x - hdP, p.v]);
      prev = p.v;
    });
    const nowX = line.fut.length ? xOf(line.fut[0].date) : keys.length ? keys[keys.length - 1][0] : padL;
    if (!keys.length) keys.push([padL, prev]);
    const pins = [];
    for (let i = 1; i < line.fut.length; i += 1) {
      const p = line.fut[i];
      const q = line.fut[i - 1];
      if (p.date === q.date && p.pin) {
        const x = Math.max(nowX + hd * 0.6, xOf(p.date));
        keys.push([x - hd, q.v]);
        keys.push([x + hd, p.v]);
        if (!pins.some((o) => Math.abs(o.x - x) < 24)) pins.push({ x, pin: p.pin, payday: !!p.payday, color: p.color, p });
      }
    }
    keys.push([w - padR + 2, line.end]);
    keys.sort((a, b) => a[0] - b[0]);
    // The jars: what's in them day by day, held level after today.
    const jk = [];
    if (gold && gold.length) {
      let pv = gold[0].v;
      gold.forEach((p) => {
        const x = xOf(p.date);
        if (Math.abs(p.v - pv) > 0.004) { jk.push([x - hd, pv]); jk.push([x + hd, p.v]); } else if (!jk.length) jk.push([x - hd, p.v]);
        pv = p.v;
      });
      jk.push([w - padR + 2, pv]);
    }
    const X = [];
    for (let x = 0; x <= w; x += 5) X.push(x);
    if (X[X.length - 1] !== w) X.push(w);
    const topV = X.map((x) => easeAlong(keys, x));
    const jarV = X.map((x) => (jk.length ? Math.max(0, easeAlong(jk, x)) : 0));
    const midV = X.map((x, i) => (period ? Math.min(topV[i], jarV[i] + Math.max(0, topV[i] - line.start)) : jarV[i]));
    const all = [...topV, 0];
    let lo = Math.min(...all);
    const hi = Math.max(...all, 1);
    const sp = hi - lo || 1;
    lo = lo < 0 ? lo - sp * 0.08 : 0;
    const top2 = hi + sp * 0.16;
    const y = (v) => top + ((top2 - v) / (top2 - lo)) * (H - top - bot);
    const base = [topV, midV, jarV].map((arr, li) => arr.map((v, i) => (li === 0 ? y(v) : Math.max(y(Math.min(v, topV[i])), y(topV[i])))));
    // Where you can stop your finger: each past day, and each bill or payday.
    const targets = [...line.pts.map((p) => ({ ...p, x: xOf(p.date) })), ...pins.map((q) => ({ ...q.p, x: q.x }))];
    return { padL, padR, top, bot, y, xOf, X, base, nowX, pins, targets, lo, hi, topV, jarV, midV, hasJars: jk.length > 0 && jarV.some((v) => v > 0) };
  }, [w, line, period, H, gold]);

  // The water comes up when Home comes into view. The phone slides it; the
  // picture itself is only drawn again when a figure changes.
  const up = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!shown || !motion) { up.setValue(1); return undefined; }
    up.setValue(0);
    const a = Animated.timing(up, { toValue: 1, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [shown, motion]);
  const moving = alive && motion;

  const pick = (x) => {
    if (!g) return null;
    let best = null;
    let bd = 1e9;
    g.targets.forEach((p) => { const d = Math.abs(p.x - x); if (d < bd) { bd = d; best = p; } });
    return best;
  };
  const lastPick = useRef(null);
  const scrubbing = useRef(false);
  // Where the graph starts on the screen: a finger that lands on a fish still
  // has to read the right day.
  const box = useRef(null);
  const left = useRef(0);
  const stop = () => { lastPick.current = null; scrubbing.current = false; setHover(null); if (onScrub) onScrub(null); };
  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => !scrubbing.current,
    onPanResponderGrant: () => { scrubbing.current = false; if (box.current && box.current.measureInWindow) box.current.measureInWindow((x) => { left.current = Number(x) || 0; }); },
    onPanResponderMove: (e, gs) => {
      if (!scrubbing.current && Math.abs(gs.dx) < 5) return;
      scrubbing.current = true;
      const p = pick(gs.moveX - left.current);
      if (p && p !== lastPick.current) { lastPick.current = p; setHover(p); if (onScrub) onScrub(p); feel.pick(); }
    },
    onPanResponderRelease: () => { const was = scrubbing.current; stop(); if (!was && onTap) onTap(); },
    onPanResponderTerminate: stop,
  }), [g, onTap]);

  // The surface, with a small fixed ripple after today (it's a guess there).
  const layers = useMemo(() => {
    if (!g) return null;
    const floor = H - g.bot + 2;
    const amp = (x) => 0.12 + 0.88 * sm((x - g.nowX + 8) / 40);
    let above = null;
    return g.base.map((row, li) => {
      const wv = WAVE[li];
      const pts = row.map((yy, i) => {
        const x = g.X[i];
        let v = yy + (motion ? amp(x) * (wv.a[0] * Math.sin(wv.k[0] * x) + wv.a[1] * Math.sin(wv.k[1] * x + 1.3)) : 0);
        if (above) v = Math.max(v, above[i][1]);
        return [x, Math.min(floor, v)];
      });
      above = pts;
      return pts;
    });
  }, [g, H, motion]);
  const surfaceAt = (x) => layers[0][Math.max(0, Math.min(layers[0].length - 1, Math.round(x / 5)))][1];

  const negative = g && g.lo < 0;
  const endV = line.end;
  const guess = line.fut.some((p) => p.guess);
  // Right-hand figures, kept apart from each other.
  const labels = [];
  if (g && line.fut.length > 1) labels.push({ key: 'end', y: g.base[0][g.base[0].length - 1] - 8, text: `${guess ? '≈ ' : ''}${money(endV)}`, color: endV < 0 ? th.out : th.ink });
  if (g && period) { const v2 = endV - line.start; labels.push({ key: 'mid', y: g.base[1][g.base[1].length - 1] + 14, text: `this ${periodWord} ${v2 >= 0 ? '+' : '−'}${money(Math.abs(v2))}`, color: dark ? '#C6D6FA' : th.muted }); }
  if (g && g.hasJars) labels.push({ key: 'jar', y: Math.min(H - g.bot - 4, g.base[2][g.base[2].length - 1] + 14), text: `jars ${money(g.jarV[g.jarV.length - 1])}`, color: col.gold });
  labels.sort((a, b) => a.y - b.y);
  for (let i = 1; i < labels.length; i += 1) if (labels[i].y - labels[i - 1].y < 14) labels[i].y = labels[i - 1].y + 14;
  labels.forEach((l) => { l.y = Math.max(12, Math.min(H - 8, l.y)); });

  const stroke = dark ? '#050B1A' : '#FFFFFF';
  // A soft halo under each figure (drawn first, then the figure on top;
  // Android's SVG has no paint-order).
  const txt = (key, x, yy, text, color, anchor = 'end', weight = F.semi) => (
    <G key={key}>
      <SvgText x={x} y={yy} fontSize={11.5} fontFamily={weight} fill={stroke} textAnchor={anchor} stroke={stroke} strokeWidth={3.5} strokeOpacity={0.8} strokeLinejoin="round">{text}</SvgText>
      <SvgText x={x} y={yy} fontSize={11.5} fontFamily={weight} fill={color} textAnchor={anchor}>{text}</SvgText>
    </G>
  );

  const life = useMemo(() => (overlay && layers ? overlay({ g, layers, w, H, on: moving }) : null), [layers, w, H, overlayKey, moving, !!overlay]);
  const picture = useMemo(() => (!g || !layers ? null : (
        <Svg width={w} height={H}>
          <Defs>
            <LinearGradient id="tdA" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={col.top} stopOpacity={dark ? 0.78 : 0.5} /><Stop offset="0.55" stopColor={col.top} stopOpacity={dark ? 0.5 : 0.22} /><Stop offset="1" stopColor={dark ? '#0A1A44' : col.top} stopOpacity={dark ? 0.55 : 0.06} /></LinearGradient>
            <LinearGradient id="tdB" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={col.mid} stopOpacity={dark ? 0.9 : 0.55} /><Stop offset="1" stopColor={col.mid} stopOpacity={dark ? 0.5 : 0.14} /></LinearGradient>
            <LinearGradient id="tdC" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={col.deep} stopOpacity={0.92} /><Stop offset="1" stopColor={dark ? th.bg : '#FFFFFF'} stopOpacity={0.95} /></LinearGradient>
            <LinearGradient id="tdN" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={th.out} stopOpacity={0.22} /><Stop offset="1" stopColor={th.out} stopOpacity={0} /></LinearGradient>
          </Defs>
          {[['tdA', 0], ['tdB', 1], ['tdC', 2]].map(([id, li]) => (li === 2 && !g.hasJars) || (li === 1 && !period && !g.hasJars) ? null : (
            <Path key={id} d={`${smoothPath(layers[li])} L${w} ${H} L0 ${H} Z`} fill={`url(#${id})`} />
          ))}
          {negative ? (
            <G>
              <Rect x={0} y={g.y(0)} width={w} height={Math.max(0, H - g.bot - g.y(0))} fill="url(#tdN)" />
              <Line x1={0} x2={w} y1={g.y(0)} y2={g.y(0)} stroke={th.out} strokeOpacity={0.5} strokeDasharray="3 4" />
              {txt('zero', 4, g.y(0) - 4, '0', th.out, 'start')}
            </G>
          ) : null}
          {life ? life.still : null}
          <Path d={smoothPath(layers[0])} fill="none" stroke={dark ? '#9CC2FF' : col.top} strokeWidth={6} strokeOpacity={0.18} />
          <Path d={smoothPath(layers[0])} fill="none" stroke={dark ? '#D8E7FF' : col.top} strokeWidth={1.6} />
          {period ? <Path d={smoothPath(layers[1])} fill="none" stroke={col.top} strokeOpacity={0.4} strokeWidth={1} /> : null}
          {g.hasJars ? <Path d={smoothPath(layers[2])} fill="none" stroke={col.gold} strokeOpacity={0.4} strokeWidth={1} /> : null}
          <Line x1={g.nowX} x2={g.nowX} y1={g.top - 8} y2={H - g.bot} stroke={th.ink} strokeOpacity={0.14} strokeDasharray="2 4" />
          {g.pins.map((q, i) => {
            const yy = surfaceAt(q.x);
            return (
              <G key={`pin${i}`}>
                <Circle cx={q.x} cy={yy - 15} r={11.5} fill={dark ? 'rgba(8,14,32,0.94)' : '#FFFFFF'} stroke={q.payday ? th.in : q.color || th.warn} strokeWidth={1.2} />
                <SvgText x={q.x} y={yy - 11} fontSize={11.5} textAnchor="middle">{q.pin}</SvgText>
              </G>
            );
          })}
          <Circle cx={g.nowX} cy={surfaceAt(g.nowX)} r={12} fill={th.ink} opacity={0.12} />
          <Circle cx={g.nowX} cy={surfaceAt(g.nowX)} r={5} fill={th.dot} stroke={th.dotRing} strokeWidth={2.5} />
          {line.pts.length ? txt('start', g.padL, Math.max(12, g.base[0][0] - 8), money(line.start), th.faint, 'start', F.regular) : null}
          {labels.map((l) => txt(l.key, w - 6, l.y, l.text, l.color))}
          {ticks.map(([date, label]) => {
            const x = g.xOf(date);
            return txt(`tk${date}${label}`, Math.max(14, Math.min(w - 14, x)), H - 6, label, label === 'Today' ? th.ink : th.faint, x < 30 ? 'start' : x > w - 30 ? 'end' : 'middle', label === 'Today' ? F.semi : F.regular);
          })}
        </Svg>
  )), [layers, life, th, period, periodWord, money(1234.5), JSON.stringify(ticks)]);
  // Glints on the water after today.
  const glints = useMemo(() => (!g || !layers ? null : [0.3, 0.7].map((f, k) => {
    const x = g.nowX + (w - g.nowX) * f;
    return <Twinkle key={k} on={moving} x={x - 14} y={surfaceAt(x) + 3} width={28} height={8} dur={4200 + k * 1300} phase={k * 0.4} from={0} to={0.7}><Path d="M2 3 q6 -2 12 0 M14 6 q5 -1.6 10 0" stroke="#FFFFFF" strokeWidth={1} fill="none" strokeLinecap="round" /></Twinkle>;
  })), [layers, moving, w]);

  return (
    <View ref={box} onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height: H, overflow: 'hidden' }} {...pan.panHandlers} accessibilityRole="adjustable" accessibilityLabel={`Your balance as a tide. Now ${money(line.now)}${line.fut.length > 1 ? `, about ${money(endV)} by the end` : ''}. Drag along it to see any day.`}>
      {picture ? (
        <Animated.View pointerEvents="box-none" style={{ position: 'absolute', left: 0, top: 0, width: w, height: H, opacity: up.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 1, 1] }), transform: [{ translateY: up.interpolate({ inputRange: [0, 1], outputRange: [34, 0] }) }] }}>
          {picture}
          {glints}
          {life ? life.movers : null}
        </Animated.View>
      ) : null}
      {hover && layers ? (
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0 }}><Svg width={w} height={H}>
          {hover ? (
            <G>
              <Line x1={hover.x} x2={hover.x} y1={g.top - 10} y2={H - g.bot} stroke={th.ink} strokeOpacity={0.35} strokeDasharray="2 3" />
              <Circle cx={hover.x} cy={surfaceAt(hover.x)} r={6} fill={th.bg} stroke={th.ink} strokeWidth={2.5} />
            </G>
          ) : null}
        </Svg></View>
      ) : null}
    </View>
  );
}
