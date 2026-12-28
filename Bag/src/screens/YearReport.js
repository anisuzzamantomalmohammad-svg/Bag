// 2.7: Reports › Year report. Pick the year and what goes in, then Bag
// makes a PDF laid out like a formal report and opens the share sheet, so
// you can save it, print it or send it.
import React, { useMemo, useState } from 'react';
import { Platform, View } from 'react-native';
import { useApp } from '../state/store';
import { Button, Card, Chip, Chips, Row, Screen, Seg, T, useTheme } from '../ui/kit';
import { liveRecords } from '../lib/ledger';
import { today } from '../lib/dates';
import { yearReportHtml } from '../lib/yearReport';

export default function YearReport() {
  const app = useApp();
  const th = useTheme();
  const { data } = app;
  const now = today();
  const years = useMemo(() => {
    const s = new Set(liveRecords(data).map((r) => r.date.slice(0, 4)));
    s.add(now.slice(0, 4));
    return [...s].sort().reverse();
  }, [data.records]);
  const [year, setYear] = useState(now.slice(0, 4));
  const [part, setPart] = useState('both');
  const [busy, setBusy] = useState(false);
  const count = useMemo(() => liveRecords(data).filter((r) => r.date.slice(0, 4) === year).length, [data.records, year]);
  const make = async () => {
    setBusy(true);
    try {
      const html = yearReportHtml(data, year, { part, now, homePerUnit: app.homePerUnit, name: data.ownerName || (data.google && data.google.name) || '' });
      const Print = require('expo-print');
      if (Platform.OS === 'web') { await Print.printAsync({ html }); return; }
      const { uri } = await Print.printToFileAsync({ html, base64: false });
      const Sharing = require('expo-sharing');
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: `Bag annual report ${year}`, UTI: 'com.adobe.pdf' });
      else app.showToast('PDF made, but this phone has nothing to share it with');
    } catch (e) {
      app.showToast("Couldn't make the PDF. Try again.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Screen title="Year report" footer={<Button label={busy ? 'Making the PDF…' : `Make the ${year} PDF`} icon="file-text" disabled={busy || !count} onPress={make} />}>
      <T size={13} color={th.muted} style={{ marginHorizontal: 4 }}>A formal report of your year: a cover, contents, numbered sections with charts and tables, then every record. It's made on this phone and opens the share sheet, so you can save, print or send it.</T>
      <T size={11} weight="semi" color={th.faint} style={{ letterSpacing: 1.4, marginTop: 4 }}>YEAR</T>
      <Chips>{years.map((y) => <Chip key={y} label={y === now.slice(0, 4) ? `${y} so far` : y} on={y === year} onPress={() => setYear(y)} />)}</Chips>
      <T size={11} weight="semi" color={th.faint} style={{ letterSpacing: 1.4, marginTop: 4 }}>WHAT GOES IN</T>
      <Seg items={[{ id: 'both', label: 'Everything' }, { id: 'analytics', label: 'Analytics' }, { id: 'records', label: 'Records' }]} value={part} onChange={setPart} />
      <Card pad={0} style={{ paddingHorizontal: 16 }}>
        {part !== 'records' ? (
          <>
            <Row first label="1. Summary" sub="In, out, kept, accounts at the start and end, best and worst month" chevron={false} />
            <Row label="2. Month by month" sub="A chart and a table" chevron={false} />
            <Row label="3. Categories" sub="Totals, shares and each month" chevron={false} />
            <Row label="4–12. Split, budgets, accounts, debts, subscriptions, shops, transfers, habits, the year in the harbour" chevron={false} />
          </>
        ) : null}
        {part !== 'analytics' ? <Row first={part === 'records'} label="Appendix A. Every record" sub={`${count} records in ${year}, month by month, items and notes underneath`} chevron={false} /> : null}
        <Row label="Appendix B. How the figures are worked out" chevron={false} />
      </Card>
      {!count ? <T size={13} color={th.faint} center>No records in {year}.</T> : null}
    </Screen>
  );
}
