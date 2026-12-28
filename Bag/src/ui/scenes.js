// 2.7: the small moving pictures inside cards. Pools for the split, a tide
// post for a part's months, sea walls for budgets, jars that fill, the
// debt bridge, the balloon, the spending city and the subscription orbits.
// Each moves only while its screen is showing, and rests with Reduce motion.
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { useTheme, F, T } from './kit';
import { alpha } from '../lib/look';
import { useAlive, useShown } from './live';

const native = Platform.OS !== 'web';

export function useMoving() {
  const alive = useAlive();
  const shown = useShown();
  return alive && shown !== 0;
}

// 0 → 1 forever (or there and back), only while on.
export function useLoop(on, ms, { swing = false, delay = 0 } = {}) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!on) { v.stopAnimation(); return undefined; }
    const ease = swing ? Easing.inOut(Easing.sin) : Easing.linear;
    const anim = swing
      ? Animated.loop(Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: ms, delay, easing: ease, useNativeDriver: native }),
        Animated.timing(v, { toValue: 0, duration: ms, easing: ease, useNativeDriver: native }),
      ]))
      : Animated.loop(Animated.timing(v, { toValue: 1, duration: ms, delay, easing: ease, useNativeDriver: native }));
    if (!swing) v.setValue(0);
    anim.start();
    return () => anim.stop();
  }, [on]);
  return v;
}

