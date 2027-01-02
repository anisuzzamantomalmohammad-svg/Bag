// 2.8: Home's harbour city. One picture built back to front: sky (follows
// your real sunrise and sunset), hills, the city, the waterfront road, the
// far harbour and the lighthouse. Your balance is the water in front (drawn
// by the tide), sea life swims in the layer it belongs to, and the crew walk
// the promenade only when your records give them a reason.
// Nothing here changes a number: every figure it shows is passed in.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import { useTiltShift } from './live';
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { addDays, parseYmd } from '../lib/dates';
import { Sway } from './motion';

/* ------------------------------ clock ------------------------------ */

// Seconds since mount, ticking at `fps` while `on`. 0 fps = a still picture.
export function useClock(fps, on) {
  const [t, setT] = useState(0);
  const t0 = useRef(Date.now());
  useEffect(() => {
    if (!on || !fps) return undefined;
    let raf = null;
    let last = 0;
    const gap = 1000 / fps;
    const step = () => {
      const now = Date.now();
      if (now - last >= gap) { last = now; setT((now - t0.current) / 1000); }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => raf && cancelAnimationFrame(raf);
  }, [on, fps]);
  return t;
}

// 2.8.2: something that moves across the screen on the phone's own animation
// thread. Nothing in JavaScript runs per frame, so it costs almost nothing.
export function Drift({ on, y = 0, width, height, from, to, dur, phase = 0, bob = 0, children, pointerEvents = 'box-none' }) {
  const v = useRef(new Animated.Value(phase)).current;
  const b = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!on) { v.setValue(phase); return undefined; }
    const one = () => Animated.sequence([Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: true }), Animated.timing(v, { toValue: 1, duration: dur, easing: Easing.linear, useNativeDriver: true })]);
    const run = Animated.sequence([Animated.timing(v, { toValue: 1, duration: Math.max(1, dur * (1 - phase)), easing: Easing.linear, useNativeDriver: true }), Animated.loop(one())]);
    run.start();
    let bb = null;
    if (bob) { bb = Animated.loop(Animated.sequence([Animated.timing(b, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }), Animated.timing(b, { toValue: 0, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true })])); bb.start(); }
    return () => { run.stop(); if (bb) bb.stop(); };
  }, [on, dur]);
  const tx = v.interpolate({ inputRange: [0, 1], outputRange: [from, to] });
  const ty = b.interpolate({ inputRange: [0, 1], outputRange: [0, bob] });
  return (
    <Animated.View pointerEvents={pointerEvents} style={{ position: 'absolute', left: 0, top: y, width, height, transform: [{ translateX: tx }, { translateY: ty }] }}>
      <Svg width={width} height={height}>{children}</Svg>
    </Animated.View>
  );
}

// A sheet of rain or snow twice the height, sliding down and starting again.
export function RainSheet({ on, w, h, dur, children }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!on) { v.setValue(0.5); return undefined; }
    const a = Animated.loop(Animated.sequence([Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: true }), Animated.timing(v, { toValue: 1, duration: dur, easing: Easing.linear, useNativeDriver: true })]));
    a.start();
    return () => a.stop();
  }, [on, dur]);
  return (
    <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, top: -h, width: w, height: h * 2, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, h] }) }] }}>
      <Svg width={w} height={h * 2}>{children}</Svg>
    </Animated.View>
  );
}

/* ------------------------------ place, sun, season ------------------------------ */

const TZ = {
  'Pacific/Auckland': [-41.3, 174.8], 'Asia/Dhaka': [23.8, 90.4], 'Europe/London': [51.5, -0.1], 'America/Toronto': [43.7, -79.4],
  'America/New_York': [40.7, -74], 'America/Chicago': [41.9, -87.6], 'America/Denver': [39.7, -105], 'America/Los_Angeles': [34, -118.2],
  'America/Vancouver': [49.3, -123.1], 'Australia/Sydney': [-33.9, 151.2], 'Australia/Melbourne': [-37.8, 145], 'Australia/Brisbane': [-27.5, 153],
  'Australia/Perth': [-31.9, 115.9], 'Asia/Kolkata': [19, 72.8], 'Asia/Calcutta': [19, 72.8], 'Asia/Karachi': [24.9, 67], 'Asia/Dubai': [25.2, 55.3],
  'Asia/Singapore': [1.35, 103.8], 'Asia/Kuala_Lumpur': [3.1, 101.7], 'Asia/Tokyo': [35.7, 139.7], 'Asia/Shanghai': [31.2, 121.5], 'Asia/Manila': [14.6, 121],
  'Asia/Jakarta': [-6.2, 106.8], 'Asia/Kathmandu': [27.7, 85.3], 'Asia/Riyadh': [24.7, 46.7], 'Europe/Paris': [48.9, 2.35], 'Europe/Berlin': [52.5, 13.4],
  'Europe/Madrid': [40.4, -3.7], 'Europe/Rome': [41.9, 12.5], 'Africa/Johannesburg': [-26.2, 28], 'Africa/Lagos': [6.5, 3.4], 'Pacific/Fiji': [-18.1, 178.4],
};

// Where the phone is set to, as latitude and longitude (from its time zone,
// so no location permission is needed). Unknown zones get a mild default.
export function placeOf() {
  let tz = '';
  try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { tz = ''; }
  const off = -new Date().getTimezoneOffset() / 60;
  const hit = TZ[tz];
  const ll = hit || [off >= 9 && off <= 13 && /Pacific|Australia/.test(tz) ? -35 : 35, off * 15];
  return { tz, lat: ll[0], lon: ll[1], off, known: !!hit };
}

// Sunrise and sunset in local hours for a day, from latitude and longitude.
export function sunTimes(place, ymd) {
  const d = parseYmd(ymd);
  const start = new Date(d.getFullYear(), 0, 0);
  const N = Math.round((d - start) / 86400000);
  const decl = (23.44 * Math.PI / 180) * Math.sin((2 * Math.PI * (284 + N)) / 365);
  const lat = (place.lat * Math.PI) / 180;
  const c = Math.max(-1, Math.min(1, -Math.tan(lat) * Math.tan(decl)));
  const half = (Math.acos(c) * 180) / Math.PI / 15;
  const noon = 12 - place.lon / 15 + place.off;
  return { sr: noon - half, ss: noon + half };
}

// winter, summer, spring or autumn where you are.
export function seasonOf(place, ymd) {
  const m = parseYmd(ymd).getMonth();
  const north = ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'][m];
  if (place.lat >= 0) return north;
  return { winter: 'summer', summer: 'winter', spring: 'autumn', autumn: 'spring' }[north];
}

// Snow only where winters are cold enough.
export const snowy = (place, ymd) => Math.abs(place.lat) >= 40 && seasonOf(place, ymd) === 'winter';

const HOL = {
  lunar: ['2026-02-17', '2027-02-06', '2028-01-26', '2029-02-13'],
  eid: ['2026-03-20', '2026-05-27', '2027-03-10', '2027-05-17', '2028-02-27', '2028-05-05', '2029-02-14', '2029-04-24'],
  diwali: ['2026-11-08', '2027-10-29', '2028-10-17', '2029-11-05'],
  matariki: ['2026-07-10', '2027-06-25', '2028-07-14', '2029-07-06'],
};
// A holiday that's on (a day either side counts), or null.
export function holidayOf(ymd) {
  const md = ymd.slice(5);
  if (md >= '12-23' && md <= '12-26') return 'xmas';
  if (md === '12-31' || md === '01-01') return 'newyear';
  if (md >= '04-13' && md <= '04-15') return 'boishakh';
  for (const k of Object.keys(HOL)) {
    if (HOL[k].some((d) => d === ymd || addDays(d, -1) === ymd || addDays(d, 1) === ymd)) return k;
  }
  return null;
}

