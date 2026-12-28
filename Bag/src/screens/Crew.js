// 2.8: who's who in the harbour, what each one stands for and when they show up.
import React from 'react';
import { Share, View } from 'react-native';
import { incomeExpense } from '../lib/ledger';
import { periodOf, today } from '../lib/dates';
import { round2 } from '../lib/money';
import { useApp } from '../state/store';
import { useNav } from '../nav';
import { Button, Card, Row, T, useTheme } from '../ui/kit';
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
      <Button label="Share my month with the crew" kind="ghost" onPress={() => {
        const now = today();
        const ms = periodOf(now, 'month', { weekStart: app.data.weekStart === 0 ? 0 : app.data.weekStart || 1, monthStart: app.data.monthStartDay || 1 });
        const ie = incomeExpense(app.data, ms.from, now, app.flows);
        const kept = round2(ie.income - ie.expense);
        // Shares words only, never amounts or people's names, unless you add them.
        const msg = kept >= 0 ? 'Kai brought the pay in, Toru kept the bills first, and the harbour is up this month. 🐢⛵' : 'Doom came by this month, but Toru held on to the bills. Next month the tide turns. 🐢⛈️';
        Share.share({ message: `${msg}\n#MyMoneyCrew · made with Bag` }).catch(() => {});
      }} />
      <Card pad={0} style={{ paddingHorizontal: 16 }}>
        <Row first label="Activity" sub="How many crew and people at once, and how much moves" value={act === 'low' ? 'Low' : act === 'high' ? 'High' : 'Mid'} onPress={() => nav.push('settings')} />
      </Card>
    </View>
  );
}