// A level that eases to its value when it changes or the screen comes back.
export function useLevel(target, ms = 1100) {
  const shown = useShown();
  const alive = useAlive();
  const v = useRef(new Animated.Value(alive ? 0 : target)).current;
  useEffect(() => {
    if (!alive) { v.setValue(target); return; }
    // Not on screen yet: jump straight to the right level, so it's never left at 0.
    if (shown === 0) { v.setValue(target); return; }
    Animated.timing(v, { toValue: target, duration: ms, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [target, shown, alive]);
  return v;
}

// Water inside a box: a wave that rolls across, filled to `level` (0..1).
// The box clips it; put this inside a View with overflow hidden.
export function Water({ level, color, height, width, on, waveH = 5, ms = 3800, opacity = 0.62, edge }) {
  const roll = useLoop(on, ms);
  const lv = useLevel(Math.max(0, Math.min(1, level)));
  const top = lv.interpolate({ inputRange: [0, 1], outputRange: [height + waveH, 0] });
  const W2 = width * 2;
  const d = `M0 ${waveH} Q${W2 / 8} 0 ${W2 / 4} ${waveH} T${W2 / 2} ${waveH} T${(W2 * 3) / 4} ${waveH} T${W2} ${waveH} V${height + waveH * 2} H0 Z`;
  // The level is driven from JS and the roll natively, so each gets its own
  // view (Android can't mix the two on one view).
  return (
    <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, top: -waveH, width: W2, height: height + waveH * 2, transform: [{ translateY: top }] }}>
      <Animated.View style={{ width: W2, height: height + waveH * 2, transform: [{ translateX: roll.interpolate({ inputRange: [0, 1], outputRange: [0, -width] }) }] }}>
        <Svg width={W2} height={height + waveH * 2}>
          <Path d={d} fill={color} fillOpacity={opacity} />
          {edge ? <Path d={`M0 ${waveH} Q${W2 / 8} 0 ${W2 / 4} ${waveH} T${W2 / 2} ${waveH} T${(W2 * 3) / 4} ${waveH} T${W2} ${waveH}`} stroke={edge} strokeWidth={1.4} fill="none" /> : null}
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}

/* ------------------------------ Split pools ------------------------------ */

// One part of the split as a pool: water up to what you spent (or saved),
// a dashed line at your aim, a buoy riding the surface.
export function Pool({ level, aim, color, label, size = 92, warn, party }) {
  const th = useTheme();
  const on = useMoving();
  const bob = useLoop(on, 1400, { swing: true });
  // Over budget always reads as above the aim line, whatever the rounding.
  const raw = Math.max(0, Math.min(0.97, level));
  const lv = warn && raw <= aim ? Math.min(0.97, aim + 0.06) : raw;
  const h = size;
  return (
    <View style={{ width: '100%', height: h, borderRadius: 18, overflow: 'hidden', backgroundColor: th.mode === 'dark' ? 'rgba(5,11,26,0.85)' : alpha(th.ink, 0.05), borderWidth: 1, borderColor: th.line }}>
      <Water level={lv} color={warn ? th.out : color} height={h} width={200} on={on} />
      <View style={{ position: 'absolute', left: 0, right: 0, top: h * (1 - Math.min(1, aim)), borderTopWidth: 1.2, borderStyle: 'dashed', borderColor: alpha(th.ink, 0.65) }} />
      <Animated.View style={{ position: 'absolute', right: 14, top: h * (1 - lv) - 12, transform: [{ translateY: bob.interpolate({ inputRange: [0, 1], outputRange: [0, -2] }) }] }}>
        <Svg width={10} height={12}><Path d="M2 11H8L7 5H3Z" fill="#E9878F" /><Circle cx={5} cy={3} r={1.6} fill="#FFE3A6" /></Svg>
      </Animated.View>
      {/* 2.8: over budget, a swimmer goes under with one hand up; saved past the aim, a yacht party. */}
      {warn ? (
        <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 14, top: h * (1 - lv) - 10, transform: [{ translateY: bob.interpolate({ inputRange: [0, 1], outputRange: [0, 3] }) }] }}>
          <Svg width={22} height={30}><Path d="M11 2 L12 12" stroke="#F4C7A1" strokeWidth={2.2} strokeLinecap="round" /><Circle cx={11} cy={16} r={4.2} fill="#F4C7A1" opacity={0.75} /><Circle cx={17} cy={9} r={1.4} fill="none" stroke="#E0F2FE" strokeWidth={0.8} /><Circle cx={19} cy={4} r={1} fill="none" stroke="#E0F2FE" strokeWidth={0.7} /></Svg>
        </Animated.View>
      ) : null}
      {party ? (
        <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 8, top: h * (1 - lv) - 22, transform: [{ translateY: bob.interpolate({ inputRange: [0, 1], outputRange: [0, -2] }) }] }}>
          <Svg width={44} height={26}><Path d="M4 18 L40 18 L35 24 L9 24Z" fill="#F8FAFC" /><Rect x={21} y={2} width={1.2} height={16} fill="#E2E8F0" /><Path d="M22.2 2 L34 15 L22.2 16Z" fill="#FDE68A" /><Circle cx={13} cy={14} r={2} fill="#F472B6" /><Circle cx={29} cy={13} r={2} fill="#60A5FA" /><Circle cx={8} cy={6} r={1} fill="#FDE047" /><Circle cx={38} cy={4} r={1} fill="#34D399" /><Circle cx={30} cy={2} r={0.9} fill="#F472B6" /></Svg>
        </Animated.View>
      ) : null}
      {label ? (
        <View style={{ position: 'absolute', left: 0, right: 0, top: Math.min(h - 26, Math.max(6, h * (1 - lv) + 6)), alignItems: 'center' }}>
          <T size={13} weight="semi" color="#FFFFFF" style={{ textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 4 }}>{label}</T>
        </View>
      ) : null}
    </View>
  );
}

/* ------------------------------ Tide post ------------------------------ */