/* ------------------------------ colours ------------------------------ */

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export function mix(a, b, u) {
  const A = hex(a);
  const B = hex(b);
  return `#${A.map((c, i) => Math.round(c + (B[i] - c) * Math.max(0, Math.min(1, u))).toString(16).padStart(2, '0')).join('')}`;
}
// [hour on a 6:30 sunrise / 18:30 sunset day, top, middle, horizon, light]
const SK = [[0, '#050A1E', '#101C44', '#22305C', 0], [5, '#0A1030', '#2A2A5A', '#5A4470', 0.1], [6.5, '#3A3A7A', '#D9849A', '#F6C08A', 0.55], [9, '#3C7BD0', '#7FB4EA', '#CFE6F7', 1], [16, '#3A77CC', '#86B8EA', '#D6E9F6', 1], [18.5, '#3B2E6E', '#D9707A', '#F7B26A', 0.55], [20, '#141A44', '#3A2E66', '#7A4A6A', 0.15], [24, '#050A1E', '#101C44', '#22305C', 0]];
// Real clock hour → the same moment on the standard day above.
export function skyHour(h, sun) {
  if (h >= sun.sr && h <= sun.ss) return 6.5 + ((h - sun.sr) / Math.max(1, sun.ss - sun.sr)) * 12;
  const len = 24 - (sun.ss - sun.sr);
  return (18.5 + (((h - sun.ss + 24) % 24) / Math.max(1, len)) * 12) % 24;
}
export function skyAt(sh) {
  for (let i = 0; i < SK.length - 1; i += 1) {
    if (sh >= SK[i][0] && sh <= SK[i + 1][0]) {
      const u = (sh - SK[i][0]) / (SK[i + 1][0] - SK[i][0]);
      return { a: mix(SK[i][1], SK[i + 1][1], u), b: mix(SK[i][2], SK[i + 1][2], u), c: mix(SK[i][3], SK[i + 1][3], u), L: SK[i][4] + (SK[i + 1][4] - SK[i][4]) * u };
    }
  }
  return { a: SK[0][1], b: SK[0][2], c: SK[0][3], L: 0 };
}

/* ------------------------------ the back of the picture ------------------------------ */

const BLD = [[0.02, 40, 0.06], [0.09, 62, 0.05], [0.15, 48, 0.067], [0.22, 86, 0.056], [0.28, 58, 0.072], [0.36, 104, 0.06], [0.43, 70, 0.056], [0.49, 52, 0.067], [0.56, 90, 0.05], [0.62, 64, 0.06], [0.68, 46, 0.072], [0.76, 74, 0.056], [0.82, 56, 0.06], [0.89, 40, 0.072]];

// Everything that doesn't move: drawn once per change, not every frame.
function StaticBack({ w, h, base, S, night, rainy, storm, snow, quiet, ghosts, holiday, goalLit, lightUI }) {
  const sa = storm ? mix(S.a, '#120A1E', 0.6) : rainy ? mix(S.a, '#2A3048', 0.45) : S.a;
  const sb = storm ? mix(S.b, '#2A0F2A', 0.6) : rainy ? mix(S.b, '#4A5068', 0.45) : S.b;
  const sc = storm ? mix(S.c, '#3A1A30', 0.6) : rainy ? mix(S.c, '#6A7088', 0.4) : S.c;
  const L = S.L;
  const els = [];
  els.push(<Rect key="sky" width={w} height={h} fill="url(#hbSky)" />);
  if (night > 0.05 && !rainy) for (let k = 0; k < 34; k += 1) els.push(<Circle key={`s${k}`} cx={(k * 67) % w} cy={(k * 31) % Math.max(60, base - 140)} r={k % 5 ? 0.7 : 1.1} fill="#fff" opacity={night * (0.25 + 0.4 * ((k * 7) % 5) / 5)} />);
  // hills and their house lights
  els.push(<Path key="hills" d={`M-20 ${base - 38} Q${w * 0.11} ${base - 70} ${w * 0.25} ${base - 58} Q${w * 0.39} ${base - 84} ${w * 0.56} ${base - 64} Q${w * 0.7} ${base - 80} ${w * 0.83} ${base - 66} Q${w * 0.92} ${base - 72} ${w + 20} ${base - 62} V${base + 40} H-20Z`} fill={mix('#1B2A55', '#4E7A9A', L)} />);
  if (night > 0.2) for (let k = 0; k < 22; k += 1) els.push(<Circle key={`hl${k}`} cx={(k * 53) % w} cy={base - 52 + ((k * 17) % 28)} r={0.9} fill="#FFD58A" opacity={night * 0.6} />);
  // a soft dark fade behind the balance, so it reads at noon and in a storm
  els.push(<Rect key="scrim" width={w} height={Math.max(60, base - 30)} fill="url(#hbScrim)" />);
  // the city
  const thr = goalLit ? -2 : storm ? 0.6 : rainy ? 0.25 : 0.1;
  const on = Math.max(night, goalLit ? 1 : 0);
  BLD.forEach(([fx, bh, fw], i) => {
    const x = fx * w;
    const bw = fw * w;
    const y = base - bh;
    els.push(<Rect key={`b${i}`} x={x} y={y} width={bw} height={bh} fill={mix(i % 2 ? '#16224A' : '#1A2A57', i % 2 ? '#6F8BAE' : '#7C97B8', L)} />);
    els.push(<Rect key={`bs${i}`} x={x + bw - 4} y={y} width={4} height={bh} fill="#000" opacity={0.22} />);
    if (snow) els.push(<Rect key={`sn${i}`} x={x - 0.5} y={y - 2} width={bw + 1} height={3.2} rx={1.2} fill="#F8FAFC" opacity={0.92} />);
    for (let wy = y + 5; wy < base - 4; wy += 7) {
      for (let wx = x + 3; wx < x + bw - 5; wx += 5) {
        const lit = Math.sin(i * 13 + wx * 7 + wy * 3) > thr;
        if (on > 0.05 ? lit : true) els.push(<Rect key={`w${i}-${wx | 0}-${wy | 0}`} x={wx} y={wy} width={2.4} height={3} fill={on > 0.05 ? (goalLit ? '#FDE68A' : '#FFD58A') : '#B8D4EA'} opacity={on > 0.05 ? on * (storm ? 0.35 : 0.85) : 0.35} />);
      }
    }
    if (bh > 80) els.push(<Circle key={`ra${i}`} cx={x + bw / 2} cy={y - 3} r={1.6} fill="#EF4444" />);
  });
  // waterfront road, lamps
  els.push(<Rect key="road" x={0} y={base} width={w} height={16} fill={mix('#1A2135', '#5A6478', L)} />);
  for (let d = 0; d < Math.ceil(w / 22) + 1; d += 1) els.push(<Rect key={`rd${d}`} x={d * 22 - 10} y={base + 7.6} width={10} height={0.9} fill={mix('#5C6680', '#E2E8F0', L)} />);
  const lamps = Math.round(w / 56) + 1;
  for (let l = 0; l < lamps; l += 1) {
    const lx = 12 + l * 56;
    if (night > 0.2) els.push(<Circle key={`lg${l}`} cx={lx} cy={base - 2} r={9} fill="#FFD58A" opacity={0.12 * night} />);
    els.push(<Line key={`lp${l}`} x1={lx} y1={base - 2} x2={lx} y2={base + 16} stroke="#3A4466" strokeWidth={1.4} />);
    els.push(<Circle key={`lh${l}`} cx={lx} cy={base - 3} r={2} fill={night > 0.2 ? '#FFE6A8' : '#94A3B8'} />);
    if (holiday === 'eid' || holiday === 'diwali' || holiday === 'lunar') els.push(<Ellipse key={`ln${l}`} cx={lx + 10} cy={base - 1} rx={2.6} ry={3.4} fill={holiday === 'eid' ? '#F4C64E' : holiday === 'diwali' ? '#F97316' : '#DC2626'} />);
    if ((holiday === 'xmas' || holiday === 'boishakh') && l < lamps - 1) {
      for (let k = 1; k < 6; k += 1) els.push(<Circle key={`xl${l}-${k}`} cx={lx + (k / 6) * 56} cy={base - 3 + Math.sin((k / 6) * Math.PI) * 6} r={1.3} fill={holiday === 'boishakh' ? (k % 2 ? '#DC2626' : '#F8FAFC') : ['#EF4444', '#22C55E', '#FDE047', '#60A5FA'][(k + l) % 4]} />);
    }
  }
  // the far harbour (the graph water sits in front of it)
  els.push(<Rect key="quay" x={0} y={base + 16} width={w} height={6} fill={mix('#232C46', '#7A8496', L)} />);
  els.push(<Rect key="far" x={0} y={base + 22} width={w} height={h - base - 22} fill="url(#hbFar)" />);
  if (night > 0.2) BLD.forEach(([fx, , fw], i) => { for (let r = 0; r < 3; r += 1) els.push(<Rect key={`rf${i}-${r}`} x={fx * w + 3} y={base + 26 + r * 7} width={fw * w - 6} height={1.6} fill="#FFD58A" opacity={night * Math.max(0, (storm ? 0.08 : 0.2) - r * 0.05)} />); });
  // ghost boats: your last 8 weeks
  (ghosts || []).forEach((gb, i) => {
    const gx = w * 0.06 + i * ((w * 0.82) / 8);
    const gy = base + 33;
    const good = gb.kept >= 0;
    els.push(<G key={`gh${i}`} opacity={0.34}><Path d={`M${gx - 6} ${gy} L${gx + 6} ${gy} L${gx + 4} ${gy + 2.6} L${gx - 4} ${gy + 2.6}Z`} fill={good ? '#CFE6F7' : '#475569'} /><Path d={`M${gx} ${gy - 9} L${gx + 5} ${gy - 1} L${gx} ${gy - 1}Z`} fill={good ? '#E0F2FE' : '#334155'} /></G>);
  });
  // the lighthouse on its rock
  const lx = w - 30;
  els.push(<Path key="rock" d={`M${lx - 22} ${base + 32} Q${lx - 4} ${base + 20} ${lx + 18} ${base + 30} L${lx + 26} ${base + 44} L${lx - 26} ${base + 44}Z`} fill={mix('#131B33', '#4A5A6A', L)} />);
  els.push(<Path key="lh" d={`M${lx - 9} ${base + 32} L${lx - 6} ${base - 32} L${lx + 6} ${base - 32} L${lx + 9} ${base + 32}Z`} fill="#D7DEEA" />);
  els.push(<Path key="lhs" d={`M${lx - 7} ${base - 12} h14 M${lx - 8} ${base + 10} h16`} stroke="#E11D48" strokeWidth={4} />);
  els.push(<Rect key="lhc" x={lx - 8} y={base - 40} width={16} height={8} fill="#2A3352" />);
  els.push(<Circle key="lhl" cx={lx} cy={base - 36} r={3.4} fill="#FFE6A8" />);
  return (
    <Svg width={w} height={h} style={{ position: 'absolute', left: 0, top: 0 }}>
      <Defs>
        <LinearGradient id="hbSky" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={sa} /><Stop offset="0.62" stopColor={sb} /><Stop offset="1" stopColor={sc} /></LinearGradient>
        <LinearGradient id="hbScrim" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={lightUI ? '#FFFFFF' : '#040818'} stopOpacity={lightUI ? 0.78 : 0.55} /><Stop offset="0.75" stopColor={lightUI ? '#FFFFFF' : '#040818'} stopOpacity={lightUI ? 0.55 : 0.3} /><Stop offset="1" stopColor={lightUI ? '#FFFFFF' : '#040818'} stopOpacity={0} /></LinearGradient>
        <LinearGradient id="hbFar" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={mix('#0B1838', '#3A7CB8', L)} /><Stop offset="1" stopColor={mix('#0E2350', '#4B95C8', L)} /></LinearGradient>
      </Defs>
      {els}
    </Svg>
  );
}

