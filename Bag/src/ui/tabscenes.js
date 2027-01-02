// 2.8: a scene at the top of Records, Upcoming and Reports, in the same
// harbour-world style as Home. The picture is drawn once; only a few small
// pieces move, and the phone moves those by itself. It shows only real
// figures, and anything you tap says what it means in a small bubble.
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';
import { useAlive, useShown } from './live';
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { T } from './kit';
import { Drift, RainSheet, Toru, mix, placeOf, skyAt, skyHour, sunTimes } from './harbour';
import { Sway, Swing, Twinkle } from './motion';

// How fast a scene may move: still with Reduce motion, Moving worlds off or
// Activity: Low; and nothing runs while the tab is off screen.
export function useSceneRun(data) {
  const { width } = useWindowDimensions();
  const alive = useAlive();
  const shown = useShown();
  const act = ['low', 'mid', 'high'].includes(data.activity) ? data.activity : 'mid';
  const fps = data.reduceMotion || data.worlds === false || act === 'low' ? 0 : act === 'high' ? 10 : 6;
  return { w: width, fps, on: alive && shown !== 0 };
}

// The sky now, where the phone is. Updates once a minute.
export function useSky(now) {
  const place = useMemo(() => placeOf(), []);
  const [clock, setClock] = useState(() => new Date());
  useEffect(() => { const id = setInterval(() => setClock(new Date()), 60000); return () => clearInterval(id); }, []);
  const hour = clock.getHours() + clock.getMinutes() / 60;
  const sun = useMemo(() => sunTimes(place, now), [place, now]);
  const S = skyAt(skyHour(hour, sun));
  return { hour, sun, S, night: 1 - Math.min(1, S.L * 1.6), place };
}

// A scene box with its own tap bubble.
function Box({ w, height, children, tip, setTip }) {
  useEffect(() => { if (!tip) return undefined; const id = setTimeout(() => setTip(null), 3000); return () => clearTimeout(id); }, [tip]);
  return (
    <View style={{ width: w, height, overflow: 'hidden' }}>
      {children}
      {tip ? (
        <Pressable onPress={() => setTip(null)} accessibilityRole="button" accessibilityLabel={`${tip[0]}. ${tip[1]}`} style={{ position: 'absolute', left: 12, right: 12, top: 8, backgroundColor: '#FFFDF5', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 }}>
          <T size={13} weight="semi" color="#0F172A">{tip[0]}</T>
          {tip[1] ? <T size={12} color="#334155" style={{ marginTop: 1 }}>{tip[1]}</T> : null}
        </Pressable>
      ) : null}
    </View>
  );
}

const skyDefs = (id, S, tint) => (
  <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
    <Stop offset="0" stopColor={tint ? mix(S.a, tint, 0.35) : S.a} />
    <Stop offset="0.65" stopColor={tint ? mix(S.b, tint, 0.3) : S.b} />
    <Stop offset="1" stopColor={tint ? mix(S.c, tint, 0.25) : S.c} />
  </LinearGradient>
);

/* ------------------------------ Records: the jungle river ------------------------------ */

