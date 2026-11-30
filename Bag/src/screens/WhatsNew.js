// Shown once after updating to 2.5: what changed, in a few lines.
import React, { useEffect } from 'react';
import { View } from 'react-native';
import { useApp } from '../state/store';
import { useNav } from '../nav';
import { Button, Card, Screen, T, useTheme } from '../ui/kit';
import { Appear } from '../ui/live';

export const NEW_IN = '2.5';

const LINES = [
  ['🎨', 'New colours', 'Deep teal by default, like Deen. Lapis, Charcoal, Slate or Paper in Settings › Look.'],
  ['💼', 'Pay on the graph', 'Your payday shows on the Home graph as a step up, next to rent.'],
  ['🗓', 'Past days', 'The calendar shows what Bank really had each day. Tap one for its records.'],
  ['▲', 'More or less', 'Reports says if you spent more than last month and than your average, per category too.'],
  ['🫙', 'Savings in Records', 'Money into a jar shows as its own number, with a gold piece in the bar.'],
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