// The sky, city, road and far harbour. `base` is where the road runs
// (just above the water). `ctx` carries what the picture shows; every
// object you can tap calls onTap(title, words).
// Each layer keeps its own clock, so Home itself never re-renders for the animation.
// Draw again only when something it shows has changed. Home makes these
// objects afresh each time it renders, so compare what's in them.
function sameLook(a, b) {
  const ks = Object.keys(b);
  return ks.length === Object.keys(a).length && ks.every((k) => a[k] === b[k] || (typeof a[k] === 'function' && typeof b[k] === 'function') || (b[k] && typeof b[k] === 'object' && JSON.stringify(a[k]) === JSON.stringify(b[k])));
}

export const HarbourBack = React.memo(function HarbourBack({ w, h, base, fps, on, ctx, onTap }) {
  // Only fireworks and Doom's lightning still need a JS clock, and only slowly.
  const needClock = !!ctx.goalLit || ctx.mood === 'doom' || ['diwali', 'lunar', 'matariki', 'newyear'].includes(ctx.holiday);
  const t = useClock(needClock ? Math.min(fps, 4) : 0, on);
  const { hour, sun, mood, snow, holiday, quiet, ghosts, cracks, goalLit, monday, crowd, shop, monthPart } = ctx;
  const sh = skyHour(hour, sun);
  const S = skyAt(sh);
  const night = 1 - Math.min(1, S.L * 1.6);
  const rainy = mood !== 'clear';
  const storm = mood === 'doom';
  const hb = Math.round(sh * 4);
  const stat = useMemo(() => <StaticBack w={w} h={h} base={base} S={S} night={night} rainy={rainy} storm={storm} snow={snow} quiet={quiet} ghosts={ghosts} holiday={holiday} goalLit={goalLit} lightUI={ctx.lightUI} />,
    [w, h, base, hb, mood, snow, quiet, (ghosts || []).map((g) => (g.kept >= 0 ? 1 : 0)).join(''), holiday, goalLit, ctx.lightUI]);
  const els = [];
  const sp = mood === 'clear' ? 1 : 1;
  // sun or moon on an arc (the moon's lit part is how far through the month you are)
  const sunU = (sh - 6) / 12;
  const moonU = ((sh + 6) % 24) / 12;
  // A low arc just over the rooftops, so it never sits on the chips or the balance.
  const arcY = (u) => base - 96 - Math.sin(Math.PI * Math.max(0, Math.min(1, u))) * 18;
  const nearMid = (x) => Math.abs(x - w / 2) < w * 0.27;
  if (sunU > -0.05 && sunU < 1.05) {
    const x = 30 + sunU * (w - 60);
    const fade = nearMid(x) ? 0.25 : 1;
    els.push(<Circle key="sunH" cx={x} cy={arcY(sunU)} r={26} fill="#FFE7A0" opacity={(rainy ? 0.05 : 0.14) * fade} />);
    els.push(<Circle key="sun" cx={x} cy={arcY(sunU)} r={11} fill={sunU < 0.15 || sunU > 0.85 ? '#FFB36B' : '#FFF2B8'} opacity={(rainy ? 0.4 : 1) * fade} />);
  }
  if (moonU > 0 && moonU < 1 && night > 0.2) {
    const x = 30 + moonU * (w - 60);
    const y = arcY(moonU);
    const off = 24 * (1 - Math.min(1, Math.max(0, monthPart)));
    const mf = nearMid(x) ? 0.25 : 1;
    els.push(<Circle key="moon" cx={x} cy={y} r={10} fill="#F4F1E4" opacity={night * mf} />);
    if (off > 0.5) els.push(<Circle key="moonS" cx={x - off * 0.85} cy={y - 1} r={10.6} fill={mix(S.b, S.c, 0.2)} opacity={night * mf} />);
    els.push(<Circle key="moonT" cx={x} cy={y} r={18} fill="#000" fillOpacity={0.001} onPress={() => onTap('Moon · how far through the month', `${Math.round(monthPart * 100)}% of the month gone`)} />);
  }
  // holiday sky
  if (holiday === 'eid') els.push(<Path key="cres" d="M60 52 a12 12 0 1 0 10 18 a9 9 0 1 1 -10 -18Z" fill="#F4C64E" opacity={0.5 + 0.5 * night} />);
  if (holiday === 'matariki') [[0, 0], [6, -3], [11, 1], [4, 5], [9, 7], [15, -2], [2, -7], [13, 6], [7, 10]].forEach(([a, b], k) => els.push(<Circle key={`mt${k}`} cx={w * 0.66 + a * 1.5} cy={48 + b * 1.5} r={k ? 1.1 : 1.7} fill="#E0F2FE" opacity={Math.max(0.45, night)} />));
  if (night > 0.3 && ['diwali', 'lunar', 'matariki', 'newyear'].includes(holiday)) {
    for (let fw = 0; fw < 3; fw += 1) {
      const cyc = t * 0.35 + fw * 0.33;
      const ph = cyc % 1;
      const fx = w * 0.2 + fw * w * 0.3 + ((Math.floor(cyc) * 53) % 40);
      const fy = base - 130 - ph * 30;
      for (let r = 0; r < 10; r += 1) {
        const a = (r / 10) * Math.PI * 2;
        els.push(<Circle key={`fw${fw}-${r}`} cx={fx + Math.cos(a) * ph * 20} cy={fy + Math.sin(a) * ph * 20} r={1.2} fill={holiday === 'lunar' ? ['#DC2626', '#F4C64E'][r % 2] : ['#FDE68A', '#F472B6', '#60A5FA', '#F97316'][(r + fw) % 4]} opacity={night * (1 - ph)} />);
      }
    }
  }
  if (goalLit) {
    for (let fw = 0; fw < 4; fw += 1) {
      const ph = (t * 0.6 + fw * 0.25) % 1;
      for (let r = 0; r < 10; r += 1) {
        const a = (r / 10) * Math.PI * 2;
        els.push(<Circle key={`gf${fw}-${r}`} cx={w * 0.15 + fw * w * 0.22 + Math.cos(a) * ph * 24} cy={base - 120 - ph * 50 + Math.sin(a) * ph * 24} r={1.4} fill={['#FDE68A', '#F472B6', '#60A5FA', '#34D399'][fw]} opacity={1 - ph} />);
      }
    }
  }
  // the seal, a still beam and the Monday flash ring (no per-frame drawing)
  els.push(<G key="seal" onPress={() => onTap('Seal · lives on the rock', mood === 'clear' ? 'He\'s happy. So is your week' : 'Even he thinks this week is rough')}><Ellipse cx={w - 40} cy={base + 28} rx={5} ry={2.6} fill="#57534E" /><Circle cx={w - 35} cy={base + 26} r={2} fill="#57534E" /></G>);
  if (night > 0.2) els.push(<Path key="beam" d={`M${w - 30} ${base - 36} L${-10} ${base - 60} L${-10} ${base - 30}Z`} fill="#FFE6A8" opacity={night * 0.06} />);
  if (monday) els.push(<G key="flash" onPress={() => onTap('Lighthouse · Monday tide report', monday)}><Circle cx={w - 30} cy={base - 36} r={16} fill="#FFE6A8" opacity={0.35} /></G>);
  // Doom: only at 3 or more bad signs. He wrecks the picture, never the numbers.
  if (storm) {
    // Kept to the left, clear of the balance in the middle.
    const dx = w * 0.13 + Math.sin(t * 0.7) * 10;
    const dy = base - 40;
    els.push(
      <G key="doom" onPress={() => onTap(`Doom · ${ctx.signs} bad signs`, `${ctx.signWords.charAt(0).toUpperCase()}${ctx.signWords.slice(1)}. ${cracks % 5 === 0 ? 'Push him back 5 times and he stays away a month' : `Pushed back ${cracks % 5} of 5 times. Then he stays away a month`}`)}>
        {[[-22, 3, 13], [-9, -5, 16], [7, -7, 17], [22, 0, 14], [0, 6, 15]].map(([a, b, r], k) => <Circle key={k} cx={dx + a} cy={dy + b} r={r} fill="#1C1630" stroke="#6D28D9" strokeWidth={0.8} />)}
        <Path d={`M${dx - 15} ${dy - 3} L${dx - 4} ${dy + 1} L${dx - 6} ${dy + 4} L${dx - 15} ${dy + 2}Z M${dx + 15} ${dy - 3} L${dx + 4} ${dy + 1} L${dx + 6} ${dy + 4} L${dx + 15} ${dy + 2}Z`} fill="#EF4444" />
        <Path d={`M${dx - 12} ${dy + 8} Q${dx} ${dy + 16} ${dx + 12} ${dy + 8} Q${dx} ${dy + 12} ${dx - 12} ${dy + 8}Z`} fill="#0A0612" stroke="#FCA5A5" strokeWidth={0.6} />
        {cracks > 0 ? <Path d={`M${dx - 5} ${dy - 16} l2 4 l-1.5 2.5 l2.5 3.5${cracks > 1 ? ` M${dx + 10} ${dy - 11} l-1.5 3.5 l2 2` : ''}`} stroke="#C4B5FD" strokeWidth={1} fill="none" /> : null}
      </G>,
    );
    if (Math.sin(t * 4.3) > 0.85) els.push(<Path key="bolt" d={`M${dx - 10} ${dy + 12} l-6 18 l7 -1.5 l-6 24`} stroke="#FDE047" strokeWidth={2.4} fill="none" />);
  }
  // Tilt the phone: the city shifts a little against the sky and the moving layer.
  const shift = useTiltShift(5);
  // Everything that travels does it on the native thread (see Drift).
  const moving = on && fps > 0;
  const pay = ctx.payday ? 0.45 : 1;
  const nCar = quiet ? 1 : crowd === 'low' ? 2 : crowd === 'high' ? 5 : 3;
  const carCols = ['#E2E8F0', '#F59E0B', '#60A5FA', '#F472B6', '#A3E635'];
  const movers = [];
  const cloudFill = rainy ? (storm ? '#2A1E3A' : '#4A5268') : mix('#3A4A7A', '#FFFFFF', S.L);
  for (let c = 0; c < (rainy ? 3 : 2); c += 1) movers.push(<Drift key={`cl${c}`} on={moving} y={38 + c * 18} width={120} height={30} from={-130} to={w + 10} dur={(rainy ? 30 : 60) * 1000} phase={(c * 0.37) % 1} pointerEvents="none"><G opacity={rainy ? 0.3 : 0.16}><Ellipse cx={55} cy={18} rx={46} ry={11} fill={cloudFill} /><Ellipse cx={72} cy={10} rx={24} ry={10} fill={cloudFill} /></G></Drift>);
  for (let c = 0; c < nCar; c += 1) {
    movers.push(<Drift key={`car${c}`} on={moving} y={base + 9} width={40} height={8} from={-40} to={w} dur={(7 + c * 1.3) * 1000 * pay} phase={(c * 0.31) % 1} pointerEvents="none"><Rect x={0} y={1.4} width={10} height={4} rx={1.5} fill={carCols[c % 5]} />{night > 0.3 ? <Path d="M11 3.4 l22 -2 l0 4Z" fill="#FFF7CC" opacity={0.16 * night} /> : null}</Drift>);
    movers.push(<Drift key={`cab${c}`} on={moving} y={base + 2} width={12} height={8} from={w} to={-14} dur={(8 + c * 1.1) * 1000 * pay} phase={(c * 0.43 + 0.2) % 1} pointerEvents="none"><Rect x={0} y={1.4} width={10} height={4} rx={1.5} fill={['#94A3B8', '#EF4444', '#FDE68A', '#38BDF8', '#C084FC'][c % 5]} /></Drift>);
  }
  movers.push(<Drift key="bus" on={moving} y={base} width={36} height={14} from={-40} to={w} dur={16000 * pay} phase={0.2} pointerEvents="none"><Rect x={0} y={1} width={34} height={11} rx={2.5} fill="#F4C64E" /><Rect x={3} y={3} width={26} height={4} rx={1} fill="#1E293B" /></Drift>);
  if (shop) movers.push(<Drift key="truck" on={moving} y={base} width={56} height={14} from={-60} to={w} dur={22000 * pay} phase={0.65}><G onPress={() => onTap(`${shop.name} truck · from Spending`, shop.words)}><Rect x={0} y={0} width={44} height={12} rx={1.5} fill="#FDE047" /><SvgText x={22} y={8.4} fontSize={5.6} textAnchor="middle" fill="#111" fontWeight="800">{shop.name.toUpperCase().slice(0, 12)}</SvgText><Rect x={44} y={3} width={10} height={9} rx={1.5} fill="#E2E8F0" /></G></Drift>);
  movers.push(<Drift key="ferry" on={moving} y={base + 30} width={56} height={22} from={-60} to={w} dur={45000} phase={0.3} bob={1.5}><G onPress={() => onTap('Ferry · takes bills on their due day', ctx.ferryWords || 'Nothing due this week')}><Path d="M0 14 L54 14 L48 21 L6 21Z" fill="#E2E8F0" /><Rect x={10} y={7} width={32} height={7} rx={1} fill="#CBD5E1" /><Rect x={30} y={1} width={6} height={6} fill="#E11D48" /></G></Drift>);
  if (!quiet) movers.push(<Drift key="kayak" on={moving} y={base + 28} width={20} height={12} from={-20} to={w} dur={60000} phase={0.55} bob={1} pointerEvents="none"><Path d="M1 8 Q10 11 19 8Z" fill="#F59E0B" /><Circle cx={10} cy={4} r={1.8} fill="#F4C7A1" /></Drift>);
  // rain or snow: one sheet that falls on a loop
  if (rainy || snow) {
    const drops = [];
    const n = rainy ? (storm ? 26 : 16) : 12;
    for (let r = 0; r < n; r += 1) {
      const rx = (r * 37) % w;
      const ry = (r * 53) % h;
      [0, h].forEach((o) => drops.push(snow ? <Circle key={`d${r}-${o}`} cx={rx} cy={ry + o} r={1.2} fill="#F8FAFC" opacity={0.7} /> : <Line key={`d${r}-${o}`} x1={rx} y1={ry + o} x2={rx - 3} y2={ry + o + 9} stroke="#CBD5E1" opacity={0.35} />));
    }
    movers.push(<RainSheet key="rain" on={moving} w={w} h={h} dur={snow ? 9000 : storm ? 900 : 1400}>{drops}</RainSheet>);
  }
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, top: 0, width: w, height: h, overflow: 'hidden' }}>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: -6, top: 0, width: w + 12, height: h }, shift]}>{stat}</Animated.View>
      {movers}
      <Svg width={w} height={h} style={{ position: 'absolute', left: 0, top: 0 }}>{els}</Svg>
    </View>
  );
}, sameLook);