// A post in the water: grey marks where earlier periods reached, a dashed
// aim line, and this period's water.
export function TidePost({ value, aim, marks = [], color, height = 170 }) {
  const th = useTheme();
  const on = useMoving();
  const top = Math.max(value, aim, ...marks.map((m) => m.v), 1) * 1.15;
  const yOf = (v) => height - 4 - (Math.max(0, v) / top) * (height - 10);
  return (
    <View style={{ width: 112, height }}>
      <View style={{ position: 'absolute', left: 44, top: 4, width: 24, height: height - 4, borderRadius: 7, backgroundColor: th.mode === 'dark' ? '#2A3A60' : alpha(th.ink, 0.12), overflow: 'hidden' }}>
        <Water level={value / top} color={color} height={height - 4} width={24} on={on} waveH={3} ms={2600} opacity={0.75} />
      </View>
      <Svg width={112} height={height} style={{ position: 'absolute' }}>
        <Line x1={32} x2={80} y1={yOf(aim)} y2={yOf(aim)} stroke={th.ink} strokeOpacity={0.75} strokeDasharray="3 3" />
        <SvgText x={84} y={yOf(aim) + 4} fontSize={10.5} fill={th.muted} fontFamily={F.medium}>aim</SvgText>
        {marks.map((m, i) => (
          <G key={i}>
            <Line x1={44} x2={68} y1={yOf(m.v)} y2={yOf(m.v)} stroke={th.faint} strokeWidth={2} />
            <SvgText x={i % 2 ? 72 : 40} y={yOf(m.v) + 4} fontSize={10} fill={th.faint} fontFamily={F.regular} textAnchor={i % 2 ? 'start' : 'end'}>{m.label}</SvgText>
          </G>
        ))}
      </Svg>
    </View>
  );
}

/* ------------------------------ Sea wall ------------------------------ */

// A budget as water behind a sea wall: the wall is the limit. Bills still
// to come show as paler water. Over the limit, pink water spills past.
export function SeaWall({ spent, limit, planned = 0, color }) {
  const th = useTheme();
  const on = useMoving();
  const drip = useLoop(on, 1600);
  const [w, setW] = useState(0);
  const over = spent > limit;
  const k = limit > 0 ? Math.min(1, spent / limit) : 0;
  const kp = limit > 0 ? Math.min(1 - k, planned / limit) : 0;
  const lv = useLevel(k);
  const wall = 9;
  const inner = Math.max(0, w - wall - 18);
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height: 30, marginTop: 8 }}>
      {w ? (
        <>
          <View style={{ position: 'absolute', left: 0, top: 3, width: inner, height: 26, borderRadius: 9, backgroundColor: th.mode === 'dark' ? 'rgba(5,11,26,0.85)' : alpha(th.ink, 0.06), overflow: 'hidden' }}>
            <Animated.View style={{ position: 'absolute', left: 0, top: 4, bottom: 0, borderRadius: 7, width: lv.interpolate({ inputRange: [0, 1], outputRange: [0, inner] }), backgroundColor: alpha(over ? th.out : color, 0.65) }} />
            {kp > 0 ? <View style={{ position: 'absolute', left: inner * k, top: 0, bottom: 0, width: inner * kp, backgroundColor: alpha(color, 0.22) }} /> : null}
          </View>
          <View style={{ position: 'absolute', left: inner, top: 0, width: wall, height: 30, borderRadius: 3, backgroundColor: th.mode === 'dark' ? '#9AA8C4' : alpha(th.ink, 0.4) }} />
          {over ? [0, 1, 2].map((i) => (
            <Animated.View key={i} style={{ position: 'absolute', left: inner + wall + 3 + i * 4, top: 6 + i * 5, width: 4, height: 4, borderRadius: 2, backgroundColor: th.out, opacity: drip.interpolate({ inputRange: [0, 0.3 + i * 0.2, 1], outputRange: [0, 1, 0] }), transform: [{ translateY: drip.interpolate({ inputRange: [0, 1], outputRange: [-3, 8] }) }] }} />
          )) : null}
        </>
      ) : null}
    </View>
  );
}

/* ------------------------------ Jar ------------------------------ */

