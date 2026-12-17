// 2.7: money weather for the week ahead on Upcoming. Sun: room to spend.
// Cloud: tight. Rain: a bill goes out. Green sun: money comes in.
import React from 'react';
import { Animated, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { Card, T, useTheme, Press as Pressable } from './kit';
import { addDays, parseYmd } from '../lib/dates';
import { useLoop, useMoving } from './scenes';

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function Icon({ kind, on }) {
  const spin = useLoop(on && (kind === 'sun' || kind === 'pay'), 18000);
  const drop = useLoop(on && kind === 'rain', 1300);
  if (kind === 'sun' || kind === 'pay') {
    const c = kind === 'pay' ? '#5FE0B9' : '#F2C977';
    return (
      <View style={{ width: 36, height: 32, alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View style={{ position: 'absolute', transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }}>
          <Svg width={30} height={30} viewBox="0 0 30 30"><Path d="M15 2v4M15 24v4M2 15h4M24 15h4M5.8 5.8l2.8 2.8M21.4 21.4l2.8 2.8M24.2 5.8l-2.8 2.8M8.6 21.4l-2.8 2.8" stroke={c} strokeWidth={1.6} strokeLinecap="round" /></Svg>
        </Animated.View>
        <Svg width={14} height={14}><Circle cx={7} cy={7} r={6} fill={c} /></Svg>
      </View>
    );
  }
  if (kind === 'cloud') {
    return <Svg width={36} height={32} viewBox="0 0 40 36"><Path d="M11 26a6 6 0 0 1 1-12 8 8 0 0 1 15 2 5 5 0 0 1 1 10z" fill="#C2CADE" /></Svg>;
  }
  return (
    <View style={{ width: 36, height: 32 }}>
      <Svg width={36} height={32} viewBox="0 0 40 36"><Path d="M11 20a6 6 0 0 1 1-12 8 8 0 0 1 15 2 5 5 0 0 1 1 10z" fill="#8A96B8" /></Svg>
      {[12, 18, 24].map((x, i) => (
        <Animated.View key={x} style={{ position: 'absolute', left: x * 0.9, top: 21, width: 1.6, height: 5, borderRadius: 1, backgroundColor: '#B9D3FF', opacity: drop.interpolate({ inputRange: [0, (i + 1) / 4, 1], outputRange: [0, 1, 0] }), transform: [{ translateY: drop.interpolate({ inputRange: [0, 1], outputRange: [-2, 6] }) }] }} />
      ))}
    </View>
  );
}

export function Weather({ fc, perDay, now, money, onDay }) {
  const th = useTheme();
  const on = useMoving();
  const tight = Math.max(50, (fc.everyday || 0) * 4);
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(now, i);
    const x = fc.days[d];
    if (!x) return { d, kind: 'sun', text: '' };
    const inn = x.items.filter((it) => it.amount > 0 && it.kind !== 'gold').reduce((t, it) => t + it.amount, 0);
    const out = x.items.filter((it) => it.amount < 0 && it.kind !== 'gold').reduce((t, it) => t - it.amount, 0);
    if (inn > 0) return { d, kind: 'pay', text: `+${money(inn, { decimals: 0 })}` };
    if (out > 0) return { d, kind: 'rain', text: `−${money(out, { decimals: 0 })}` };
    const each = perDay && perDay.each > 0 ? `${money(perDay.each, { decimals: 0 })}/day` : `≈${money(x.end, { decimals: 0 })}`;
    return { d, kind: x.end < tight ? 'cloud' : 'sun', text: each };
  });
  return (
    <Card pad={12} style={{ marginTop: 6 }}>
      <T size={11} weight="semi" color={th.faint} style={{ letterSpacing: 1.4, marginBottom: 6 }}>MONEY WEATHER · NEXT 7 DAYS</T>
      <View style={{ flexDirection: 'row' }}>
        {days.map((x, i) => (
          <Pressable key={x.d} onPress={() => onDay && onDay(x.d)} accessibilityRole="button" accessibilityLabel={`${DOW[parseYmd(x.d).getDay()]}: ${x.kind === 'pay' ? 'money in' : x.kind === 'rain' ? 'a bill' : x.kind === 'cloud' ? 'tight' : 'room to spend'} ${x.text}`} style={{ flex: 1, alignItems: 'center', gap: 1 }}>
            <T size={11} weight={i === 0 ? 'semi' : 'regular'} color={i === 0 ? th.ink : th.muted}>{i === 0 ? 'Today' : DOW[parseYmd(x.d).getDay()]}</T>
            <Icon kind={x.kind} on={on} />
            <T size={10.5} color={x.kind === 'rain' ? th.out : x.kind === 'pay' ? th.in : th.muted} numberOfLines={1}>{x.text}</T>
          </Pressable>
        ))}
      </View>
    </Card>
  );
}
