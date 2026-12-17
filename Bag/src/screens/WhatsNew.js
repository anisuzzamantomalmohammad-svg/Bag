// Shown once after updating: what changed in 2.7, in a few lines.
import React, { useEffect } from 'react';
import { View } from 'react-native';
import { useApp } from '../state/store';
import { useNav } from '../nav';
import { Button, Card, Screen, T, useTheme } from '../ui/kit';
import { Appear } from '../ui/live';

export const NEW_IN = '2.7';

const LINES = [
  ['🌊', 'A world behind each screen', 'The coins are gone. Home has a night sea with a lighthouse, Records a forest river, Upcoming a dawn sky, Spending a rainy city, Savings an aurora. The light follows the time of day.'],
  ['〰️', 'Your balance as a tide', 'Three layers of water: everything you have, this week or month, and the jars. Paydays and bills float on it. The past is calm, the future rolls.'],
  ['🪟', 'Strong glass', 'Cards are nearly solid now and the grey text is brighter, so everything reads clearly. Settings › Look › Glass if you want the clear look back.'],
  ['⚖️', 'Your split, fixed', 'Needs, Wants and Savings are pools. Tap one for its own page with every record. Only the pill opens Customise. ‹ › go back through months and weeks.'],
  ['🏙', 'Pictures that mean something', 'Spending is a city (a building a day), budgets are sea walls, jars fill up, goals are a climb, debts are a bridge, what you kept is a balloon, subscriptions orbit.'],
  ['📍', 'Near you works', 'Location now asks properly, gives up after 10 seconds, remembers where each place is and shows shops nearby.'],
  ['💼', 'Payday plan, step by step', 'Tick each bill as set aside and move your savings in one tap. Tap again to undo.'],
  ['⏰', 'Free trial alarm', 'Mark a subscription as a free trial and Bag reminds you 2 days before it starts charging.'],
  ['🌤', 'Money weather and no-spend days', 'Upcoming shows the week ahead as weather and stars each day you spent nothing on wants. On Fridays, what the weekend can take.'],
  ['🌏', 'Sent abroad', 'Turn on Sent abroad in Add and Bag shows what the transfer really cost against the market rate, and which service is cheapest.'],
  ['💬', 'Ask Bag', 'On Records, ask in plain words: "coffee this year", "biggest month". It answers from your records, offline.'],
  ['🙈', 'Hide amounts', 'The eye on Home turns every amount into dots, widget too.'],
  ['📈', 'Price watch, month story, year report', 'Items that went up, your month as a 6-screen story on the 1st, and a full year report PDF with every record.'],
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
