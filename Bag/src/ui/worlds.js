// 2.7: the world behind each screen, in place of the floating coins.
// Home and Add: a night sea with a lighthouse. Records: a forest river.
// Upcoming: a dawn sky. Overview: sunset. Spending: a rainy city. Budgets:
// the harbour. Savings: mountains under an aurora. Subscriptions: space.
//
// Each world is a still picture plus a few things that move (a boat, birds,
// clouds, the aurora). Things only move on the screen you're looking at, and
// everything stops with Reduce motion. The light follows the clock: brighter
// by day, darker at night. The cards above stay easy to read either way.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

const native = Platform.OS !== 'web';

/* ------------------------------ Colour ------------------------------ */

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const mixHex = (a, b, t) => { const x = hex(a); const y = hex(b); return `#${x.map((v, i) => Math.round(v + (y[i] - v) * Math.max(0, Math.min(1, t))).toString(16).padStart(2, '0')).join('')}`; };

// How light it is outside, 0 (night) to 1 (midday), from the hour.
const KEYS = [[0, 0], [5, 0.05], [7, 0.75], [12, 1], [17, 0.65], [19.5, 0.2], [21, 0], [24, 0]];
export function daylight(h) {
  for (let i = 0; i < KEYS.length - 1; i += 1) {
    const [a, la] = KEYS[i];
    const [b, lb] = KEYS[i + 1];
    if (h >= a && h <= b) return la + (lb - la) * ((h - a) / (b - a));
  }
  return 0;
}

// The sea's sky through the day: [top, horizon, water].
const SKY = [
  [0, ['#0A1838', '#0B1736', '#040915']], [5, ['#141E45', '#3A3B6E', '#0A1430']], [7, ['#3E5E9E', '#E8A27A', '#1A3060']],
  [12, ['#2E5EA8', '#6FA0D8', '#163E7A']], [17, ['#2A3A78', '#D98A6B', '#16285A']], [19.5, ['#141A44', '#7A4A6A', '#0C1838']],
  [21, ['#0A1838', '#0B1736', '#040915']], [24, ['#0A1838', '#0B1736', '#040915']],
];
function seaSky(h) {
  for (let i = 0; i < SKY.length - 1; i += 1) {
    const [a, ca] = SKY[i];
    const [b, cb] = SKY[i + 1];
    if (h >= a && h <= b) { const t = (h - a) / (b - a); return ca.map((c, j) => mixHex(c, cb[j], t)); }
  }
  return SKY[0][1];
}

// The hour, checked every 10 minutes.
function useHour() {
  const get = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60; };
  const [h, setH] = useState(get);
  useEffect(() => { const t = setInterval(() => setH(get()), 10 * 60 * 1000); return () => clearInterval(t); }, []);
  return h;
}

/* ------------------------------ Motion ------------------------------ */

// A value that runs 0 → 1 forever (or swings 0 → 1 → 0), only while `on`.
function useLoop(on, ms, { swing = false, delay = 0, start = 0 } = {}) {
  const v = useRef(new Animated.Value(start)).current;
  useEffect(() => {
    if (!on) { v.stopAnimation(); return undefined; }
    const ease = swing ? Easing.inOut(Easing.sin) : Easing.linear;
    const anim = swing
      ? Animated.loop(Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: ms, delay, easing: ease, useNativeDriver: native }),
        Animated.timing(v, { toValue: 0, duration: ms, easing: ease, useNativeDriver: native }),
      ]))
      : Animated.loop(Animated.timing(v, { toValue: 1, duration: ms, delay, easing: ease, useNativeDriver: native }));
    if (!swing) v.setValue(start);
    anim.start();
    return () => anim.stop();
  }, [on]);
  return v;
}