// A jar that fills to pct, gold when full.
export function JarScene({ pct, width = 76, height = 96, label }) {
  const th = useTheme();
  const on = useMoving();
  const full = pct >= 1;
  return (
    <View style={{ width, height }}>
      <View style={{ position: 'absolute', left: width * 0.13, top: height * 0.1, width: width * 0.74, height: height * 0.86, borderTopLeftRadius: 14, borderTopRightRadius: 14, borderBottomLeftRadius: 16, borderBottomRightRadius: 16, overflow: 'hidden', backgroundColor: th.mode === 'dark' ? 'rgba(5,11,26,0.85)' : alpha(th.ink, 0.06), borderWidth: 1.5, borderColor: full ? th.gold : alpha(th.ink, 0.3) }}>
        <Water level={Math.min(1, pct) * 0.92} color={th.gold} height={height * 0.86} width={width * 0.74} on={on} waveH={3.5} ms={3000} opacity={full ? 0.85 : 0.6} />
      </View>
      <View style={{ position: 'absolute', left: width * 0.28, top: 0, width: width * 0.44, height: height * 0.1, borderRadius: 3, backgroundColor: alpha(th.ink, 0.35) }} />
      {label ? <View style={{ position: 'absolute', left: 0, right: 0, top: height * 0.45, alignItems: 'center' }}><T size={12} weight="semi" color={full ? '#2A1A0A' : '#FFFFFF'} style={full ? null : { textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 4 }}>{label}</T></View> : null}
    </View>
  );
}

/* ------------------------------ Climb ------------------------------ */

// A goal as a climb: the path to the flag, your dot as far up as you are.
export function Climb({ pct, title, sub }) {
  const th = useTheme();
  const on = useMoving();
  const bob = useLoop(on, 1100, { swing: true });
  const flag = useLoop(on, 900, { swing: true });
  const [w, setW] = useState(0);
  const H = 130;
  const p = Math.max(0, Math.min(1, pct));
  const sx = (x) => (x / 358) * w;
  const px = 20 + p * 242;
  const py = 124 - Math.pow(p, 1.15) * 102;
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height: H }}>
      {w ? (
        <>
          <Svg width={w} height={H} viewBox={`0 0 358 ${H}`} preserveAspectRatio="none">
            <Defs><LinearGradient id="clM" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={th.mode === 'dark' ? '#2E4070' : '#B8C6E0'} /><Stop offset="1" stopColor={th.mode === 'dark' ? '#18264A' : '#DCE4F2'} /></LinearGradient></Defs>
            <Path d="M0 130L80 74 120 92 190 40 262 18 330 66 358 58V130Z" fill="url(#clM)" />
            <Path d="M242 28L262 18 278 30 266 28 256 33Z" fill="#E6EEF8" opacity={0.85} />
            <Path d="M20 124C70 112 110 102 150 82S230 42 262 18" fill="none" stroke={th.faint} strokeWidth={1.5} strokeDasharray="4 5" />
            <Path d={`M20 124Q${(20 + px) / 2} ${124 - (124 - py) * 0.3} ${px} ${py}`} fill="none" stroke={th.gold} strokeWidth={3} strokeLinecap="round" />
            <Line x1={262} y1={18} x2={262} y2={2} stroke={th.ink} strokeWidth={1.5} />
          </Svg>
          <Animated.View style={{ position: 'absolute', left: sx(262), top: 0, transform: [{ skewY: flag.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-10deg'] }) }] }}>
            <Svg width={18} height={12}><Path d="M0 2L16 6 0 11Z" fill={th.in} /></Svg>
          </Animated.View>
          <Animated.View style={{ position: 'absolute', left: sx(px) - 10, top: py - 10, transform: [{ translateY: bob.interpolate({ inputRange: [0, 1], outputRange: [0, -3] }) }] }}>
            <Svg width={20} height={20}><Circle cx={10} cy={10} r={9} fill={th.gold} opacity={0.2} /><Circle cx={10} cy={10} r={5.5} fill={th.gold} /></Svg>
          </Animated.View>
          <View style={{ position: 'absolute', left: 12, top: 8 }}>
            <T size={14} weight="semi">{title}</T>
            {sub ? <T size={12.5} color={th.muted}>{sub}</T> : null}
          </View>
        </>
      ) : null}
    </View>
  );
}

/* ------------------------------ Bridge ------------------------------ */

// A debt as a bridge: one span for each part paid back. A car drives out
// to the gap and back.
export function Bridge({ paid, total, title, sub }) {
  const th = useTheme();
  const on = useMoving();
  const car = useLoop(on, 4500, { swing: true });
  const [w, setW] = useState(0);
  const spans = 5;
  const done = total > 0 ? Math.max(0, Math.min(spans, Math.round((paid / total) * spans))) : 0;
  const H = 104;
  const left = 30;
  const right = w - 30;
  const sw = (right - left) / spans;
  const reach = Math.max(left, left + sw * done - 22);
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height: H }}>
      {w ? (
        <>
          <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 34, overflow: 'hidden' }}>
            <Water level={0.8} color={th.mode === 'dark' ? '#1E4A7A' : '#9DB8E0'} height={34} width={w} on={on} waveH={3} ms={5200} opacity={0.6} />
          </View>
          <Svg width={w} height={H} style={{ position: 'absolute' }}>
            <Rect x={0} y={60} width={30} height={44} rx={2} fill={th.mode === 'dark' ? '#2E3E66' : alpha(th.ink, 0.25)} />
            <Rect x={w - 30} y={60} width={30} height={44} rx={2} fill={th.mode === 'dark' ? '#2E3E66' : alpha(th.ink, 0.25)} />
            {Array.from({ length: spans }, (_, i) => (
              <Rect key={i} x={left + i * sw + 1} y={60} width={sw - 2} height={7} rx={2} fill={i < done ? th.lineA || '#8CB8FF' : 'none'} stroke={i < done ? 'none' : th.faint} strokeDasharray="3 3" />
            ))}
          </Svg>
          <Animated.View style={{ position: 'absolute', top: 51, left: 0, transform: [{ translateX: car.interpolate({ inputRange: [0, 1], outputRange: [6, reach] }) }] }}>
            <Svg width={20} height={10}><Rect x={0} y={0} width={20} height={9} rx={3.5} fill={th.gold} /></Svg>
          </Animated.View>
          <View style={{ position: 'absolute', left: 12, top: 6 }}>
            <T size={14} weight="semi">{title}</T>
            {sub ? <T size={12.5} color={th.muted}>{sub}</T> : null}
          </View>
        </>
      ) : null}
    </View>
  );
}