/* ------------------------------ sea life (drawn inside the tide) ------------------------------ */

const fishOf = {
  clown: (x, y, d, k) => <G key={k} transform={`translate(${x} ${y}) scale(${d} 1)`}><Ellipse rx={5} ry={3} fill="#F97316" /><Rect x={-1} y={-3} width={1.6} height={6} fill="#fff" /><Path d="M-5 0 l-3 -2.6 v5.2Z" fill="#F97316" /><Circle cx={3.6} cy={-0.8} r={0.6} fill="#111" /></G>,
  angel: (x, y, d, k) => <G key={k} transform={`translate(${x} ${y}) scale(${d} 1)`}><Path d="M-4 0 Q0 -7 4 0 Q0 7 -4 0Z" fill="#FDE047" /><Path d="M-4 0 l-3 -2 v4Z" fill="#FDE047" /><Path d="M-1 -5 v10" stroke="#1E3A8A" strokeWidth={0.9} /></G>,
  blue: (x, y, d, k) => <G key={k} transform={`translate(${x} ${y}) scale(${d} 1)`}><Ellipse rx={5.4} ry={2.6} fill="#3B82F6" /><Path d="M-5.4 0 l-3 -2.6 v5.2Z" fill="#FDE047" /></G>,
  puffer: (x, y, d, k) => <G key={k} transform={`translate(${x} ${y}) scale(${d} 1)`}><Circle r={3.6} fill="#FCD34D" /><Circle cx={2} cy={-1} r={0.7} fill="#111" /><Path d="M-3.6 0 l-2.4 -1.8 v3.6Z" fill="#FCD34D" /></G>,
};

