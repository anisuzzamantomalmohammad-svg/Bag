// 2.8: who's who in the harbour, what each one stands for and when they show up.
import React from 'react';
import { View } from 'react-native';
import { useApp } from '../state/store';
import { useNav } from '../nav';
import { Card, Row, T, useTheme } from '../ui/kit';
import { CREW, DOOM } from '../lib/crew';

export function CrewPage() {
  const th = useTheme();
  const app = useApp();
  const nav = useNav();
  const act = app.data.activity || 'mid';
  return (
    <View style={{ gap: 10 }}>
      <Card style={{ gap: 4 }}>
        <T size={16} weight="semi">The crew</T>
        <T size={13} color={th.muted}>Each one stands for one kind of money. They only come out on Home when your records give them a reason, up to {act === 'low' ? 2 : act === 'high' ? 6 : 4} at once. Tap any of them on Home to see why they're there. None of them changes a number.</T>
      </Card>
      {CREW.map((c) => (
        <Card key={c.id} style={{ gap: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <T size={26}>{c.emoji}</T>
            <View style={{ flex: 1 }}>
              <T size={15.5} weight="semi">{c.name} <T size={13} color={th.muted}>{c.title}</T></T>
              <T size={12.5} color={th.faint}>{c.role} · "{c.line}"</T>
            </View>
          </View>
          <T size={13}>{c.means}</T>
          <T size={12.5} color={th.muted}>{c.when}</T>
        </Card>
      ))}
      <Card style={{ gap: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><T size={26}>{DOOM.emoji}</T><T size={15.5} weight="semi">{DOOM.name}</T></View>
        <T size={13}>{DOOM.means}</T>
        <T size={12.5} color={th.muted}>{DOOM.when}</T>
      </Card>
      <Card pad={0} style={{ paddingHorizontal: 16 }}>
        <Row first label="Activity" sub="How many crew and people at once, and how much moves" value={act === 'low' ? 'Low' : act === 'high' ? 'High' : 'Mid'} onPress={() => nav.push('settings')} />
      </Card>
    </View>
  );
}
