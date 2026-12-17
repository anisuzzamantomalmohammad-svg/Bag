// 2.7: Ask Bag. Type a plain question; the answer comes from your records
// on this phone. Nothing leaves it.
import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useApp } from '../state/store';
import { useNav } from '../nav';
import { Button, Card, Chip, Chips, Field, Screen, T, useTheme } from '../ui/kit';
import { ask, ASK_EXAMPLES } from '../lib/ask';

export default function AskScreen() {
  const app = useApp();
  const nav = useNav();
  const th = useTheme();
  const [q, setQ] = useState('');
  const a = useMemo(() => (q.trim().length > 1 ? ask(app.data, q, { flows: app.flows, money: app.money, homePerUnit: app.homePerUnit }) : null), [q, app.flows, app.data.records, app.money]);
  const see = () => {
    if (!a || a.none) return;
    if (a.categoryId) nav.push('category', { id: a.categoryId, from: a.from, to: a.to });
    else nav.setTab('Records', { q: a.q || null, from: a.from > '0000-01-01' ? a.from : null, to: a.to });
  };
  return (
    <Screen title="Ask Bag" world="forest">
      <Field value={q} onChangeText={setQ} placeholder="coffee this year" autoFocus autoCorrect={false} accessibilityLabel="Ask a question" />
      <Chips>
        {ASK_EXAMPLES.map((x) => <Chip key={x} label={x} on={q === x} onPress={() => setQ(x)} />)}
      </Chips>
      {a && !a.none ? (
        <Card style={{ gap: 6 }}>
          <T size={12.5} color={th.faint}>{a.title}</T>
          <T serif size={28}>{a.value}</T>
          {a.lines.map((l) => <T key={l} size={13.5} color={th.muted}>{l}</T>)}
          <Button small kind="secondary" label="See the records" onPress={see} style={{ marginTop: 6, alignSelf: 'flex-start' }} />
        </Card>
      ) : a && a.none ? (
        <Card><T size={14} color={th.muted}>{a.hint}</T></Card>
      ) : (
        <T size={13} color={th.faint} style={{ marginHorizontal: 4 }}>Ask about a category, a shop, a person or a month in plain words. Bag answers from your own records, offline. It won't guess: if it can't tell, it says so.</T>
      )}
    </Screen>
  );
}