// Kiri the monkey swings over the river; the canoe carries today's records.
// On a bad week a croc swims in and the river goes murky.
export const JungleScene = React.memo(function JungleScene({ w, height = 150, fps, on, now, canoe = [], todayWords, bad, badWords, streakWords }) {
  const go = on && fps > 0;
  const movers = [];
  const { S, night } = useSky(now);
  const [tip, setTip] = useState(null);
  const tap = (a, b) => setTip([a, b]);
  const L = S.L;
  const river = height - 40;
  const els = [];
  els.push(<Rect key="sky" width={w} height={height} fill="url(#jSky)" />);
  if (night > 0.2) for (let k = 0; k < 18; k += 1) els.push(<Circle key={`st${k}`} cx={(k * 71) % w} cy={(k * 23) % 50} r={0.8} fill="#fff" opacity={night * 0.6} />);
  // far canopy, then the waterfall
  els.push(<Path key="can1" d={`M0 ${river - 30} Q${w * 0.15} ${river - 64} ${w * 0.3} ${river - 40} Q${w * 0.45} ${river - 74} ${w * 0.62} ${river - 44} Q${w * 0.8} ${river - 70} ${w} ${river - 40} V${river} H0Z`} fill={mix('#0E2A1C', '#2F7A4A', L)} />);
  const wx = w * 0.78;
  els.push(<Rect key="rock" x={wx - 16} y={river - 50} width={32} height={50} rx={6} fill={mix('#1F2933', '#52606D', L)} />);
  for (let k = 0; k < 4; k += 1) els.push(<Line key={`wf${k}`} x1={wx - 9 + k * 6} y1={river - 46 + ((k * 9) % 10)} x2={wx - 9 + k * 6} y2={river} stroke="#DBEAFE" strokeWidth={2} opacity={0.6} />);
  movers.push(<Twinkle key="wf" on={go} x={wx - 10} y={river - 46} width={22} height={46} dur={1600} from={0} to={0.8}>{[0, 1, 2].map((k) => <Line key={k} x1={4 + k * 6} y1={4 + k * 9} x2={4 + k * 6} y2={22 + k * 9} stroke="#FFFFFF" strokeWidth={1.6} />)}</Twinkle>);
  els.push(<G key="wfT" onPress={() => tap('Waterfall', streakWords || 'Keeps running while you log every day')}><Rect x={wx - 18} y={river - 52} width={36} height={52} fill="#000" fillOpacity={0.001} /></G>);
  // the river
  els.push(<Rect key="riv" x={0} y={river} width={w} height={40} fill={bad ? mix('#2D3A2E', '#5B6B4F', L) : mix('#0F3B4A', '#2E8BA8', L)} />);
  movers.push(<Drift key="rip" on={go} y={river + 4} width={w * 2} height={26} from={-w} to={0} dur={26000} pointerEvents="none">{Array.from({ length: 8 }, (_, k) => <Path key={k} d={`M${(k % 4) * (w / 4) + 12 + (k > 3 ? w : 0)} ${4 + (k % 3) * 8} q8 -2 16 0`} stroke="#E0F2FE" strokeWidth={0.8} fill="none" opacity={0.35} />)}</Drift>);
  // lily pads and a frog
  [[0.18, 1], [0.32, 0], [0.5, 1]].forEach(([fx], k) => els.push(<Ellipse key={`lp${k}`} cx={w * fx} cy={river + 14 + k * 3} rx={7} ry={2.6} fill="#16A34A" />));
  {
    const fx = w * 0.18;
    const fy = river + 11;
    els.push(<G key="frog" onPress={() => tap('Frog', 'Just here for the jungle')}><Ellipse cx={fx} cy={fy} rx={3.4} ry={2.4} fill="#22C55E" /><Circle cx={fx - 1.4} cy={fy - 2} r={0.8} fill="#111" /><Circle cx={fx + 1.4} cy={fy - 2} r={0.8} fill="#111" /></G>);
  }
  // palms either side
  [[10, 1], [w - 10, -1]].forEach(([px, d], k) => {
    els.push(<Path key={`pt${k}`} d={`M${px} ${height} Q${px + d * 8} ${river - 20} ${px + d * 4} ${river - 56}`} stroke="#5B3A1E" strokeWidth={4} fill="none" />);
    for (let f = 0; f < 5; f += 1) { const a = -1.2 + f * 0.6; els.push(<Path key={`pf${k}-${f}`} d={`M${px + d * 4} ${river - 56} q${Math.cos(a) * 18 * d} ${Math.sin(a) * 10 - 6} ${Math.cos(a) * 30 * d} ${Math.sin(a) * 18 + 4}`} stroke={mix('#14532D', '#22C55E', L)} strokeWidth={3} fill="none" strokeLinecap="round" />); }
  });
  // vines, and Kiri swinging on one
  for (let k = 0; k < 4; k += 1) { const vx = w * (0.22 + k * 0.17); els.push(<Path key={`vn${k}`} d={`M${vx} 0 q${Math.sin(k) * 4} 20 0 ${28 + (k % 2) * 14}`} stroke="#166534" strokeWidth={1.4} fill="none" />); }
  {
    const len = 52;
    movers.push(<Swing key="kiri" on={go} x={w * 0.45} y={0} length={len + 30} width={44} deg={26} dur={4200}><Line x1={0} y1={0} x2={0} y2={len} stroke="#166534" strokeWidth={1.4} /><G onPress={() => tap('Kiri · the Records monkey', todayWords)} transform={`translate(0 ${len})`}><Ellipse cy={7} rx={4.4} ry={5} fill="#7C4A1E" /><Circle cy={0} r={4} fill="#7C4A1E" /><Ellipse cy={1} rx={2.6} ry={2.2} fill="#E8C29A" /><Circle cx={-1.1} cy={-0.4} r={0.6} fill="#111" /><Circle cx={1.1} cy={-0.4} r={0.6} fill="#111" /><Path d="M3 9 q8 2 6 10" stroke="#7C4A1E" strokeWidth={1.4} fill="none" /><Rect x={-9} y={-6} width={18} height={20} fill="#000" fillOpacity={0.001} /></G></Swing>);
  }
  // parrots (not at night)
  if (night < 0.6) {
    movers.push(<Drift key="par" on={go} y={14} width={40} height={26} from={-40} to={w * 1.6} dur={26000} phase={0.3} bob={3}><G onPress={() => tap('Parrots', 'They fly over after the day\'s first record')}>{[0, 1].map((k) => <G key={k}><Ellipse cx={26 - k * 14} cy={10 + k * 7} rx={4} ry={2.2} fill={k ? '#22C55E' : '#EF4444'} /><Path d={`M${25 - k * 14} ${10 + k * 7} l-4 -5 M${27 - k * 14} ${10 + k * 7} l3 -5`} stroke={k ? '#FDE047' : '#3B82F6'} strokeWidth={1.4} /></G>)}</G></Drift>);
  }
  // the canoe: today's records, one emoji each
  {
    const cx = 30;
    const cy = 14;
    const shown = canoe.slice(0, 5);
    movers.push(<Drift key="canoe" on={go} y={river + 2} width={60} height={26} from={-62} to={w + 4} dur={42000} phase={0.42} bob={1}><G onPress={() => tap('Canoe · today\'s records', todayWords)}><Path d={`M${cx - 26} ${cy} Q${cx} ${cy + 8} ${cx + 26} ${cy} Z`} fill="#92400E" />{shown.map((e, i) => <SvgText key={i} x={cx - 18 + i * 9} y={cy - 1} fontSize={8}>{e}</SvgText>)}<Rect x={cx - 28} y={cy - 12} width={56} height={22} fill="#000" fillOpacity={0.001} /></G></Drift>);
  }
  // a croc on a bad week
  if (bad) {
    const cx = 20;
    movers.push(<Drift key="croc" on={go} y={river + 22} width={48} height={16} from={w} to={-50} dur={60000} phase={0.4}><G onPress={() => tap('Croc · a rough week', badWords)}><Path d={`M${cx - 18} 8 q18 -6 36 0 l6 -2 l-6 4Z`} fill="#3F6212" /><Circle cx={cx - 12} cy={5} r={1.4} fill="#FDE047" /><Circle cx={cx - 7} cy={5} r={1.4} fill="#FDE047" /></G></Drift>);
  }
  // fireflies at night
  if (night > 0.3) [0, 1].forEach((n) => movers.push(<Twinkle key={`ff${n}`} on={go} width={w} height={river} dur={3600 + n * 900} phase={n * 0.5} from={0.1} to={night}>{[0, 1, 2].map((k) => <Circle key={k} cx={((k * 2 + n) * 61 + 20) % w} cy={34 + (((k * 2 + n) * 29) % (river - 40))} r={1.4} fill="#FDE68A" />)}</Twinkle>));
  return (
    <Box w={w} height={height} tip={tip} setTip={setTip}>
      <Svg width={w} height={height}>
        <Defs>{skyDefs('jSky', S, '#14532D')}</Defs>
        {els}
      </Svg>
      {movers}
    </Box>
  );
});