// Toru the turtle: 7 marks for 7 months, a scarf if you opened the gift.
export function Toru({ x, y, flip = 1, sad, marks = 0, scarf, scale = 1, k = 'toru', onPress }) {
  return (
    <G key={k} transform={`translate(${x} ${y}) scale(${flip * scale} ${scale})`} onPress={onPress}>
      <Ellipse rx={9} ry={5.4} fill="#1FA89A" stroke="#0B4A45" strokeWidth={0.8} />
      <Path d="M-5 -1 l3 -3 l3 2 l3 -2 l2 3" stroke="#F4C64E" strokeWidth={0.9} fill="none" />
      <Circle cx={10} cy={-1.5} r={3.4} fill="#8EE3B4" />
      <Circle cx={11.2} cy={-2.4} r={0.8} fill="#10302A" />
      <Path d="M9 -4.2 q2 -3 5 -1" fill={marks >= 12 ? '#F4C64E' : '#1B2A5E'} />
      <Ellipse cx={-6} cy={4} rx={3} ry={1.4} fill="#8EE3B4" />
      <Ellipse cx={5} cy={4.4} rx={3} ry={1.4} fill="#8EE3B4" />
      {Array.from({ length: Math.min(12, marks) }, (_, i) => <Line key={i} x1={-6 + i * 1.1} y1={2.2} x2={-6 + i * 1.1} y2={3.6} stroke="#F4C64E" strokeWidth={0.5} />)}
      {scarf ? <Path d="M7 1 q2 1.6 4 0 l1.4 3.4 l-2.2 -0.6Z" fill="#E11D48" /> : null}
      {sad ? <SvgText x={12} y={-8} fontSize={6}>💧</SvgText> : null}
    </G>
  );
}

// Fish where this week's money is, jellyfish where carried-in money is,
// a treasure chest and crab in the jar sand. A shark circles any day below 0.
// Returns { still, movers }: what's drawn once with the water, and the few
// things that swim about on their own.
export function seaLife({ g, layers, w, H, ctx, onTap, on }) {
  if (!g || !layers) return null;
  const t = 0;
  const out = [];
  const movers = [];
  // the lowest the surface gets, and the highest the layer below gets, along a swim
  const along = (fn, x, by, pick) => { let r = fn(x); for (let d = -by; d <= by; d += 5) r = pick(r, fn(Math.max(0, Math.min(w, x + d)))); return r; };
  ctx = { ...ctx, negX: ctx.negDate && g.xOf ? Math.max(12, Math.min(w - 12, g.xOf(ctx.negDate))) : null };
  const floor = H - g.bot;
  const at = (li, x) => { const row = layers[li]; const i = Math.max(0, Math.min(row.length - 1, Math.round(x / 5))); return row[i][1]; };
  const surf = (x) => at(0, x);
  const mid = (x) => at(1, x);
  const jar = (x) => at(2, x);
  const crowd = ctx.crowd;
  const nFish = ctx.quiet ? 1 : crowd === 'low' ? 2 : crowd === 'high' ? 5 : 3;
  if (!ctx.storm) {
    [['clown', 0.16, 10, 15000], ['angel', 0.82, 18, 19000], ['blue', 0.6, 14, 13000], ['puffer', 0.34, 26, 24000], ['clown', 0.72, 24, 16000]].slice(0, nFish).forEach(([kind, fx, dep, dur], i) => {
      // swim less far when the water slopes, so nobody leaves their own layer
      for (let by = 34; by >= 10; by -= 8) {
        const x = Math.max(by + 10, Math.min(w - by - 10, fx * w));
        const y = along(surf, x, by, Math.max) + dep * (by / 34);
        const under = ctx.period ? along(mid, x, by, Math.min) : floor;
        if (y < under - 5) { movers.push(<Sway key={`f${i}`} on={on} x={x} y={y} width={22} height={16} by={by} dur={dur} phase={(i * 0.37) % 1} turn pointerEvents="none">{fishOf[kind](0, 0, 1, 'a')}</Sway>); break; }
      }
    });
  }
  // jellyfish in the carried-in layer
  if (ctx.period) {
    [0.3, 0.75].slice(0, crowd === 'high' ? 2 : 1).forEach((fx, i) => {
      const x = fx * w;
      const top = Math.max(along(surf, x, 14, Math.max), along(mid, x, 14, Math.max));
      const y = top + 14;
      if (y < (g.hasJars ? along(jar, x, 14, Math.min) : floor) - 8) movers.push(<Sway key={`j${i}`} on={on} x={x} y={y} width={18} height={22} by={12} bob={1.5} dur={26000} phase={i * 0.5}><G opacity={0.8} onPress={() => onTap('Jellyfish · money carried in', ctx.carriedWords)}><Path d="M-6 0 Q0 -8 6 0Z" fill="#F9A8D4" />{[-4, -1.4, 1.4, 4].map((d) => <Path key={d} d={`M${d} 0 q1 4 0 8`} stroke="#F9A8D4" strokeWidth={0.8} fill="none" />)}<Rect x={-8} y={-9} width={16} height={18} fill="#000" fillOpacity={0.001} /></G></Sway>);
    });
  }
  // fog over a day that has a bill with no amount yet
  if (ctx.fogDate && g.xOf) {
    const fx0 = g.xOf(ctx.fogDate);
    if (fx0 > 0 && fx0 < w) {
      for (let k = 0; k < 4; k += 1) { const fx = fx0 - 20 + k * 14 + Math.sin(t * 0.4 + k) * 5; out.push(<Ellipse key={`fog${k}`} cx={fx} cy={surf(fx) - 4} rx={20} ry={11} fill="#E2E8F0" opacity={0.22} />); }
      out.push(<Rect key="fogT" x={fx0 - 26} y={surf(fx0) - 18} width={52} height={28} fill="#000" fillOpacity={0.001} onPress={() => onTap('Fog · a bill with no amount', ctx.fogWords)} />);
    }
  }
  // jar sand: seaweed, chest, crab
  if (g.hasJars) {
    for (let k = 0; k < 6; k += 1) {
      const x = 10 + k * (w / 6);
      const st = Math.max(surf(x), jar(x));
      const hgt = Math.min(14, floor - st);
      if (hgt >= 4) out.push(<Path key={`sw${k}`} d={`M${x} ${floor} q${Math.sin(t * 1.4 + k) * 2.4} ${-hgt / 2} ${Math.sin(t * 1.4 + k) * 1.4} ${-hgt}`} stroke={k % 2 ? '#16A34A' : '#15803D'} strokeWidth={1.6} fill="none" />);
    }
    const cx = Math.max(20, g.nowX - 24);
    if (floor - Math.max(surf(cx), jar(cx)) > 9) out.push(<G key="chest" onPress={() => onTap('Treasure chest · your jars', ctx.jarWords)}><Rect x={cx - 7} y={floor - 9} width={14} height={8} rx={1.4} fill="#7C4A1E" /><Path d={`M${cx - 7} ${floor - 9} Q${cx} ${floor - 14} ${cx + 7} ${floor - 9}Z`} fill="#92400E" /><Rect x={cx - 1.4} y={floor - 7} width={2.8} height={3} fill="#F4C64E" /></G>);
    const crx = w * 0.55 + Math.sin(t * 0.35) * 30;
    if (floor - Math.max(surf(crx), jar(crx)) > 5) out.push(<G key="crab"><Ellipse cx={crx} cy={floor - 3} rx={3.4} ry={2.2} fill="#DC2626" /><Circle cx={crx - 1.2} cy={floor - 5.2} r={0.6} fill="#111" /><Circle cx={crx + 1.2} cy={floor - 5.2} r={0.6} fill="#111" /></G>);
  }
  // Toru: swims in the clear water; on a bad week he waits on the first day below 0.
  if (!ctx.quiet) {
    const bad = ctx.negX != null;
    const by = bad ? 0 : 24;
    const tx = bad ? ctx.negX : Math.max(by + 16, Math.min(w - by - 16, g.nowX + 34));
    const ty = bad ? Math.min(floor - 6, g.y(0) + 6) : Math.min(floor - 7, along(surf, tx, by, Math.max) + 13);
    const toru = (x, y) => <Toru key="toru" x={x} y={y} sad={ctx.storm} marks={ctx.marks} scarf={ctx.scarf} onPress={() => onTap('Toru · bills', ctx.toruWords)} />;
    if (bad) out.push(toru(tx, ty));
    else movers.push(<Sway key="toru" on={on} x={tx} y={ty} width={34} height={22} by={by} dur={25000} turn>{toru(0, 2)}</Sway>);
    if (bad) out.push(<SvgText key="toruP" x={tx - 3} y={ty - 12} fontSize={9}>⬇</SvgText>);
  }
  // your own boat at today; it grows as you do
  {
    const x = g.nowX;
    const y = surf(x);
    const lv = ctx.boat;
    out.push(
      <G key="myboat" transform={`translate(${x} ${y - 1})`} onPress={() => onTap('Your boat · today', ['A dinghy for your first months', 'A sailboat: 3 months of bills covered', 'A yacht: you reached a goal'][lv])}>
        {lv === 0 ? <Path d="M-9 -1 L9 -1 L6 4 L-6 4Z" fill="#3D63E0" /> : lv === 2 ? (
          <G><Path d="M-20 -1 L20 -1 L15 6 L-15 6Z" fill="#F8FAFC" stroke="#0B1226" strokeWidth={0.6} /><Rect x={-15} y={2} width={29} height={1.4} fill="#3D63E0" /><Rect x={-7} y={-6} width={13} height={5} rx={1.5} fill="#E2E8F0" /><Rect x={-0.6} y={-25} width={1.2} height={19} fill="#E2E8F0" /><Path d="M0.6 -25 L13 -8 L0.6 -6Z" fill="#F8FAFC" /></G>
        ) : (
          <G><Path d="M-13 -1 L13 -1 L9 5 L-9 5Z" fill="#3D63E0" stroke="#0B1226" strokeWidth={0.6} /><Rect x={-0.6} y={-17} width={1.2} height={16} fill="#E2E8F0" /><Path d="M0.6 -17 L10 -5 L0.6 -3Z" fill="#F8FAFC" /></G>
        )}
      </G>,
    );
  }
  // a bill you just paid sails off the water
  if (ctx.sail) {
    const sy = along(surf, (g.nowX + w) / 2, (w - g.nowX) / 2, Math.min);
    movers.push(<Drift key="sail" on={on} y={sy - 19} width={26} height={26} from={g.nowX} to={w + 4} dur={9000}><G transform="translate(12 18)" onPress={() => onTap(`${ctx.sail.emoji} ${ctx.sail.name} paid`, 'The boat sails off. It leaves Toru\'s shell too')}><Path d="M-11 -1 L11 -1 L8 5 L-8 5Z" fill="#CBD5E1" stroke="#0B1226" strokeWidth={0.6} /><Rect x={-0.6} y={-15} width={1.2} height={14} fill="#E2E8F0" /><Path d="M0.6 -15 L9 -4 L0.6 -3Z" fill="#F8FAFC" /><SvgText x={-7} y={-5} fontSize={8}>{ctx.sail.emoji}</SvgText></G></Drift>);
  }
  // a bad week: rubbish on the surface, a shark round the day below 0
  if (ctx.mood !== 'clear' && ctx.overWants) {
    const bx = w * 0.45;
    out.push(<SvgText key="junk" x={bx} y={surf(bx) + 3} fontSize={7} opacity={0.8} onPress={() => onTap('Rubbish in the water', ctx.overWants)}>🥤</SvgText>);
  }
  if (ctx.negX != null) {
    const sy = Math.min(along(surf, ctx.negX, 22, Math.max), floor - 6);
    movers.push(<Sway key="shark" on={on} x={ctx.negX} y={sy - 4} width={16} height={12} by={20} dur={7000}><Path d="M-4 4 L0 -4 L4 4Z" fill="#334155" onPress={() => onTap('Shark · circles below 0', ctx.negWords)} /></Sway>);
  }
  return { still: out, movers };
}

