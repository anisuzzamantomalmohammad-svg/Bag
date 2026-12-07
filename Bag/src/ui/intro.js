// 2.6 opening: the lights fade in, logo C lifts and fades away, then Home's
// balance counts up. About a second; a tap skips it. Off with Reduce motion.
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { useApp } from '../state/store';
import { Lights } from './live';

const native = Platform.OS !== 'web';

export function LogoC({ size = 96, night }) {
  const stroke = night ? '#8E9AC0' : '#8CB8FF';
  const dot = night ? '#D9B677' : '#FFD07A';
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      {/* the glow: the same line, wider and faint */}
      <G fill="none" stroke={stroke} strokeOpacity={0.22} strokeWidth={13} strokeLinecap="round" strokeLinejoin="round">
        <Path d="M34 78V36a14 14 0 0 1 28 0v9" />
        <Circle cx={53} cy={64} r={16} />
      </G>
      <G fill="none" stroke={stroke} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round">
        <Path d="M34 78V36a14 14 0 0 1 28 0v9" />
        <Circle cx={53} cy={64} r={16} />
      </G>
      <Circle cx={53} cy={64} r={8} fill={dot} opacity={0.18} />
      <Circle cx={53} cy={64} r={5.2} fill={dot} />
    </Svg>
  );
}

export function Intro({ onDone }) {
  const th = useApp().theme;
  const lights = useRef(new Animated.Value(0)).current;
  const logo = useRef(new Animated.Value(0)).current;
  const veil = useRef(new Animated.Value(1)).current;
  const done = useRef(false);
  const finish = () => {
    if (done.current) return;
    done.current = true;
    onDone();
  };
  useEffect(() => {
    const t = (v, to, ms, delay = 0) => Animated.timing(v, { toValue: to, duration: ms, delay, easing: Easing.out(Easing.cubic), useNativeDriver: native });
    Animated.parallel([
      t(lights, 1, 350),
      t(logo, 1, 650, 80),
      t(veil, 0, 260, 760),
    ]).start(finish);
    const h = setTimeout(finish, 1400); // never stuck
    return () => clearTimeout(h);
  }, []);
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: th.bg, opacity: veil, zIndex: 50 }]}>
      <Pressable onPress={finish} accessibilityRole="button" accessibilityLabel="Skip" style={StyleSheet.absoluteFill}>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: lights }]}><Lights alive={false} /></Animated.View>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, {
          alignItems: 'center', justifyContent: 'center',
          opacity: logo.interpolate({ inputRange: [0, 0.25, 0.7, 1], outputRange: [0, 1, 1, 0] }),
          transform: [{ translateY: logo.interpolate({ inputRange: [0, 1], outputRange: [14, -22] }) }, { scale: logo.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1.03] }) }],
        }]}
        >
          <LogoC size={104} night={th.mode === 'dark' && th.calm} />
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}