/* ------------------------------ Balloon ------------------------------ */

// What you kept, as a balloon over the line where you broke even. Your
// biggest spends hang below it as sandbags; dashed lines mark other periods.
export function BalloonScene({ kept, others = [], bags = [], money }) {
  const th = useTheme();
  const on = useMoving();
  const bob = useLoop(on, 3500, { swing: true });
  const [w, setW] = useState(0);
  const H = 236;
  const ground = 196;
  const span = Math.max(1, ...others.map((o) => Math.abs(o.v)), Math.abs(kept)) * 1.15;
  // The basket sits at what you kept: high up for a good month, on the
  // ground at 0, sunk below it when you overspent.
  const yOf = (v) => ground - (v / span) * (ground - 104);
  const by = Math.max(100, Math.min(ground + 22, yOf(kept)));
  const ty = useLevel(by - 94, 1200);
  const dark = th.mode === 'dark';
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height: H, overflow: 'hidden', borderRadius: 18 }}>
      {w ? (
        <>
          <Svg width={w} height={H} style={{ position: 'absolute' }}>
            <Defs><LinearGradient id="blS" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={dark ? '#2A2A5A' : '#E8E0F4'} stopOpacity={0.6} /><Stop offset="0.75" stopColor={dark ? '#7A4A6A' : '#F4D8D0'} stopOpacity={0.55} /><Stop offset="1" stopColor={dark ? '#C9796B' : '#F2C0A8'} stopOpacity={0.6} /></LinearGradient></Defs>
            <Rect width={w} height={H} fill="url(#blS)" />
            <Path d={`M0 ${ground + 12}Q${w / 4} ${ground - 4} ${w / 2} ${ground + 6}T${w} ${ground}V${H}H0Z`} fill={dark ? '#3A2440' : '#D8C0C8'} opacity={0.85} />
            <Line x1={0} x2={w} y1={ground} y2={ground} stroke={th.in} strokeOpacity={0.6} />
            <SvgText x={10} y={ground - 6} fontSize={11} fill={th.muted} fontFamily={F.regular}>0 · broke even</SvgText>
            {others.map((o, i) => (
              <G key={i}>
                <Line x1={w * 0.62} x2={w} y1={yOf(o.v)} y2={yOf(o.v)} stroke={th.ink} strokeOpacity={0.35} strokeDasharray="4 5" />
                <SvgText x={w - 8} y={yOf(o.v) - 5} fontSize={11} fill={th.muted} textAnchor="end" fontFamily={F.medium}>{o.label}</SvgText>
              </G>
            ))}
          </Svg>
          <Animated.View style={{ position: 'absolute', left: w / 2 - 42, top: 0, width: 84, height: 182, transform: [{ translateY: ty }] }}>
          <Animated.View style={{ width: 84, height: 182, transform: [{ translateY: bob.interpolate({ inputRange: [0, 1], outputRange: [0, -5] }) }] }}>
            <Svg width={84} height={182} viewBox="0 0 120 260">
              <Defs><LinearGradient id="blB" x1="0" y1="0" x2="1" y2="0"><Stop offset="0" stopColor="#3D63E0" /><Stop offset="0.5" stopColor="#8CB2F4" /><Stop offset="1" stopColor="#3D63E0" /></LinearGradient></Defs>
              <Path d="M60 2c-38 0-58 28-58 56 0 28 26 48 44 66h28c18-18 44-38 44-66 0-28-20-56-58-56z" fill="url(#blB)" />
              <Path d="M47 124l-3 14M73 124l3 14" stroke="#C3CEDF" />
              <Rect x={44} y={138} width={32} height={18} rx={4} fill="#6B4E2E" />
              {bags.slice(0, 2).map((b, i) => (
                <G key={i}>
                  <Line x1={i ? 72 : 48} y1={156} x2={i ? 82 : 38} y2={i ? 200 : 184} stroke="#C3CEDF" opacity={0.6} />
                  <Rect x={i ? 66 : 22} y={i ? 198 : 182} width={32} height={20} rx={6} fill="#C9A06A" />
                  <SvgText x={i ? 82 : 38} y={i ? 212 : 196} fontSize={9.5} fill="#2A1A0A" textAnchor="middle" fontFamily={F.semi}>{b}</SvgText>
                </G>
              ))}
            </Svg>
          </Animated.View>
          </Animated.View>
        </>
      ) : null}
    </View>
  );
}