// A small drawing placed in the world's 360 × 740 coordinates.
function Piece({ k, x, y, w, h, style, children }) {
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: k.ox + x * k.s, top: k.oy + y * k.s, width: w * k.s, height: h * k.s }, style]}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${w} ${h}`}>{children}</Svg>
    </Animated.View>
  );
}

const stars = (n, h, seed, op = 1) => Array.from({ length: n }, (_, i) => (
  <Circle key={`s${seed}${i}`} cx={(i * 97 * seed + 31) % 360} cy={(i * 53 * seed + 17) % h} r={0.5 + (i % 3) * 0.3} fill="#FFFFFF" opacity={op * (0.45 + (i % 4) * 0.15)} />
));

const grad = (id, stops) => (
  <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
    {stops.map(([o, c, a], i) => <Stop key={i} offset={o} stopColor={c} stopOpacity={a === undefined ? 1 : a} />)}
  </LinearGradient>
);

/* ------------------------------ The worlds ------------------------------ */

// Each world: { still(c, L, h) → svg children, move(k, on, c, L) → views }.
// c() lightens a colour for daytime or the light colour sets.
const WORLDS = {
  sea: {
    still: (c, L, h, dark) => {
      // The sea has its own sky by the hour; on dark colours it stays deep
      // enough by day for the tide and the cards to stand out.
      const [top, hor, water] = seaSky(h).map((x) => (dark ? mixHex(x, '#06102A', 0.32 * L) : c(x)));
      const day = h >= 6.2 && h <= 18.8;
      const a = ((day ? h - 6 : ((h + 6) % 24) - 6) / 12) * Math.PI;
      const bx = 180 - Math.cos(a) * 150;
      const by = 330 - Math.sin(a) * 110;
      return (
        <>
          <Defs>
            {grad('wsA', [[0, top], [0.45, hor], [0.46, water], [1, mixHex(water, '#000000', 0.55)]])}
            <RadialGradient id="wsG" cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor={day ? '#FFE9B0' : '#F4F1E4'} stopOpacity="0.85" /><Stop offset="0.3" stopColor={day ? '#FFE9B0' : '#F4F1E4'} stopOpacity="0.22" /><Stop offset="1" stopColor="#F4F1E4" stopOpacity="0" /></RadialGradient>
          </Defs>
          <Rect width="360" height="740" fill="url(#wsA)" />
          {L < 0.5 ? stars(16, 300, 1, 1 - L * 2) : null}
          {/* Only a faint glow where the sun or moon is, so nothing bright sits behind text. */}
          {by < 330 ? <Circle cx={bx} cy={by} r="46" fill="url(#wsG)" opacity="0.3" /> : null}
          <Path d="M0 338Q40 326 70 334T130 336V340H0Z" fill={mixHex(water, '#000000', 0.35)} />
          <Path d="M230 340Q260 330 290 336T360 334V340H230Z" fill={mixHex(water, '#000000', 0.3)} />
          <G transform="translate(326 340)">
            <Path d="M-16 0Q-8-8 0-6Q10-9 18 0Z" fill={mixHex(water, '#000000', 0.45)} />
            <Path d="M-3-6L-2-38H2L3-6Z" fill={mixHex(water, '#000000', 0.2)} />
            <Circle cy="-41" r="2.2" fill={L < 0.4 ? '#FFE9B0' : '#C9D3DF'} />
            {L < 0.4 ? <Circle cy="-41" r="9" fill="#FFE9B0" opacity="0.2" /> : null}
          </G>
          <Line x1="0" x2="360" y1="340" y2="340" stroke="#FFFFFF" strokeOpacity="0.15" />
          {[380, 430, 500, 580].map((y, i) => <Path key={y} d={`M${20 + i * 40} ${y}h${60 - i * 6}`} stroke="#FFFFFF" strokeOpacity={0.05} strokeWidth="2" strokeLinecap="round" />)}
        </>
      );
    },
    move: (k, on, c, L) => (
      <>
        <Sail k={k} on={on} c={c} />
        <Gull k={k} on={on} L={L} />
        {L < 0.4 ? <Beam k={k} on={on} /> : null}
        <Swell k={k} on={on} y={640} color="#1A3A80" op={0.3} ms={22000} />
      </>
    ),
  },
  forest: {
    still: (c) => (
      <>
        <Defs>
          {grad('wfA', [[0, c('#071A1E')], [0.6, c('#061412')], [1, c('#030B0A')]])}
          {grad('wfR', [[0, '#1E6A6A', 0.5], [1, '#0A2A2A', 0.2]])}
        </Defs>
        <Rect width="360" height="740" fill="url(#wfA)" />
        {stars(10, 200, 3)}
        <Circle cx="70" cy="80" r="6" fill="#E8F0E0" opacity="0.7" />
        {[[0, '#0B2A28', 300, 26], [1, '#082220', 360, 32], [2, '#05181A', 430, 40]].map(([n, col, y, hh]) => {
          let d = `M0 740V${y}`;
          for (let x = 0; x <= 380; x += hh * 0.7) d += `L${x.toFixed(1)} ${(y - ((x * 7 + n * 13) % hh) - hh * 0.4).toFixed(1)}L${(x + hh * 0.35).toFixed(1)} ${y}`;
          return <Path key={n} d={`${d}V740Z`} fill={c(col)} />;
        })}
        <Path d="M200 740C180 660 240 600 210 540S150 470 180 440" fill="none" stroke="url(#wfR)" strokeWidth="40" strokeLinecap="round" />
      </>
    ),
    move: (k, on) => (
      <>
        <Mist k={k} on={on} />
        {[[60, 500], [300, 460], [110, 610], [270, 640], [40, 380], [330, 560]].map(([x, y], i) => <Firefly key={i} k={k} on={on} x={x} y={y} i={i} />)}
      </>
    ),
  },
  dawn: {
    still: (c) => (
      <>
        <Defs>
          {grad('wdA', [[0, c('#0E1F45')], [0.45, c('#3A3B6E')], [0.68, c('#C9796B')], [0.75, c('#E8A27A')], [1, c('#2A2038')]])}
          <RadialGradient id="wdS" cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor="#FFE3A6" /><Stop offset="0.4" stopColor="#FFC98A" stopOpacity="0.5" /><Stop offset="1" stopColor="#FFC98A" stopOpacity="0" /></RadialGradient>
        </Defs>
        <Rect width="360" height="740" fill="url(#wdA)" />
        {stars(8, 160, 5)}
        <Circle cx="230" cy="540" r="90" fill="url(#wdS)" />
        <Circle cx="230" cy="540" r="22" fill="#FFE3A6" />
        <Path d="M0 560Q60 520 120 548T240 540T360 530V740H0Z" fill={c('#3A2A4A')} />
        <Path d="M0 600Q80 570 160 592T360 580V740H0Z" fill={c('#241C34')} />
      </>
    ),
    move: (k, on) => (
      <>
        <Cloud k={k} on={on} y={200} ms={50000} op={0.5} />
        <Cloud k={k} on={on} y={280} ms={70000} op={0.35} delay={20000} />
      </>
    ),
  },
  sunset: {
    still: (c) => (
      <>
        <Defs>{grad('wuA', [[0, c('#12204A')], [0.45, c('#5A3A6A')], [0.7, c('#D98A6B')], [1, c('#3A2034')]])}</Defs>
        <Rect width="360" height="740" fill="url(#wuA)" />
        {stars(6, 140, 7)}
        <Circle cx="80" cy="500" r="18" fill="#FFD9A6" opacity="0.9" />
        <Path d="M0 520Q90 490 180 515T360 500V740H0Z" fill={c('#4A2A48')} />
        <Path d="M0 580Q120 550 240 575T360 560V740H0Z" fill={c('#2E1C34')} />
      </>
    ),
    move: (k, on) => (
      <>
        <Balloon k={k} on={on} x={290} y={150} size={34} ms={9000} />
        <Balloon k={k} on={on} x={30} y={240} size={24} ms={12000} />
      </>
    ),
  },
  city: {
    still: (c) => {
      const out = [];
      let x = 0;
      let i = 0;
      while (x < 370) {
        const w = 18 + ((i * 7) % 22);
        const hh = 80 + ((i * 37) % 160);
        out.push(<Rect key={`b${i}`} x={x} y={600 - hh} width={w} height={hh + 140} fill={c(i % 2 ? '#10142C' : '#0C1026')} />);
        for (let r = 0; r < hh / 14; r += 1) {
          for (let q = 0; q < w / 8 - 1; q += 1) if ((r * 3 + q + i) % 4 === 0) out.push(<Rect key={`w${i}-${r}-${q}`} x={x + 3 + q * 7} y={604 - hh + r * 14} width="3" height="4" fill="#FFE3A6" opacity={0.35 + ((r + q + i) % 3) * 0.15} />);
        }
        x += w + 2;
        i += 1;
      }
      return (
        <>
          <Defs>{grad('wcA', [[0, c('#070B1C')], [0.6, c('#151634')], [1, c('#0A0A1A')]])}</Defs>
          <Rect width="360" height="740" fill="url(#wcA)" />
          {out}
        </>
      );
    },
    move: (k, on) => (
      <>
        <Searchlight k={k} on={on} x={60} ms={10000} />
        <Searchlight k={k} on={on} x={290} ms={14000} />
        <Rain k={k} on={on} />
      </>
    ),
  },
  harbour: {
    still: (c) => (
      <>
        <Defs>{grad('whA', [[0, c('#0D2140')], [0.42, c('#2A3A5E')], [0.48, c('#16304E')], [1, c('#06121F')]])}</Defs>
        <Rect width="360" height="740" fill="url(#whA)" />
        {stars(8, 200, 9)}
        <Path d="M250 350V250H254V262H300V266H254V350Z" fill={c('#0F1E36')} />
        <Rect y="348" width="360" height="4" fill={c('#0F1E36')} />
        {[20, 50, 80, 110].map((x) => <Rect key={x} x={x} y="350" width="4" height="40" fill={c('#0B1A2E')} />)}
      </>
    ),
    move: (k, on, c) => (
      <>
        {[[150, 0], [200, 1500], [320, 800]].map(([x, d]) => <Boat key={x} k={k} on={on} x={x} delay={d} c={c} />)}
        <Swell k={k} on={on} y={620} color="#2A5A8A" op={0.2} ms={26000} />
      </>
    ),
  },
  alps: {
    still: (c) => (
      <>
        <Defs>{grad('waA', [[0, c('#040A1C')], [0.5, c('#0A1A30')], [1, c('#050C18')]])}</Defs>
        <Rect width="360" height="740" fill="url(#waA)" />
        {stars(16, 320, 11)}
        <Path d="M0 470L60 380L100 420L170 300L230 400L290 330L360 420V520H0Z" fill={c('#16243F')} />
        <Path d="M150 330L170 300L190 332L178 328L168 338Z" fill="#E6EEF8" opacity="0.8" />
        <Rect y="520" width="360" height="220" fill={c('#07101F')} />
      </>
    ),
    move: (k, on) => (
      <>
        <Aurora k={k} on={on} a="#5FE0B9" b="#3A6AE0" y={90} ms={14000} />
        <Aurora k={k} on={on} a="#B9A6FF" b="#5FE0B9" y={50} ms={18000} delay={4000} />
      </>
    ),
  },
  space: {
    still: () => (
      <>
        <Defs>
          <RadialGradient id="wpN" cx="30%" cy="35%" r="60%"><Stop offset="0" stopColor="#5B3A8A" stopOpacity="0.45" /><Stop offset="1" stopColor="#05060F" stopOpacity="0" /></RadialGradient>
          {grad('wpP', [[0, '#E8A27A'], [1, '#8A4A6A']])}
        </Defs>
        <Rect width="360" height="740" fill="#05060F" />
        <Rect width="360" height="740" fill="url(#wpN)" />
        {stars(44, 740, 13)}
        <G transform="translate(300 610)">
          <Circle r="26" fill="url(#wpP)" />
          <Ellipse rx="44" ry="9" fill="none" stroke="#E8C8A8" strokeOpacity="0.5" transform="rotate(-18)" />
        </G>
      </>
    ),
    move: (k, on) => <Shooting k={k} on={on} />,
  },
};

/* ------------------------------ Moving bits ------------------------------ */

function Sail({ k, on, c }) {
  const t = useLoop(on, 95000, { start: 0.3 });
  const r = useLoop(on, 2500, { swing: true });
  return (
    <Piece k={k} x={0} y={308} w={26} h={36} style={{ transform: [{ translateX: t.interpolate({ inputRange: [0, 1], outputRange: [-40 * k.s, 400 * k.s] }) }, { rotate: r.interpolate({ inputRange: [0, 1], outputRange: ['-2deg', '2deg'] }) }] }}>
      <Path d="M2 28H24L20 33H6Z" fill={c('#0A1430')} />
      <Path d="M13 26V4L24 25Z" fill={c('#2A3A66')} />
      <Path d="M12 26V8L4 25Z" fill={c('#1E2C54')} />
    </Piece>
  );
}

function Gull({ k, on, L }) {
  const t = useLoop(on, 40000);
  const f = useLoop(on, 700, { swing: true });
  return (
    <Piece k={k} x={0} y={112} w={22} h={10} style={{ transform: [{ translateX: t.interpolate({ inputRange: [0, 1], outputRange: [-40 * k.s, 400 * k.s] }) }, { translateY: t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -14 * k.s, 4 * k.s] }) }, { scaleY: f.interpolate({ inputRange: [0, 1], outputRange: [1, 0.55] }) }] }}>
      <Path d="M1 8q5-5 10 0q5-5 10 0" fill="none" stroke={L > 0.5 ? '#2A3A66' : '#7E97C8'} strokeWidth="1.4" strokeLinecap="round" />
    </Piece>
  );
}

function Beam({ k, on }) {
  const t = useLoop(on, 4500, { swing: true });
  return (
    <Animated.View pointerEvents="none" style={{ position: 'absolute', left: k.ox + 326 * k.s - 160 * k.s, top: k.oy + 299 * k.s - 20 * k.s, width: 320 * k.s, height: 40 * k.s, opacity: 0.5, transform: [{ rotate: t.interpolate({ inputRange: [0, 1], outputRange: ['-25deg', '25deg'] }) }] }}>
      <Svg width="100%" height="100%" viewBox="0 0 320 40">
        <Defs>
          <LinearGradient id="wbL" x1="1" y1="0" x2="0" y2="0"><Stop offset="0" stopColor="#FFE9B0" stopOpacity="0" /><Stop offset="0.5" stopColor="#FFE9B0" stopOpacity="0.45" /><Stop offset="1" stopColor="#FFE9B0" stopOpacity="0" /></LinearGradient>
        </Defs>
        <Path d="M0 4L160 20L0 36Z" fill="url(#wbL)" />
      </Svg>
    </Animated.View>
  );
}

function Swell({ k, on, y, color, op, ms }) {
  const t = useLoop(on, ms);
  return (
    <Piece k={k} x={0} y={y} w={600} h={100} style={{ transform: [{ translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, -200 * k.s] }) }] }}>
      <Path d="M0 10C50 0 100 20 150 10S250 0 300 10 400 20 450 10 550 0 600 10V100H0Z" fill={color} opacity={op} />
    </Piece>
  );
}

function Mist({ k, on }) {
  const t = useLoop(on, 13000, { swing: true });
  return (
    <Piece k={k} x={-40} y={395} w={440} h={50} style={{ transform: [{ translateX: t.interpolate({ inputRange: [0, 1], outputRange: [-30 * k.s, 30 * k.s] }) }] }}>
      <Ellipse cx="220" cy="25" rx="220" ry="20" fill="#9FD8C8" opacity="0.07" />
    </Piece>
  );
}

function Firefly({ k, on, x, y, i }) {
  const t = useLoop(on, 5000 + i * 1000, { delay: i * 900 });
  return (
    <Piece k={k} x={x} y={y} w={6} h={6} style={{ opacity: t.interpolate({ inputRange: [0, 0.2, 0.8, 1], outputRange: [0, 1, 1, 0] }), transform: [{ translateX: t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 14 * k.s, -6 * k.s] }) }, { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, -34 * k.s] }) }] }}>
      <Circle cx="3" cy="3" r="1.8" fill="#E6F79A" />
    </Piece>
  );
}

function Cloud({ k, on, y, ms, op, delay = 0 }) {
  const t = useLoop(on, ms, { delay, start: delay ? 0 : 0.4 });
  return (
    <Piece k={k} x={0} y={y} w={64} h={30} style={{ opacity: op, transform: [{ translateX: t.interpolate({ inputRange: [0, 1], outputRange: [-70 * k.s, 420 * k.s] }) }] }}>
      <Path d="M4 26a12 12 0 0 1 2-18 16 16 0 0 1 28-4 14 14 0 0 1 26 8 10 10 0 0 1 0 14Z" fill="#E6C8D8" />
    </Piece>
  );
}

function Balloon({ k, on, x, y, size, ms }) {
  const t = useLoop(on, ms, { swing: true });
  return (
    <Piece k={k} x={x} y={y} w={size} h={size * 1.4} style={{ transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, -8 * k.s] }) }] }}>
      <Path d={`M${size / 2} 1c${-size * 0.42} 0 ${-size * 0.48} ${size * 0.5} ${-size * 0.3} ${size * 0.72}L${size * 0.42} ${size * 1.1}h${size * 0.16}L${size * 0.8} ${size * 0.72}c${size * 0.18} ${-size * 0.22} ${size * 0.12} ${-size * 0.72} ${-size * 0.3} ${-size * 0.72}Z`} fill="#E08A7A" opacity="0.8" />
      <Rect x={size * 0.4} y={size * 1.18} width={size * 0.2} height={size * 0.14} rx="1" fill="#6B4E2E" opacity="0.8" />
    </Piece>
  );
}

function Searchlight({ k, on, x, ms }) {
  const t = useLoop(on, ms, { swing: true });
  return (
    <Animated.View pointerEvents="none" style={{ position: 'absolute', left: k.ox + (x - 40) * k.s, top: k.oy, width: 80 * k.s, height: 1200 * k.s, transform: [{ rotate: t.interpolate({ inputRange: [0, 1], outputRange: ['-16deg', '16deg'] }) }] }}>
      <Svg width="100%" height="100%" viewBox="0 0 80 1200">
        <Defs><LinearGradient id={`wsl${x}`} x1="0" y1="0.5" x2="0" y2="0"><Stop offset="0" stopColor="#9FB8FF" stopOpacity="0.18" /><Stop offset="1" stopColor="#9FB8FF" stopOpacity="0" /></LinearGradient></Defs>
        <Path d="M40 600L0 0H80Z" fill={`url(#wsl${x})`} />
      </Svg>
    </Animated.View>
  );
}