/* ------------------------------ Upcoming: money weather ------------------------------ */

// One column per day. Sun when there's room, cloud when it's tight, rain on
// a bill day, a storm on any day below 0, and payday gets a rainbow.
export const WeatherScene = React.memo(function WeatherScene({ w, height = 150, fps, on, now, days = [], money }) {
  const go = on && fps > 0;
  const movers = [];
  const { S, night } = useSky(now);
  const [tip, setTip] = useState(null);
  const tap = (a, b) => setTip([a, b]);
  const L = S.L;
  const sea = height - 34;
  const els = [];
  els.push(<Rect key="sky" width={w} height={height} fill="url(#wSky)" />);
  els.push(<Path key="hills" d={`M0 ${sea - 6} Q${w * 0.2} ${sea - 26} ${w * 0.4} ${sea - 12} Q${w * 0.6} ${sea - 30} ${w * 0.8} ${sea - 14} Q${w * 0.9} ${sea - 20} ${w} ${sea - 10} V${sea} H0Z`} fill={mix('#1B2A55', '#5B88A8', L)} />);
  els.push(<Rect key="sea" x={0} y={sea} width={w} height={height - sea} fill={mix('#0E2350', '#3A7CB8', L)} />);
  movers.push(<Drift key="rip" on={go} y={sea + 4} width={w * 2} height={26} from={-w} to={0} dur={30000} pointerEvents="none">{Array.from({ length: 8 }, (_, k) => <Path key={k} d={`M${(k % 4) * (w / 4) + 12 + (k > 3 ? w : 0)} ${4 + (k % 3) * 8} q8 -2 16 0`} stroke="#E0F2FE" strokeWidth={0.8} fill="none" opacity={0.35} />)}</Drift>);
  const drops = [];
  const n = Math.max(1, days.length);
  const colW = w / n;
  days.forEach((d, i) => {
    const cx = colW * i + colW / 2;
    const cy = 42;
    const k = d.kind;
    const words = `${d.label}: ends at ${money(d.end)}${d.bills ? ` · ${d.bills}` : ''}${d.pay ? ` · ${d.pay}` : ''}`;
    if (k === 'pay') {
      [['#EF4444', 16], ['#F59E0B', 13], ['#22C55E', 10], ['#3B82F6', 7]].forEach(([c, r], j) => els.push(<Path key={`rb${i}-${j}`} d={`M${cx - r} ${cy + 8} A${r} ${r} 0 0 1 ${cx + r} ${cy + 8}`} stroke={c} strokeWidth={2} fill="none" opacity={0.85} />));
    }
    if (k === 'sun' || k === 'pay') {
      els.push(<Circle key={`su${i}`} cx={cx} cy={cy} r={8} fill="#FDE68A" />);
      for (let r = 0; r < 8; r += 1) { const a = (r / 8) * Math.PI * 2; els.push(<Line key={`sr${i}-${r}`} x1={cx + Math.cos(a) * 11} y1={cy + Math.sin(a) * 11} x2={cx + Math.cos(a) * 14} y2={cy + Math.sin(a) * 14} stroke="#FDE68A" strokeWidth={1.4} />); }
    } else {
      const col = k === 'storm' ? '#3B2F4A' : k === 'rain' ? '#64748B' : '#CBD5E1';
      els.push(<G key={`cl${i}`}><Ellipse cx={cx} cy={cy} rx={13} ry={7} fill={col} /><Ellipse cx={cx + 6} cy={cy - 5} rx={8} ry={6} fill={col} /></G>);
      if (k === 'rain' || k === 'storm') for (let r = 0; r < 5; r += 1) [0, 24].forEach((o) => drops.push(<Line key={`rn${i}-${r}-${o}`} x1={cx - 8 + r * 4} y1={((r * 7) % 20) + o} x2={cx - 9 + r * 4} y2={((r * 7) % 20) + 4 + o} stroke="#BFDBFE" strokeWidth={1} />));
      if (k === 'storm') movers.push(<Twinkle key={`lt${i}`} on={go} x={cx - 8} y={cy + 6} width={16} height={20} dur={5200} phase={(i * 0.3) % 1} flash><Path d="M8 0 l-4 9 l4 -1 l-3 8" stroke="#FDE047" strokeWidth={1.6} fill="none" /></Twinkle>);
    }
    els.push(<SvgText key={`dl${i}`} x={cx} y={sea - 10} fontSize={10} textAnchor="middle" fill={d.today ? '#FFFFFF' : '#E2E8F0'} fontWeight={d.today ? '700' : '500'}>{d.short}</SvgText>);
    if (k === 'storm') els.push(<Toru key={`to${i}`} x={cx} y={sea + 14} sad scale={0.9} />);
    els.push(<Rect key={`ht${i}`} x={colW * i} y={0} width={colW} height={sea} fill="#000" fillOpacity={0.001} onPress={() => tap(d.kind === 'storm' ? `⛈ ${d.label}` : d.kind === 'pay' ? `🌈 ${d.label}` : d.label, words)} />);
  });
  // one sheet of rain for every wet day, falling on a loop
  if (drops.length) movers.push(<View key="rain" pointerEvents="none" style={{ position: 'absolute', left: 0, top: 50, width: w, height: 24, overflow: 'hidden' }}><RainSheet on={go} w={w} h={24} dur={1100}>{drops}</RainSheet></View>);
  // Kai's boat waits under payday
  const payI = days.findIndex((d) => d.kind === 'pay');
  if (payI >= 0) {
    const tx = colW * payI + colW / 2;
    const bx = 0;
    const sy = 4;
    movers.push(<Sway key="kai" on={go} x={Math.max(34, Math.min(w - 34, tx - 14))} y={sea - 2} width={32} height={32} by={14} dur={21000} bob={0.8}><G onPress={() => tap('Kai · payday', days[payI].pay || 'Payday')}><Path d={`M${bx - 12} ${sy + 6} L${bx + 12} ${sy + 6} L${bx + 8} ${sy + 12} L${bx - 8} ${sy + 12}Z`} fill="#F59E0B" /><Rect x={bx - 0.6} y={sy - 10} width={1.2} height={16} fill="#E2E8F0" /><Path d={`M${bx + 0.6} ${sy - 10} L${bx + 10} ${sy + 2} L${bx + 0.6} ${sy + 4}Z`} fill="#F8FAFC" /></G></Sway>);
  }
  return (
    <Box w={w} height={height} tip={tip} setTip={setTip}>
      <Svg width={w} height={height}>
        <Defs>{skyDefs('wSky', S)}</Defs>
        {night > 0.2 ? Array.from({ length: 16 }, (_, k) => <Circle key={`s${k}`} cx={(k * 67) % w} cy={(k * 29) % 70} r={0.8} fill="#fff" opacity={night * 0.5} />) : null}
        {els}
      </Svg>
      {movers}
    </Box>
  );
});