/* ------------------------------ City ------------------------------ */

// Spending as a city: a building for each day, as tall as that day's
// spending, a lit window for each spend. Days over your average are pink,
// today is bright blue, bills still to come are dashed outlines. Cars drive
// along the waterfront; today's spends are parked by today's building.
export function CityScene({ days, avg, onDay, money }) {
  const th = useTheme();
  const on = useMoving();
  const carA = useLoop(on, 11000);
  const carB = useLoop(on, 17000);
  const [w, setW] = useState(0);
  const H = 250;
  const base = 186;
  const max = Math.max(1, ...days.map((d) => d.v), avg);
  const n = days.length || 1;
  const gap = n > 14 ? 2 : 6;
  const bw = Math.max(4, (w - 8 - gap * (n - 1)) / n);
  const dark = th.mode === 'dark';
  const ay = base - (avg / max) * 150;
  const today = days.findIndex((d) => d.today);
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height: H, borderRadius: 18, overflow: 'hidden' }}>
      {w ? (
        <>
          <Svg width={w} height={H} style={{ position: 'absolute' }}>
            <Defs>
              <LinearGradient id="cyS" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={dark ? '#0A1636' : '#E4EAF6'} stopOpacity={0.6} /><Stop offset="1" stopColor={dark ? '#22224A' : '#D4DAEE'} stopOpacity={0.6} /></LinearGradient>
              <LinearGradient id="cyN" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#9AB0E2" /><Stop offset="1" stopColor="#5E76B0" /></LinearGradient>
              <LinearGradient id="cyO" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#F4A9B0" /><Stop offset="1" stopColor="#C96A74" /></LinearGradient>
              <LinearGradient id="cyT" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#B9D3FF" /><Stop offset="1" stopColor="#6E9BF0" /></LinearGradient>
              <LinearGradient id="cyW" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={dark ? '#1A2E64' : '#B8C8E8'} /><Stop offset="1" stopColor={dark ? '#050B1A' : '#E8EEF8'} /></LinearGradient>
            </Defs>
            <Rect width={w} height={base} fill="url(#cyS)" />
            <Rect y={base + 8} width={w} height={H - base} fill="url(#cyW)" />
            {days.map((d, i) => {
              const x = 4 + i * (bw + gap);
              const h = d.v ? Math.max(8, (d.v / max) * 150) : 3;
              const y = base - h;
              const fill = d.future ? 'none' : d.v > avg ? 'url(#cyO)' : d.today ? 'url(#cyT)' : 'url(#cyN)';
              const wins = [];
              if (!d.future && h > 16 && bw >= 9) {
                const cols = bw > 18 ? 2 : 1;
                let k = 0;
                for (let r = 0; r * 10 + 14 < h && k < Math.max(2, d.n * cols); r += 1) for (let c = 0; c < cols; c += 1, k += 1) wins.push(<Rect key={`w${r}${c}`} x={x + (cols === 2 ? 4 + c * (bw / 2) : bw / 2 - 2.5)} y={y + 6 + r * 10} width={5} height={5} rx={1.2} fill="#FFE3A6" opacity={0.85} />);
              }
              return (
                <G key={d.date} onPress={() => onDay && onDay(d)}>
                  <Rect x={x} y={y} width={bw} height={h} rx={3} fill={fill} stroke={d.future ? th.faint : 'none'} strokeDasharray="3 3" />
                  {wins}
                  {!d.future && d.v ? <Rect x={x} y={base + 12} width={bw} height={Math.min(h, 40) * 0.5} rx={2} fill={d.v > avg ? '#F4A9B0' : '#9AB0E2'} opacity={0.15} /> : null}
                  {d.v && n <= 14 ? <SvgText x={x + bw / 2} y={y - 5} fontSize={10.5} fill={d.future ? th.faint : d.v > avg ? th.out : th.ink} textAnchor="middle" fontFamily={F.semi}>{money(d.v, { decimals: 0 })}</SvgText> : null}
                  {n <= 14 || i % 5 === 0 || d.today ? <SvgText x={x + bw / 2} y={H - 6} fontSize={10} fill={d.today ? th.ink : th.faint} textAnchor="middle" fontFamily={d.today ? F.semi : F.regular}>{d.label}</SvgText> : null}
                </G>
              );
            })}
            <Line x1={0} x2={w} y1={ay} y2={ay} stroke={th.ink} strokeOpacity={0.5} strokeDasharray="3 4" />
            <SvgText x={w - 6} y={ay - 5} fontSize={10.5} fill={th.muted} textAnchor="end" fontFamily={F.medium}>{`avg ${money(avg, { decimals: 0 })}`}</SvgText>
            <Rect y={base} width={w} height={8} fill={dark ? '#141B33' : '#C8D0E0'} />
            {today >= 0 ? Array.from({ length: Math.min(4, days[today].n) }, (_, c) => (
              <Rect key={`p${c}`} x={4 + today * (bw + gap) + c * 9 - 2} y={base + 1.5} width={8} height={4.5} rx={2} fill="#B9D3FF" />
            )) : null}
          </Svg>
          <Animated.View style={{ position: 'absolute', top: base + 2, left: 0, transform: [{ translateX: carA.interpolate({ inputRange: [0, 1], outputRange: [-30, w + 10] }) }] }}>
            <Svg width={16} height={5}><Rect width={16} height={5} rx={2.5} fill="#C3CEDF" /></Svg>
          </Animated.View>
          <Animated.View style={{ position: 'absolute', top: base + 2, left: 0, transform: [{ translateX: carB.interpolate({ inputRange: [0, 1], outputRange: [w + 10, -30] }) }] }}>
            <Svg width={16} height={5}><Rect width={16} height={5} rx={2.5} fill="#E9878F" /></Svg>
          </Animated.View>
        </>
      ) : null}
    </View>
  );
}

