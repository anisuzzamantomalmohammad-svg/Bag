// Shown once after updating: what changed in 2.8, in a few lines.
import React, { useEffect } from 'react';
import { View } from 'react-native';
import { useApp } from '../state/store';
import { useNav } from '../nav';
import { Button, Card, Screen, T, useTheme } from '../ui/kit';
import { Appear } from '../ui/live';

export const NEW_IN = '2.8';

const LINES = [
  ['🏙️', 'A harbour city on Home', 'Your balance is the water in front of a city, a road and a lighthouse. The sky follows your real sunrise and sunset, the season where you are, and holidays like Eid, Diwali and Christmas.'],
  ['🐠', 'Sea life that means something', 'Fish swim in this week\'s money, jellyfish in what you carried in, a treasure chest sits in the jar sand. A shark circles any day below 0. Tap anything to see what it means.'],
  ['🐢', 'Meet the crew', 'Toru, Kai, Zara, Kenzo, Nova, Jett, Rio and Raven only come out when your records give them a reason. Reports › Crew says who stands for what.'],
  ['⛈️', 'Doom', 'At 3 or more bad signs a storm rolls in and everyone but Toru leaves. He wrecks the picture, never your numbers.'],
  ['🎛️', 'Activity', 'Settings › Activity: Low, Mid or High for how many crew, how big the crowd and how much moves.'],
  ['🧮', 'Fixes', 'Reports: the In tile is cash in only, and "in one line" shows opening balances so it adds up. Pools over budget always show above the line. The All chip on Home shows its total.'],
];

export default function WhatsNew() {
  const app = useApp();
  const nav = useNav();
  const th = useTheme();
  useEffect(() => { app.update({ seenNew: NEW_IN }); }, []);
  return (
    <Screen title={`New in Bag ${NEW_IN}`} back="close" footer={<Button label="Nice" onPress={() => nav.pop()} />}>
      {LINES.map(([e, h, s], i) => (
        <Appear key={h} delay={i * 60}>
          <Card style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
            <T size={24} style={{ width: 32, textAlign: 'center' }}>{e}</T>
            <View style={{ flex: 1 }}>
              <T size={15.5} weight="semi">{h}</T>
              <T size={13.5} color={th.muted} style={{ marginTop: 2 }}>{s}</T>
            </View>
          </Card>
        </Appear>
      ))}
    </Screen>
  );
}
