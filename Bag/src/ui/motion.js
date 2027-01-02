// Small things that move without redrawing the picture they sit on. Each is
// its own little view that the phone slides, turns or fades by itself; React
// and the SVG behind it do nothing while they run. `on` false = still.
import React, { useEffect, useRef } from 'react';
import { Animated, Easing } from 'react-native';
import Svg from 'react-native-svg';

function useLoop(on, dur, phase = 0) {
  const v = useRef(new Animated.Value(phase)).current;
  useEffect(() => {
    if (!on) { v.setValue(phase); return undefined; }
    const lin = (to, d) => Animated.timing(v, { toValue: to, duration: d, easing: Easing.linear, useNativeDriver: true });
    const run = Animated.sequence([lin(1, Math.max(1, dur * (1 - phase))), Animated.loop(Animated.sequence([lin(0, 0), lin(1, dur)]))]);
    run.start();
    return () => run.stop();
  }, [on, dur, phase]);
  return v;
}

// Sine-like steps for an interpolation: 0 → +1 → 0 → −1 → 0.
const IN = [0, 0.0833, 0.1667, 0.25, 0.3333, 0.4167, 0.5, 0.5833, 0.6667, 0.75, 0.8333, 0.9167, 1];
const SIN = IN.map((u) => Math.sin(u * Math.PI * 2));

// Goes from side to side around x (by `by`), and turns round at the ends
// when `turn` is set (a fish facing the way it swims).
export function Sway({ on, x, y, width, height, by, dur, phase = 0, turn = false, face = 1, bob = 0, children, pointerEvents = 'box-none' }) {
  const v = useLoop(on, dur, phase);
  const transform = [{ translateX: v.interpolate({ inputRange: IN, outputRange: SIN.map((s) => s * by) }) }];
  if (bob) transform.push({ translateY: v.interpolate({ inputRange: IN, outputRange: IN.map((u) => Math.sin(u * Math.PI * 6) * bob) }) });
  if (turn) transform.push({ scaleX: v.interpolate({ inputRange: [0, 0.24, 0.26, 0.74, 0.76, 1], outputRange: [face, face, -face, -face, face, face] }) });
  return (
    <Animated.View pointerEvents={pointerEvents} style={{ position: 'absolute', left: x - width / 2, top: y - height / 2, width, height, transform }}>
      <Svg width={width} height={height} viewBox={`${-width / 2} ${-height / 2} ${width} ${height}`}>{children}</Svg>
    </Animated.View>
  );
}

// Swings like a pendulum from a point (x, y); draw children hanging down from 0,0.
export function Swing({ on, x, y, length, width, deg, dur, children }) {
  const v = useLoop(on, dur, 0);
  const rotate = v.interpolate({ inputRange: IN, outputRange: SIN.map((s) => `${(s * deg).toFixed(2)}deg`) });
  return (
    <Animated.View pointerEvents="box-none" style={{ position: 'absolute', left: x - width / 2, top: y - length, width, height: length * 2, transform: [{ rotate }] }}>
      <Svg width={width} height={length} viewBox={`${-width / 2} 0 ${width} ${length}`} style={{ marginTop: length }}>{children}</Svg>
    </Animated.View>
  );
}

// Fades between two strengths. `flash` stays dark and blinks (lightning).
export function Twinkle({ on, x = 0, y = 0, width, height, dur, phase = 0, from = 0.25, to = 1, flash = false, children }) {
  const v = useLoop(on, dur, phase);
  const opacity = flash
    ? v.interpolate({ inputRange: [0, 0.86, 0.88, 0.91, 0.93, 0.96, 1], outputRange: [0, 0, 1, 0.2, 1, 0, 0] })
    : v.interpolate({ inputRange: IN, outputRange: SIN.map((s) => from + (to - from) * (0.5 + s / 2)) });
  return (
    <Animated.View pointerEvents="none" style={{ position: 'absolute', left: x, top: y, width, height, opacity }}>
      <Svg width={width} height={height}>{children}</Svg>
    </Animated.View>
  );
}
