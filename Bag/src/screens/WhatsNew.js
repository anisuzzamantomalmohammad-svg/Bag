// Shown once after updating: what changed in 2.8, in a few lines.
import React, { useEffect } from 'react';
import { View } from 'react-native';
import { useApp } from '../state/store';
import { useNav } from '../nav';
import { Button, Card, Screen, T, useTheme } from '../ui/kit';
import { Appear } from '../ui/live';

export const NEW_IN = '2.8.1';

const LINES = [
  ['⚙️', 'Settings, sorted', 'Nine sections, each on its own page: Account and sync, Money, Home screen, Home screen widget, Reminders, Look, Your data, Advanced and About.'],
  ['📱', 'A harbour widget', 'The widget gets the water and Toru too. Settings › Home screen widget shows a live preview.'],
  ['🎌', 'The crew, redrawn', 'Bigger heads, shining eyes, their own hair and props. They blink.'],
  ['🧑‍🤝‍🧑', 'People from your records', "Whoever owes you, or you owe, walks the promenade. Late and they're cross; paid back and they're happy."],
  ['⛵', 'Things that just happened', "Pay a bill and its boat sails off. Get paid back and the fisher pulls it in. Toru comes early for a bill you paid late last time."],
  ['🌴', 'Scenes on every tab', 'A jungle river on Records, money weather on Upcoming, and a scene for each Reports tab. Tilt your phone for depth.'],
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