/* ------------------------------ promenade ------------------------------ */

const SKN = ['#F4C7A1', '#C98B5E', '#8D5A3B', '#FFE0C8'];
const legs = (t, k, run = 1) => { const a = Math.sin(t * 8 * run + k) * 24; return [<Rect key="l1" x={-2.6} y={-3.6} width={1.8} height={4.4} fill="#1E293B" transform={`rotate(${a} -1.7 -3.6)`} />, <Rect key="l2" x={0.8} y={-3.6} width={1.8} height={4.4} fill="#1E293B" transform={`rotate(${-a} 1.7 -3.6)`} />]; };
function body(c, k, hair, extra) {
  return [<Circle key="hd" cy={-15} r={3.8} fill={SKN[k % 4]} />, <Path key="hr" d="M-3.9 -16 q3.9 -5.4 7.8 0" fill={hair || ['#111', '#7C2D12', '#E5E7EB', '#3F2A1E'][k % 4]} />, <Rect key="bd" x={-3.2} y={-11.4} width={6.4} height={8} rx={2} fill={c} />, ...(extra || [])];
}

// The crew who have a reason to be out today, most urgent first, up to the
// cap your Activity setting allows. Every reason comes from your records.
export function crewNow(r, { cap, doom, quiet }) {
  const list = [];
  const add = (id, name, why, urg) => list.push({ id, name, why, urg });
  if (r.bills) add('toru', 'Toru', r.bills, 1);
  if (r.payday) add('kai', 'Kai', r.payday, 2);
  if (r.overWants) add('rio', 'Rio', r.overWants, 3);
  if (r.coffeeNow) add('jett', 'Jett', r.coffeeNow, 3.5);
  if (r.groceries) add('zara', 'Zara', r.groceries, 4);
  if (r.coffee && !r.coffeeNow) add('jett', 'Jett', r.coffee, 4);
  if (r.jars) add('kenzo', 'Kenzo', r.jars, 4);
  if (r.goal) add('nova', 'Nova', r.goal, 4);
  if (r.streak) add('raven', 'Raven', r.streak, 4);
  if (quiet) return { shown: [], wait: list, list };
  if (doom) return { shown: list.filter((c) => c.id === 'toru'), wait: list.filter((c) => c.id !== 'toru'), list };
  return { shown: list.slice(0, cap), wait: list.slice(cap), list };
}