function Rain({ k, on }) {
  const t = useLoop(on, 1400);
  const drops = Array.from({ length: 26 }, (_, i) => <Line key={i} x1={(i * 41) % 360} y1={(i * 67) % 120} x2={((i * 41) % 360) - 5} y2={((i * 67) % 120) + 14} stroke="#BFD0FF" strokeWidth="1" />);
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: 0.22 }]}>
      {[0, 1, 2, 3, 4, 5, 6].map((row) => (
        <Piece key={row} k={k} x={0} y={row * 120 - 120} w={360} h={120} style={{ transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, 120 * k.s] }) }] }}>{drops}</Piece>
      ))}
    </Animated.View>
  );
}

function Boat({ k, on, x, delay, c }) {
  const t = useLoop(on, 4000 + delay, { swing: true, delay });
  return (
    <Piece k={k} x={x} y={334} w={26} h={36} style={{ transform: [{ rotate: t.interpolate({ inputRange: [0, 1], outputRange: ['-3deg', '3deg'] }) }] }}>
      <Path d="M1 28H25L21 34H5Z" fill={c('#1A2E5E')} />
      <Line x1="13" y1="28" x2="13" y2="2" stroke={c('#3A5080')} />
    </Piece>
  );
}

function Aurora({ k, on, a, b, y, ms, delay = 0 }) {
  const t = useLoop(on, ms, { swing: true, delay });
  const id = `wau${a.slice(1)}`;
  return (
    <Piece k={k} x={-40} y={y} w={460} h={260} style={{ opacity: t.interpolate({ inputRange: [0, 1], outputRange: [0.4, 0.8] }), transform: [{ translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, -30 * k.s] }) }] }}>
      <Defs><LinearGradient id={id} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={a} stopOpacity="0" /><Stop offset="0.45" stopColor={a} stopOpacity="0.5" /><Stop offset="1" stopColor={b} stopOpacity="0" /></LinearGradient></Defs>
      <Path d="M0 170C80 50 160 130 240 50S360 30 460 0V100C380 130 300 140 240 160S100 240 0 260Z" fill={`url(#${id})`} />
    </Piece>
  );
}