/* ------------------------------ Reports: a strip per tab ------------------------------ */

const person = (c, hair) => [<Circle key="h" cy={-15} r={3.8} fill="#F4C7A1" />, <Path key="hr" d="M-3.9 -16 q3.9 -5.4 7.8 0" fill={hair} />, <Rect key="b" x={-3.2} y={-11.4} width={6.4} height={8} rx={2} fill={c} />, <Rect key="l1" x={-2.6} y={-3.6} width={1.8} height={4} fill="#1E293B" />, <Rect key="l2" x={0.8} y={-3.6} width={1.8} height={4} fill="#1E293B" />];

// tab: overview (balloon), spending (night city), budgets (sea wall),
// savings (Nova's climb), crew (everyone on the wharf).
export const ReportsStrip = React.memo(function ReportsStrip({ w, height = 120, fps, on, now, tab, info = {}, money }) {
  const go = on && fps > 0;
  const movers = [];
  const { S, night } = useSky(now);
  const [tip, setTip] = useState(null);
  const tap = (a, b) => setTip([a, b]);
  const L = S.L;
  const ground = height - 26;
  // The night city's buildings and windows don't change, so draw them once.
  const city = useMemo(() => {
    if (tab !== 'spending') return null;
    const els = [];
    const B = [[0.02, 40], [0.1, 64], [0.19, 48], [0.27, 80], [0.37, 56], [0.46, 72], [0.56, 44], [0.64, 68], [0.74, 52], [0.84, 76], [0.93, 46]];
    B.forEach(([fx, bh], i) => {
      const x = fx * w;
      const bw = w * 0.07;
      els.push(<Rect key={`b${i}`} x={x} y={ground - bh} width={bw} height={bh} fill={i % 2 ? '#1E2350' : '#232A5C'} />);
      for (let wy = ground - bh + 5; wy < ground - 4; wy += 7) for (let wx = x + 3; wx < x + bw - 4; wx += 5) if (Math.sin(i * 13 + wx * 7 + wy * 3) > 0.05) els.push(<Rect key={`w${i}-${wx | 0}-${wy | 0}`} x={wx} y={wy} width={2.2} height={3} fill="#FFD58A" opacity={0.85} />);
      if (i === 3 || i === 9) els.push(<Rect key={`ne${i}`} x={x + 2} y={ground - bh + 10} width={bw - 4} height={5} rx={2} fill={i === 3 ? '#F472B6' : '#22D3EE'} opacity={0.85} />);
    });
    return <Svg width={w} height={height} style={{ position: 'absolute', left: 0, top: 0 }}>{els}</Svg>;
  }, [tab, w, height]);
  const els = [];
  const tint = tab === 'spending' ? '#1E1B4B' : tab === 'savings' ? '#334155' : tab === 'overview' ? '#7C2D12' : null;
  els.push(<Rect key="sky" width={w} height={height} fill="url(#rSky)" />);
  if (tab === 'spending' || night > 0.2) for (let k = 0; k < 16; k += 1) els.push(<Circle key={`s${k}`} cx={(k * 67) % w} cy={(k * 29) % 50} r={0.8} fill="#fff" opacity={0.5} />);
  if (tab === 'overview') {
    els.push(<Rect key="sea" x={0} y={ground} width={w} height={26} fill={mix('#3B1E3E', '#E9A06A', L * 0.6)} />);
    const kept = Number(info.kept) || 0;
    const by = Math.max(18, Math.min(ground - 30, ground - 40 - Math.sign(kept) * Math.min(40, Math.abs(kept) / 25)));
    movers.push(<Sway key="bal" on={go} x={w * 0.5} y={by} width={44} height={60} by={26} dur={26000} bob={2}><G onPress={() => tap('Balloon · what you kept', `${kept >= 0 ? 'Kept' : 'Overspent'} ${money(Math.abs(kept))} ${info.periodWords || ''}`.trim())}><Path d={`M${0 - 12} ${0} Q${0 - 12} ${0 - 22} ${0} ${0 - 22} Q${0 + 12} ${0 - 22} ${0 + 12} ${0} Q${0 + 8} ${0 + 9} ${0} ${0 + 12} Q${0 - 8} ${0 + 9} ${0 - 12} ${0}Z`} fill="#E11D48" /><Path d={`M${0 - 4} ${0 - 22} Q${0 - 5} ${0 - 3} ${0 - 2} ${0 + 11} M${0 + 4} ${0 - 22} Q${0 + 5} ${0 - 3} ${0 + 2} ${0 + 11}`} stroke="#FDE68A" strokeWidth={2.4} fill="none" /><Rect x={0 - 4} y={0 + 15} width={8} height={5} fill="#92400E" />{kept < 0 ? <Rect x={0 - 8} y={0 + 20} width={4} height={5} fill="#78716C" /> : null}</G></Sway>);
    if (kept > 0) movers.push(<Drift key="bd" on={go} y={Math.max(2, by - 34)} width={100} height={20} from={-100} to={w} dur={32000} phase={0.4} pointerEvents="none">{[0, 1, 2].map((k) => <Path key={k} d={`M${6 + k * 34} ${6 + k * 5} l4 -2 l4 2`} stroke="#1F2937" strokeWidth={1} fill="none" />)}</Drift>);
  } else if (tab === 'spending') {
    els.push(<Rect key="road" x={0} y={ground} width={w} height={26} fill="#111827" />);
    [[0, 16000, 1], [1, 21000, -1]].forEach(([r, dur, d]) => movers.push(<Drift key={`c${r}`} on={go} y={ground + 5 + r * 9} width={w} height={6} from={d > 0 ? -w : w} to={d > 0 ? w : -w} dur={dur} phase={0.5} pointerEvents="none">{[0, 1, 2].map((c) => <Rect key={c} x={w * (0.1 + c * 0.33)} y={1} width={10} height={4} rx={1.5} fill={['#E2E8F0', '#F59E0B', '#60A5FA', '#F472B6', '#A3E635', '#EF4444'][c * 2 + r]} />)}</Drift>));
    movers.push(<Drift key="zara" on={go} y={ground - 22} width={34} height={32} from={-34} to={w} dur={50000} phase={0.3}><G transform="translate(10 25)" onPress={() => tap('Zara · groceries', info.groceryWords || 'Groceries this month')}>{person('#E11D48', '#7C2D12')}<Rect x={4} y={-9} width={8} height={6} fill="none" stroke="#CBD5E1" strokeWidth={0.8} /><Rect x={-6} y={-24} width={20} height={28} fill="#000" fillOpacity={0.001} /></G></Drift>);
    els.push(<Rect key="cityT" x={0} y={ground - 80} width={w} height={60} fill="#000" fillOpacity={0.001} onPress={() => tap('The city · your spending', info.spendWords || '')} />);
  } else if (tab === 'budgets') {
    els.push(<Rect key="sea" x={0} y={ground - 12} width={w} height={38} fill={mix('#0E2350', '#3A7CB8', L)} />);
    movers.push(<Drift key="rip" on={go} y={ground - 8} width={w * 2} height={26} from={-w} to={0} dur={28000} pointerEvents="none">{Array.from({ length: 8 }, (_, k) => <Path key={k} d={`M${(k % 4) * (w / 4) + 12 + (k > 3 ? w : 0)} ${4 + (k % 3) * 8} q8 -2 16 0`} stroke="#E0F2FE" strokeWidth={0.8} fill="none" opacity={0.35} />)}</Drift>);
    const over = !!info.overBudget;
    els.push(<Rect key="wall" x={w * 0.1} y={ground - 30} width={w * 0.8} height={18} fill="#78716C" />);
    for (let k = 0; k < 10; k += 1) els.push(<Rect key={`bk${k}`} x={w * 0.1 + k * (w * 0.08)} y={ground - 30} width={w * 0.08 - 1} height={8} fill="#8B8580" />);
    if (over) movers.push(<Twinkle key="sp" on={go} x={w * 0.3 - 4} y={ground - 48} width={104} height={20} dur={2200} from={0.1} to={0.9}>{[0, 1, 2, 3, 4, 5].map((k) => <Circle key={k} cx={4 + k * 18} cy={16 - ((k * 7) % 14)} r={1.6} fill="#F9A8D4" />)}</Twinkle>);
    els.push(<G key="wallT" onPress={() => tap('Sea wall · your budgets', info.budgetWords || '')}><Rect x={w * 0.1} y={ground - 36} width={w * 0.8} height={26} fill="#000" fillOpacity={0.001} /></G>);
    movers.push(<Sway key="crab" on={go} x={w * 0.25} y={ground - 33} width={20} height={16} by={26} dur={18000}><G onPress={() => tap('Crab · lives on the wall', over ? 'Watching the water come over' : 'All budgets holding')}><Ellipse cx={0} cy={0} rx={3.4} ry={2.2} fill="#DC2626" /><Circle cx={0 - 1.2} cy={-2.5} r={0.6} fill="#111" /><Circle cx={0 + 1.2} cy={-2.5} r={0.6} fill="#111" /></G></Sway>);
    const gx = w * 0.7;
    els.push(<G key="gull"><Ellipse cx={gx} cy={ground - 34} rx={4} ry={2.4} fill="#F8FAFC" /><Circle cx={gx + 3} cy={ground - 36} r={1.8} fill="#F8FAFC" /></G>);
  } else if (tab === 'savings' || tab === 'goals') {
    const pct = Math.max(0, Math.min(1, (Number(info.goalPct) || 0) / 100));
    const peak = [w * 0.7, 14];
    const foot = [w * 0.2, ground];
    els.push(<Path key="mtn" d={`M${w * 0.05} ${ground} L${peak[0]} ${peak[1]} L${w * 0.98} ${ground}Z`} fill={mix('#334155', '#94A3B8', L)} />);
    els.push(<Path key="snow" d={`M${peak[0] - 14} ${peak[1] + 16} L${peak[0]} ${peak[1]} L${peak[0] + 14} ${peak[1] + 16} L${peak[0] + 6} ${peak[1] + 12} L${peak[0] - 4} ${peak[1] + 18}Z`} fill="#F8FAFC" />);
    els.push(<Line key="flagP" x1={peak[0]} y1={peak[1]} x2={peak[0]} y2={peak[1] - 12} stroke="#E5E7EB" />);
    els.push(<Path key="flag" d={`M${peak[0]} ${peak[1] - 12} l8 3 l-8 3Z`} fill="#F43F5E" />);
    const nx = foot[0] + (peak[0] - foot[0]) * pct;
    const ny = foot[1] + (peak[1] - foot[1]) * pct;
    els.push(<G key="nova" transform={`translate(${nx} ${ny})`} onPress={() => tap('Nova · your goal', info.goalWords || 'Add a goal to start the climb')}>{person('#8B5CF6', '#FBBF24')}<Rect x={-8} y={-22} width={16} height={26} fill="#000" fillOpacity={0.001} /></G>);
    els.push(<Rect key="gnd" x={0} y={ground} width={w} height={26} fill={mix('#1E293B', '#64748B', L)} />);
    const kx = w * 0.1;
    els.push(<G key="kenzo" transform={`translate(${kx} ${ground + 18})`} onPress={() => tap('Kenzo · your jars', info.jarWords || '')}>{person('#1D4ED8', '#E2E8F0')}<Rect x={5} y={-12} width={6} height={8} rx={1.4} fill="#F4C64E" /><Rect x={-8} y={-22} width={22} height={26} fill="#000" fillOpacity={0.001} /></G>);
  } else {
    // crew: everyone on the wharf, Doom far away on the horizon
    els.push(<Rect key="sea" x={0} y={ground - 20} width={w} height={20} fill={mix('#0E2350', '#3A7CB8', L)} />);
    els.push(<Rect key="deck" x={0} y={ground} width={w} height={26} fill={mix('#2B2219', '#8A7258', L)} />);
    els.push(<G key="doom" opacity={0.5} onPress={() => tap('Doom · far away for now', 'He only comes at 3 or more bad signs')}>{[[-8, 0, 7], [0, -3, 8], [8, 0, 7]].map(([a, b, r], k) => <Circle key={k} cx={w * 0.85 + a} cy={30 + b} r={r} fill="#1C1630" />)}<Circle cx={w * 0.85 - 3} cy={30} r={1} fill="#EF4444" /><Circle cx={w * 0.85 + 3} cy={30} r={1} fill="#EF4444" /></G>);
    const cols = [['#F8FAFC', '#1E3A8A', 'Kai'], ['#E11D48', '#7C2D12', 'Zara'], ['#1D4ED8', '#E2E8F0', 'Kenzo'], ['#8B5CF6', '#FBBF24', 'Nova'], ['#3F2A1E', '#111827', 'Jett'], ['#22C55E', '#15803D', 'Rio'], ['#4338CA', '#1E1B4B', 'Raven']];
    cols.forEach(([c, h, nm], i) => { const x = w * 0.18 + i * (w * 0.1); els.push(<G key={nm} transform={`translate(${x} ${ground + 16})`} onPress={() => tap(nm, 'See below for what they stand for')}>{person(c, h)}<Rect x={-7} y={-22} width={14} height={26} fill="#000" fillOpacity={0.001} /></G>); });
    els.push(<Toru key="toru" x={w * 0.08} y={ground - 8} scale={1.1} onPress={() => tap('Toru · the Iron Shell', 'Bills first.')} />);
  }
  return (
    <Box w={w} height={height} tip={tip} setTip={setTip}>
      <Svg width={w} height={height}>
        <Defs>{skyDefs('rSky', S, tint)}</Defs>
        {els.slice(0, tab === 'spending' ? els.findIndex((e) => e && e.key === 'road') : els.length)}
      </Svg>
      {city}
      {tab === 'spending' ? <Svg width={w} height={height} style={{ position: 'absolute', left: 0, top: 0 }}>{els.slice(els.findIndex((e) => e && e.key === 'road'))}</Svg> : null}
      {movers}
    </Box>
  );
});