// 2.8.1: the crew in an anime chibi style: big head, outline, shining eyes,
// a hair shape and one prop each, so you know who's who at a glance.
const OUT = '#0B1226';
function chibi({ skin = '#F7D2B0', hair, hairD, outfit, trim, extra = [], eye = '#1E293B', mood = 'calm', blink = false }) {
  const mouth = mood === 'happy' ? 'M-1.8 -10.4 q1.8 1.8 3.6 0' : mood === 'cross' ? 'M-1.6 -9.8 q1.6 -1.2 3.2 0' : 'M-1.2 -10.2 h2.4';
  return [
    <Path key="bd" d="M-4.4 -6.4 Q-4.8 -1 -3.6 0 L3.6 0 Q4.8 -1 4.4 -6.4 Q0 -8.4 -4.4 -6.4Z" fill={outfit} stroke={OUT} strokeWidth={0.7} />,
    trim ? <Path key="tr" d="M-4.2 -5 h8.4" stroke={trim} strokeWidth={1.2} /> : null,
    <Circle key="hd" cy={-13} r={5.6} fill={skin} stroke={OUT} strokeWidth={0.7} />,
    <Path key="hr" d={hairD} fill={hair} stroke={OUT} strokeWidth={0.6} />,
    ...(blink ? [<Path key="e1" d="M-3 -13 h1.8 M1.2 -13 h1.8" stroke={eye} strokeWidth={0.8} />] : [
      <Ellipse key="e1" cx={-2.1} cy={-12.8} rx={1.15} ry={1.5} fill={eye} />, <Ellipse key="e2" cx={2.1} cy={-12.8} rx={1.15} ry={1.5} fill={eye} />,
      <Circle key="s1" cx={-1.7} cy={-13.4} r={0.45} fill="#fff" />, <Circle key="s2" cx={2.5} cy={-13.4} r={0.45} fill="#fff" />]),
    <Circle key="c1" cx={-3.6} cy={-11} r={0.9} fill="#F9A8D4" opacity={0.7} />, <Circle key="c2" cx={3.6} cy={-11} r={0.9} fill="#F9A8D4" opacity={0.7} />,
    <Path key="m" d={mouth} stroke={OUT} strokeWidth={0.6} fill="none" />,
    ...extra,
  ];
}
const CREW_LOOK = {
  kai: (b) => chibi({ blink: b, hair: '#1E3A8A', hairD: 'M-5.8 -13.6 Q-5 -19.6 0 -19.4 Q5 -19.6 5.8 -13.6 L4 -15.6 L2 -14.2 L0 -16 L-2 -14.2 L-4 -15.6Z', outfit: '#F8FAFC', trim: '#1E3A8A', mood: 'happy', extra: [<Path key="cap" d="M-5.6 -17.4 Q0 -21.6 5.6 -17.4 L6.8 -16.6 L-5.6 -16.6Z" fill="#1E3A8A" stroke={OUT} strokeWidth={0.5} />, <Path key="sc" d="M3.6 -6.6 q4 1 5.4 4.6" stroke="#F59E0B" strokeWidth={1.4} fill="none" />] }),
  zara: (b) => chibi({ blink: b, hair: '#7C2D12', hairD: 'M-5.8 -12 Q-6.4 -19.8 0 -19.6 Q6.4 -19.8 5.8 -12 Q4 -16 0 -16.4 Q-4 -16 -5.8 -12Z M5 -16 q4 2 3 9', outfit: '#E11D48', trim: '#FDE047', extra: [<Path key="bag" d="M5 -6 h6 l-1 6 h-4Z" fill="#C8A26B" stroke={OUT} strokeWidth={0.5} />, <Circle key="ap" cx={8} cy={-6.6} r={1.2} fill="#22C55E" />] }),
  rio: (b, mood) => chibi({ blink: b, hair: '#15803D', hairD: 'M-5.8 -13 L-4.6 -19 L-2 -16.4 L0 -20.4 L2 -16.4 L4.6 -19 L5.8 -13 Q0 -16.8 -5.8 -13Z', outfit: '#22C55E', trim: '#0F172A', mood: mood || 'happy', extra: [<Path key="tk" d="M-11 -6 h6 l-1 6 h-4Z" fill="#F8FAFC" stroke={OUT} strokeWidth={0.5} />, <Rect key="tl" x={-10} y={-4} width={4} height={1} fill="#EF4444" />] }),
  jett: (b) => chibi({ blink: b, hair: '#111827', hairD: 'M-5.8 -12.6 Q-6 -19.6 0 -19.2 Q6 -19.6 5.8 -12.6 Q2 -17 -1 -15.6 Q-4 -15 -5.8 -12.6Z', outfit: '#3F2A1E', trim: '#F59E0B', extra: [<Rect key="cup" x={4.6} y={-8} width={3.4} height={4.4} rx={0.6} fill="#F8FAFC" stroke={OUT} strokeWidth={0.4} />, <Path key="st" d="M5.6 -9.4 q.6 -1.4 0 -2.4 M7 -9.4 q.6 -1.4 0 -2.4" stroke="#CBD5E1" strokeWidth={0.4} fill="none" />] }),
  kenzo: (b) => chibi({ blink: b, hair: '#E2E8F0', hairD: 'M-5.8 -12.8 Q-5.4 -19.8 0 -19.6 Q5.4 -19.8 5.8 -12.8 L3 -16.2 L-3 -16.2Z', outfit: '#1D4ED8', trim: '#F4C64E', extra: [<Rect key="jar" x={4.6} y={-9} width={5} height={7} rx={1.4} fill="#F4C64E" stroke={OUT} strokeWidth={0.5} opacity={0.92} />, <Rect key="lid" x={4.4} y={-10} width={5.4} height={1.4} fill="#92400E" />] }),
  nova: (b) => chibi({ blink: b, hair: '#FBBF24', hairD: 'M-5.8 -12.4 Q-6.4 -19.8 0 -19.8 Q6.4 -19.8 5.8 -12.4 L3.6 -15.4 L0 -14.2 L-3.6 -15.4Z M-1 -19.6 l1 -3 l1 3', outfit: '#8B5CF6', trim: '#F43F5E', mood: 'happy', extra: [<Line key="fl" x1={6} y1={-4} x2={6} y2={-20} stroke="#E5E7EB" strokeWidth={0.8} />, <Path key="fp" d="M6 -20 l7 2.4 l-7 2.4Z" fill="#F43F5E" stroke={OUT} strokeWidth={0.4} />] }),
  raven: (b) => chibi({ blink: b, hair: '#1E1B4B', hairD: 'M-5.8 -11 Q-6.6 -20 0 -19.8 Q6.6 -20 5.8 -11 L4.4 -15.4 Q0 -17 -4.4 -15.4Z', outfit: '#4338CA', trim: '#A5B4FC', extra: [<G key="cat" transform="translate(10 -2)"><Ellipse rx={3.6} ry={2.4} fill="#6366F1" stroke={OUT} strokeWidth={0.4} /><Circle cx={-3} cy={-2.6} r={2.2} fill="#6366F1" /><Path d="M-4.6 -4.4 l.6 -1.6 l.8 1.2 M-2.2 -4.4 l.6 -1.6 l.6 1.4" stroke="#6366F1" strokeWidth={0.8} /></G>] }),
};

