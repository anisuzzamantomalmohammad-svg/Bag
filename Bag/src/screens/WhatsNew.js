// Shown once after updating to 2.6: what changed, in a few lines.
import React, { useEffect } from 'react';
import { View } from 'react-native';
import { useApp } from '../state/store';
import { useNav } from '../nav';
import { Button, Card, Screen, T, useTheme } from '../ui/kit';
import { Appear } from '../ui/live';

export const NEW_IN = '2.6';

const LINES = [
  ['✨', 'Glass and lights', 'A new look with soft blue lights. 9 dark and 4 light colours, Day & night, a new colour each day if you like. Settings › Look.'],
  ['🔤', 'Fraunces', 'Titles and numbers in Fraunces. Pick another font in Settings › Look.'],
  ['📊', 'Reports in four tabs', 'Overview, Spending, Budgets and Savings, with one Week / Month / Year bar. Compare lives in Overview.'],
  ['⚖️', 'Your split', 'Needs, wants and savings against your pay, at the top of Budgets. What if… on every budget.'],
  ['🧾', 'Items and places', 'Add the items in a shop, with quantity and price. Pick where you bought it, or let Bag guess when you\'re near.'],
  ['↩️', 'Refunds', 'A refund linked to a spend comes off that category instead of counting as income.'],
  ['💼', 'Payday plan', 'When pay lands, Bag shows the bills before next payday, your savings share and what\'s left a day.'],
  ['🏦', 'Import from bank', 'Bring in a CSV from ANZ, ASB, BNZ, Kiwibank or Westpac. Settings › Import from bank.'],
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