/* ------------------------------ Orbits ------------------------------ */

// Subscriptions as moons on orbits round what they cost a year. Bigger
// yearly cost, wider orbit. A trial about to charge pulses red.
export function Orbits({ items, centre, sub }) {
  const th = useTheme();
  const on = useMoving();
  const [w, setW] = useState(0);
  const H = 200;
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height: H }}>
      {w ? (
        <>
          <Svg width={w} height={H} style={{ position: 'absolute' }}>
            {items.map((it, i) => <Circle key={i} cx={w / 2} cy={H / 2} r={34 + i * (60 / Math.max(1, items.length))} fill="none" stroke={it.color} strokeOpacity={0.28} strokeDasharray={it.trial ? '5 3' : '2 4'} />)}
            <Circle cx={w / 2} cy={H / 2} r={26} fill="#4F7BFF" />
          </Svg>
          {items.map((it, i) => <Moon key={i} on={on} r={34 + i * (60 / Math.max(1, items.length))} cx={w / 2} cy={H / 2} ms={(12 + i * 6) * 1000} color={it.color} size={it.size} trial={it.trial} offset={i * 0.27} />)}
          <View style={{ position: 'absolute', left: 0, right: 0, top: H / 2 - 16, alignItems: 'center' }}>
            <T size={13} weight="semi" color="#FFFFFF">{centre}</T>
            <T size={9.5} color="#E2E8F0">{sub}</T>
          </View>
        </>
      ) : null}
    </View>
  );
}