export const Promenade = React.memo(function Promenade({ w, height = 70, fps, on, ctx, crew, onTap }) {
  // Walkers move natively (Drift); a JS clock only runs for a just-now event.
  const t = useClock(ctx.coffeeNow || ctx.catch ? Math.min(fps, 6) : 0, on);
  const PY = 6;
  const lane = PY + 30;
  const lane2 = PY + 52;
  const L = ctx.light;
  const deck = useMemo(() => {
    const d = [<Rect key="deck" x={0} y={PY} width={w} height={height - PY} fill={mix('#2B2219', '#8A7258', L)} />, <Rect key="edge" x={0} y={PY} width={w} height={3} fill={mix('#3E3124', '#B49A78', L)} />];
    for (let p = 0; p < Math.ceil(w / 40) + 1; p += 1) d.push(<Rect key={`pl${p}`} x={p * 40 - 10} y={PY + 3} width={1} height={height} fill="#000" opacity={0.25} />);
    return <Svg width={w} height={height} style={{ position: 'absolute', left: 0, top: 0 }}>{d}</Svg>;
  }, [w, height, Math.round(L * 10)]);
  const els = [];
  // region season: pōhutukawa in a southern summer
  if (ctx.season === 'summer' && ctx.south) [w * 0.07, w * 0.6].forEach((x, i) => {
    els.push(<Rect key={`tr${i}`} x={x - 1} y={PY + 4} width={2.4} height={12} fill="#5B3A1E" />);
    for (let k = 0; k < 7; k += 1) els.push(<Circle key={`tb${i}-${k}`} cx={x - 7 + (k * 5) % 14} cy={PY + 2 - ((k * 3) % 6)} r={4} fill={k % 3 ? '#166534' : '#DC2626'} />);
  });
  if (ctx.holiday === 'diwali') for (let k = 0; k < Math.ceil(w / 26); k += 1) els.push(<Path key={`dy${k}`} d={`M${12 + k * 26} ${PY + 0} Q${13.6 + k * 26} ${PY + 3} ${12 + k * 26} ${PY + 4} Q${10.4 + k * 26} ${PY + 3} ${12 + k * 26} ${PY}Z`} fill="#FDBA74" />);
  // the sandcastle: no-spend days
  {
    const cx = w - 26;
    const lv = Math.min(4, ctx.noSpend);
    if (lv) for (let k = 0; k < lv; k += 1) els.push(<Rect key={`sc${k}`} x={cx - 9 + k * 2} y={PY + 20 - k * 4} width={18 - k * 4} height={4} fill="#D6B47A" stroke="#A8844E" strokeWidth={0.4} />);
    else els.push(<Path key="scr" d={`M${cx - 11} ${PY + 24} Q${cx} ${PY + 18} ${cx + 11} ${PY + 24}Z`} fill="#C9A36B" />);
    els.push(<Rect key="scT" x={cx - 13} y={PY + 2} width={26} height={24} fill="#000" fillOpacity={0.001} onPress={() => onTap('Sandcastle · no-spend days', ctx.noSpendWords)} />);
  }
  // background crowd (more with Activity: High), runs for cover in a storm
  if (!ctx.quiet) {
    // a good week (or payday): people dancing
    if (ctx.mood === 'clear' && (ctx.payday || ctx.kept > 0)) for (let c = 0; c < (ctx.payday ? 3 : 1); c += 1) {
      const j = 0;
      els.push(<G key={`dn${c}`} transform={`translate(${w * 0.62 + c * 16} ${lane - j})`}>{body(['#F472B6', '#22D3EE', '#FBBF24', '#34D399'][c], c + 2)}</G>);
    }
    // a payment back: the fisher pulls it in
    if (ctx.catch) {
      const u = Math.min(1, ((t % 5) / 5) * 1.6);
      const fy = PY + 2 - u * 18;
      els.push(<G key="catch" onPress={() => onTap(`🐟 ${ctx.catch}`, ctx.owedWords)}><SvgText x={w * 0.82 + 24} y={fy} fontSize={9}>🐟</SvgText><SvgText x={w * 0.82 + 34} y={fy - 3} fontSize={7} fill="#86EFAC" fontWeight="700">{ctx.catchAmt}</SvgText></G>);
    }
    // people from your records: who owes you, who you owe, how they feel about it
    (ctx.people || []).slice(0, 2).forEach((pp, k) => {
      const px = w * (0.52 + k * 0.12);
      const hue = ['#F97316', '#14B8A6', '#EC4899', '#84CC16', '#0EA5E9'][pp.hash % 5];
      els.push(<G key={`pp${k}`} transform={`translate(${px} ${lane2 - 2})`} onPress={() => onTap(`${pp.mood === 'cross' ? '😠' : pp.mood === 'happy' ? '😊' : '🙂'} ${pp.name}`, pp.words)}>{chibi({ hair: ['#3F2A1E', '#111827', '#7C2D12', '#E5E7EB'][pp.hash % 4], hairD: 'M-5.8 -12.6 Q-6 -19.6 0 -19.2 Q6 -19.6 5.8 -12.6 Q2 -16.6 -1 -15.6 Q-4 -15 -5.8 -12.6Z', outfit: hue, mood: pp.mood, blink: ((t + k) % 4) < 0.12 })}{pp.mood === 'cross' ? <SvgText x={5} y={-20} fontSize={7}>💢</SvgText> : null}<SvgText x={0} y={8} fontSize={6.4} textAnchor="middle" fill="#F8FAFC">{pp.name.slice(0, 10)}</SvgText><Rect x={-9} y={-22} width={18} height={32} fill="#000" fillOpacity={0.001} /></G>);
    });
    // Toru comes early for a bill you paid late last time
    if (ctx.early) {
      const ex = w - 54;
      els.push(<G key="early" onPress={() => onTap('Toru · here early', ctx.early)}><Toru x={ex} y={PY + 14} scale={0.8} /><SvgText x={ex + 6} y={PY + 2 + Math.sin(t * 4) * 1.5} fontSize={9} fill="#FDE047" fontWeight="700">!</SvgText></G>);
    }
    // the fisher: money owed to you
    els.push(<G key="fisher" transform={`translate(${w * 0.82} ${PY + 12})`} onPress={() => onTap('Fisher · money owed to you', ctx.owedWords)}>{body('#0EA5E9', 3)}<Path d="M2 -10 Q14 -26 26 -22" stroke="#CBD5E1" strokeWidth={0.8} fill="none" /></G>);
  }
  // Friday night market: more stalls the more you have free for the weekend
  if (ctx.stalls && !ctx.quiet) {
    for (let k = 0; k < ctx.stalls; k += 1) {
      const sx = 28 + k * ((w - 56) / Math.max(1, ctx.stalls - 1 || 1));
      els.push(<G key={`st${k}`} transform={`translate(${sx} ${lane - 6})`} onPress={() => onTap('Night market · Friday', ctx.stallWords)}><Rect x={-12} y={-10} width={24} height={10} fill="#3F2A1E" /><Path d="M-14 -10 h28 l-2 -5 h-24Z" fill={['#E11D48', '#0EA5E9', '#F59E0B', '#22C55E', '#A855F7', '#F97316'][k % 6]} /></G>);
    }
  }
  // the crew, each where they belong
  const spots = { kai: 0.12, zara: 0.3, rio: 0.45, jett: 0.72, kenzo: 0.2, nova: 0.9, raven: 0.38 };
  crew.forEach((c, i) => {
    if (c.id === 'toru') return; // Toru lives in the water
    const base = spots[c.id] * w;
    const x = c.id === 'zara' || c.id === 'rio' ? base + Math.sin(t * 0.3 + i) * 30 : base;
    els.push(<G key={`cr${c.id}`} transform={`translate(${x} ${i % 2 ? lane2 : lane})`} onPress={() => onTap(`${c.name} · ${c.role || ''}`.replace(/ · $/, ''), c.why)}>{CREW_LOOK[c.id] ? CREW_LOOK[c.id](((t + i * 1.3) % 4) < 0.12, c.mood) : null}{legs(0, i)}<Rect x={-10} y={-22} width={20} height={26} fill="#000" fillOpacity={0.001} /></G>);
  });
  if (ctx.coffeeNow && !ctx.quiet) {
    const u = (t % 6) / 6;
    els.push(<G key="gull" transform={`translate(${w * 0.72 + u * 90} ${lane2 - 18 - u * 60})`}><Ellipse rx={3.6} ry={2.2} fill="#F8FAFC" /><Path d={`M-1 0 l-5 ${-3 - Math.sin(t * 14) * 3} M1 0 l4 ${-3 - Math.sin(t * 14) * 3}`} stroke="#F8FAFC" strokeWidth={1.4} /><Rect x={-1.5} y={3} width={3} height={4} fill="#A16207" /></G>);
  }
  if (ctx.quiet) els.push(<SvgText key="zz" x={w / 2} y={lane} fontSize={10} textAnchor="middle" fill="#E0F2FE" opacity={0.7}>Everyone's gone home for the night</SvgText>);
  // a gift box washes up at a milestone
  if (ctx.gift) {
    const by = PY + 16 - Math.abs(Math.sin(t * 3)) * 3;
    els.push(<G key="gift" transform={`translate(${w / 2} ${by})`} onPress={ctx.openGift}><Rect x={-6} y={-6} width={12} height={10} fill="#E11D48" /><Rect x={-1} y={-6} width={2} height={10} fill="#FDE047" /><Rect x={-7} y={-8} width={14} height={3} fill="#BE123C" /></G>);
  }
  // The walking crowd, on the native thread.
  const walkers = [];
  if (!ctx.quiet) {
    const n = ctx.storm ? 2 : ctx.crowd === 'low' ? 1 : ctx.crowd === 'high' ? 5 : 3;
    for (let i = 0; i < n; i += 1) {
      const dir = i % 2 ? -1 : 1;
      const c = ['#E11D48', '#60A5FA', '#34D399', '#A78BFA', '#FBBF24'][i % 5];
      const bike = !ctx.storm && i % 3 === 1;
      const y0 = (i % 2 ? lane2 : lane) - 24;
      const fig = bike ? [<Circle key="w1" cx={5} cy={21.4} r={3.4} fill="none" stroke="#CBD5E1" />, <Circle key="w2" cx={19} cy={21.4} r={3.4} fill="none" stroke="#CBD5E1" />, <Path key="fr" d="M5 21.4 L11 16 L17 16 L19 21.4" stroke={c} strokeWidth={1.3} fill="none" />, <G key="rd" transform="translate(11 18)">{body('#1E293B', i)}</G>]
        : [<G key="b" transform="translate(12 24)">{[...body(c, i), ...legs(0, i), ...(ctx.mood !== 'clear' && !ctx.snow && i % 2 ? [<Path key="um" d="M-9 -20 q9 -9 18 0Z" fill={['#EF4444', '#3B82F6', '#FACC15'][i % 3]} />] : [])]}</G>];
      walkers.push(<Drift key={`wk${i}`} on={on && fps > 0} y={y0} width={24} height={28} from={dir > 0 ? -30 : w + 6} to={dir > 0 ? w + 6 : -30} dur={(ctx.storm ? 9 : bike ? 14 : 26 + i * 4) * 1000} phase={(i * 0.29) % 1} bob={bike ? 0 : 1} pointerEvents="none"><G transform={dir < 0 ? 'translate(24 0) scale(-1 1)' : undefined}>{fig}</G></Drift>);
    }
  }
  return <View style={{ width: w, height, overflow: 'hidden' }}>{deck}{walkers}<Svg width={w} height={height} style={{ position: 'absolute', left: 0, top: 0 }}>{els}</Svg></View>;
}, sameLook);