function Shooting({ k, on }) {
  const t = useLoop(on, 9000);
  return (
    <Piece k={k} x={300} y={40} w={40} h={24} style={{ opacity: t.interpolate({ inputRange: [0, 0.86, 0.9, 1], outputRange: [0, 0, 1, 0] }), transform: [{ translateX: t.interpolate({ inputRange: [0, 0.88, 1], outputRange: [0, 0, -160 * k.s] }) }, { translateY: t.interpolate({ inputRange: [0, 0.88, 1], outputRange: [0, 0, 90 * k.s] }) }] }}>
      <Line x1="2" y1="22" x2="38" y2="2" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" />
    </Piece>
  );
}

/* ------------------------------ The world ------------------------------ */

export const WORLD_NAMES = Object.keys(WORLDS);

// name: which world. dark: the screen's colours are dark. on: things may move.
export function World({ name = 'sea', dark = true, on = true, ground, scroll }) {
  const { width: W, height: H } = useWindowDimensions();
  const hour = useHour();
  const L = daylight(hour);
  const w = WORLDS[name] || WORLDS.sea;
  // Night stays as drawn; by day the dark sets lift a little and the light
  // sets become a pale version of the same world.
  const c = useMemo(() => (col) => (dark ? mixHex(col, '#9DB4E0', L * 0.22) : mixHex(col, ground || '#EAF0FB', 0.72 - L * 0.06)), [dark, L, ground]);
  const s = Math.max(W / 360, H / 740);
  const k = { s, ox: (W - 360 * s) / 2, oy: (H - 740 * s) / 2 };
  const still = useMemo(() => w.still(c, L, hour, dark), [name, c, dark, Math.round(hour * 4)]);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width={W} height={H} viewBox="0 0 360 740" preserveAspectRatio="xMidYMid slice" style={!dark ? { opacity: 0.55 } : null}>{still}</Svg>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, !dark ? { opacity: 0.5 } : null]}>{w.move(k, on, c, L)}</View>
      {/* 2.7.1: the whole world stays, a touch dimmer, so text on top of it reads. */}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: ground || (dark ? '#050B1A' : '#EAF0FB'), opacity: dark ? 0.3 : 0.35 }]} />
      {/* Darker at the very top and bottom, so the header and tab bar read clearly. */}
      <Svg pointerEvents="none" width={W} height={H} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="wVig" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={dark ? '#03060E' : '#FFFFFF'} stopOpacity={dark ? 0.55 : 0.5} />
            <Stop offset="0.22" stopColor={dark ? '#03060E' : '#FFFFFF'} stopOpacity="0" />
            <Stop offset="0.72" stopColor={dark ? '#03060E' : '#FFFFFF'} stopOpacity="0" />
            <Stop offset="1" stopColor={dark ? '#03060E' : '#FFFFFF'} stopOpacity={dark ? 0.6 : 0.5} />
          </LinearGradient>
        </Defs>
        <Rect width={W} height={H} fill="url(#wVig)" />
      </Svg>
    </View>
  );
}