function Moon({ on, r, cx, cy, ms, color, size, trial, offset }) {
  const t = useLoop(on, ms);
  const pulse = useLoop(on && trial, 1100, { swing: true });
  const rot = t.interpolate({ inputRange: [0, 1], outputRange: [`${offset * 360}deg`, `${offset * 360 + 360}deg`] });
  return (
    <Animated.View pointerEvents="none" style={{ position: 'absolute', left: cx - r, top: cy - r, width: r * 2, height: r * 2, transform: [{ rotate: rot }] }}>
      {trial ? <Animated.View style={{ position: 'absolute', left: r * 2 - 11, top: r - 11, width: 22, height: 22, borderRadius: 11, backgroundColor: '#FF5A6A', opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.15, 0.7] }) }} /> : null}
      <View style={{ position: 'absolute', left: r * 2 - size / 2, top: r - size / 2, width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />
    </Animated.View>
  );
}

/* ------------------------------ Campfire and stars ------------------------------ */

// The no-wants streak as a campfire: embers at 0, a bigger fire each day.
export function Campfire({ days = 0 }) {
  const on = useMoving();
  const f = useLoop(on, 800, { swing: true });
  const k = Math.min(1, days / 10);
  const s = 0.45 + k * 0.55;
  return (
    <View style={{ width: 56, height: 56 }}>
      <Svg width={56} height={56} style={{ position: 'absolute' }}><Path d="M14 50h28M18 46l20 6M38 46l-20 6" stroke="#6B4E2E" strokeWidth={4} strokeLinecap="round" /></Svg>
      {days > 0 ? (
        <Animated.View style={{ position: 'absolute', left: 28 - 12 * s, top: 46 - 34 * s, width: 24 * s, height: 34 * s, transform: [{ scaleY: f.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1.08] }) }] }}>
          <Svg width="100%" height="100%" viewBox="0 0 24 34"><Path d="M12 0c6 9 12 14 12 21a12 12 0 0 1-24 0c0-7 6-12 12-21z" fill="#F2A66A" /><Path d="M12 12c3 5 6 7 6 11a6 6 0 0 1-12 0c0-4 3-6 6-11z" fill="#FFE3A6" /></Svg>
        </Animated.View>
      ) : (
        <Animated.View style={{ position: 'absolute', left: 20, top: 38, opacity: f.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }}>
          <Svg width={16} height={8}><Circle cx={4} cy={4} r={2} fill="#FFB36B" /><Circle cx={11} cy={4} r={1.6} fill="#FFB36B" /></Svg>
        </Animated.View>
      )}
    </View>
  );
}
