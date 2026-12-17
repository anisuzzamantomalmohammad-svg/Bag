// Reminders: Upcoming cash out a set number of days before it's due, "Did
// you pay it?" (or "Did it arrive?") on the day, and money owed to you on its
// due date. Every alert has a fixed id (kind + record or repeat + date),
// so scheduling again replaces it instead of adding a second one, and only
// one scheduling run happens at a time. Paying a bill reschedules, which
// drops its reminder. Taps open the right screen; there are no buttons in
// the notification itself.
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { addDays, fmtDate, lastDayOfMonth, parseYmd, relative, ymd } from './dates';
import { fmtMoney } from './money';
import { budgetStatus, displayName, isOpen, isPending, live, liveRecords } from './ledger';
import { forecast, monthRecap, paydaysBetween, perDay } from './plan';
import { splitOf, splitWeek } from './split';
import { nextDates } from './repeats';

export const CHANNEL = 'bag-reminders';
const PREFIX = 'bag-';
let queue = Promise.resolve();

export async function ensureChannel() {
  if (Platform.OS !== 'android') return;
  try {
    await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Reminders', importance: Notifications.AndroidImportance.DEFAULT });
  } catch (e) {
    // older Android
  }
}

export async function askPermission() {
  try {
    const cur = await Notifications.getPermissionsAsync();
    if (cur.granted) return true;
    const res = await Notifications.requestPermissionsAsync();
    return !!res.granted;
  } catch (e) {
    return false;
  }
}

function at(dateYmd, time) {
  const d = parseYmd(dateYmd);
  const [h, m] = String(time || '09:00').split(':').map(Number);
  d.setHours(h || 9, m || 0, 0, 0);
  return d;
}

export function plan(data, now = new Date()) {
  const r = data.reminders || {};
  if (r.on === false) return [];
  const home = data.homeCurrency || 'NZD';
  const today = ymd(now);
  const out = [];
  const add = (id, date, title, body, payload) => {
    if (date.getTime() <= now.getTime() + 30000) return;
    out.push({ id: `${PREFIX}${id}`, date, title, body, payload });
  };
  const days = Number.isFinite(Number(r.billDays)) ? Number(r.billDays) : 2;
  const until = addDays(today, 30);
  // One Upcoming thing on its day: ahead of time for cash out, then the ask.
  const remind = (key, t, d, payload) => {
    const money = fmtMoney(t.amount, t.currency, home);
    const name = displayName(t, data) || 'it';
    if (t.type === 'expense' && days > 0) {
      const early = addDays(d, -days);
      if (early >= today) add(`due-${key}`, at(early, r.time), `${name} is due ${relative(d, early)}`, `${money} · ${fmtDate(d, { weekday: true, year: false })}`, payload);
    }
    if (r.repeats === false) return;
    const toJar = t.type === 'transfer' && (data.accounts || {})[t.toAccountId] && data.accounts[t.toAccountId].kind === 'savings';
    const title = t.type === 'income' ? `Did ${name} arrive?` : toJar ? `🫙 Did you save ${money}?` : t.type === 'transfer' ? `Did you move ${money}?` : `Did you pay ${name}?`;
    add(`ask-${key}`, at(d, r.time), title, `${money} · tap to say yes`, payload);
  };
  liveRecords(data).forEach((rec) => {
    if (isPending(rec)) {
      if (rec.date >= today && rec.date <= until) remind(rec.id, rec, rec.date, { type: 'pay', id: rec.id });
      return;
    }
    if (!isOpen(rec) || !rec.dueDate) return;
    const money = fmtMoney(rec.amount, rec.currency, home);
    if (rec.type === 'iowe') {
      let fire = days > 0 ? addDays(rec.dueDate, -days) : rec.dueDate;
      if (fire < today && rec.dueDate >= today) fire = today;
      add(`bill-${rec.id}`, at(fire, r.time), `You owe ${rec.who || 'someone'} ${money}`, `${rec.name || 'Borrowed'} · due ${fmtDate(rec.dueDate, { weekday: true, year: false })}`, { type: 'record', id: rec.id });
    } else if (r.owed !== false) {
      add(`owed-${rec.id}`, at(rec.dueDate, r.time), `${rec.who || 'Someone'} owes you ${money}`, `${rec.name || 'Lent'} · due today`, { type: 'record', id: rec.id });
    }
  });
  Object.values(data.repeats || {}).forEach((rep) => {
    if (!rep || rep.deleted || rep.paused) return;
    const t = rep.template || {};
    if (t.type !== 'expense' && t.type !== 'income' && t.type !== 'transfer') return;
    nextDates(rep, today, until).forEach((d) => {
      if ((data.records || {})[`rep_${rep.id}_${d}`]) return;
      remind(`rep-${rep.id}-${d}`, t, d, { type: 'confirm', repeatId: rep.id, date: d });
    });
  });
  // Payday: on the day, ask how much came in.
  if (r.payday !== false) {
    const done = data.paydayDone || {};
    paydaysBetween(data, today, until).forEach((x) => {
      if (done[x.key]) return;
      const it = x.item;
      const rough = it.amount && !it.unsure ? ` About ${fmtMoney(it.amount, home, home)}?` : '';
      add(`payday-${x.key}`, at(x.date, r.time), `💰 Payday: ${it.name || 'Pay'}`, `How much came in?${rough}`, { type: 'payday' });
    });
  }
  // On the 1st: how last month went.
  if (r.monthly !== false) {
    const d = parseYmd(today);
    const first = ymd(new Date(d.getFullYear(), d.getMonth() + 1, 1));
    // Month recap: worked out now and again every time something changes,
    // so on the 1st it says how the month that just ended went.
    const m = today.slice(0, 7);
    let body = 'See how last month went and what you saved';
    let title = 'New month in Bag';
    try {
      const x = monthRecap(data, m, { now: today });
      const top = x.top[0] && x.top[0].cat ? ` ${x.top[0].cat.name} was ${x.top[0].pct}% of it.` : '';
      title = `Bag · ${parseYmd(`${m}-01`).toLocaleString('en-NZ', { month: 'long' })}`;
      const sp = splitOf(data, `${m}-01`, lastDayOfMonth(m), {});
      const splitLine = sp.pay > 0 ? ` Needs ${sp.pct.needs}%, wants ${sp.pct.wants}%, saved ${sp.pct.savings}% of pay (aim ${sp.aim.needs}/${sp.aim.wants}/${sp.aim.savings}).` : '';
      body = `Spent ${fmtMoney(x.expense, home, home)}, kept ${fmtMoney(x.kept, home, home)}${x.jars > 0 ? `, ${fmtMoney(x.jars, home, home)} into the jars` : ''}.${top}${splitLine}`;
    } catch (e) {
      // keep the plain one
    }
    add(`month-${first}`, at(first, r.time), title, body, { type: 'recap', month: m });
  }
  // A nudge at most once a week (Sunday evening): a budget close to running out.
  if (r.nudges !== false) {
    const d = parseYmd(today);
    const sun = addDays(today, (7 - d.getDay()) % 7 || 7);
    const tight = live(data.budgets || {}).map((b) => ({ b, st: budgetStatus(data, b, { now: today }) }))
      .filter((x) => x.st && x.st.limit > 0 && x.st.spent / x.st.limit >= 0.8)
      .sort((a, b) => b.st.spent / b.st.limit - a.st.spent / a.st.limit)[0];
    if (tight) {
      const c = (data.categories || {})[tight.b.categoryId];
      const left = Math.max(0, tight.st.limit - tight.st.spent);
      add(`nudge-${sun}`, at(sun, '18:00'), `${c ? `${c.emoji} ${c.name}` : 'A budget'} is nearly used`, `${fmtMoney(left, home, home)} left this ${tight.b.period === 'week' ? 'week' : 'month'}`, { type: 'plan' });
    }
  }
  // Sunday check-in at 7pm: the week so far in one line.
  if (r.sunday !== false) {
    try {
      const d = parseYmd(today);
      const sun = addDays(today, (7 - d.getDay()) % 7);
      const wk = splitWeek(data, sun);
      const sp = splitOf(data, wk.from, sun, {});
      const spent = sp.needs + sp.wants;
      const jar = sp.jars > 0 ? `${fmtMoney(sp.jars, home, home)} into the jar` : 'nothing into the jar yet';
      add(`sunday-${sun}`, at(sun, '19:00'), 'Bag · Your week', `Spent ${fmtMoney(spent, home, home)} · wants ${fmtMoney(sp.wants, home, home)} of ${fmtMoney(sp.target.wants, home, home)} · ${jar}.`, { type: 'plan' });
    } catch (e) {
      // a nice-to-have
    }
  }
  // 2.7: a free trial about to start charging, 2 days before it ends.
  live(data.repeats || {}).forEach((rep) => {
    if (!rep.trialEnds || rep.paused) return;
    const t = rep.template || {};
    const warn = addDays(rep.trialEnds, -2);
    if (warn >= today && warn <= until) add(`trial-${rep.id}-${rep.trialEnds}`, at(warn, r.time), `${t.name || 'A free trial'} starts charging in 2 days`, `Then ${fmtMoney(t.amount, t.currency, home)} ${rep.freq === 'year' ? 'a year' : rep.freq === 'week' ? 'a week' : 'a month'}. Cancel before ${parseYmd(rep.trialEnds).toLocaleString('en-NZ', { weekday: 'long' })} if you don't want it.`, { type: 'repeat', id: rep.id });
  });
  // 2.7: Friday at 5, how much the weekend can take and keep you on plan.
  if (r.nudges !== false) {
    try {
      const d = parseYmd(today);
      const fri = addDays(today, (5 - d.getDay() + 7) % 7);
      const pd = perDay(data, { now: fri });
      if (pd && pd.each > 0) add(`weekend-${fri}`, at(fri, '17:00'), 'Bag · This weekend', `About ${fmtMoney(pd.each * Math.min(3, pd.days), home, home)} for Friday to Sunday keeps you on plan until payday.`, { type: 'home' });
    } catch (e) {
      // a nice-to-have
    }
  }
  // 1 January: your year in Bag is ready.
  if (r.recap !== false) {
    const y = Number(today.slice(0, 4));
    const jan1 = `${y + 1}-01-01`;
    if (addDays(today, 60) >= jan1) add(`year-${y}`, at(jan1, '10:00'), `Bag · ${y} in Bag`, 'Your year in one page: in, out, kept, your top 3 and your best streak. Open Reports to see it.', { type: 'reports' });
  }
  // Low balance: a few days before the bank looks like going below 0.
  const lw = data.lowWarn || {};
  if (lw.on !== false) {
    try {
      const fc = forecast(data, { now: today, days: 45 });
      if (fc && fc.firstNeg && fc.firstNeg > today) {
        let fire = addDays(fc.firstNeg, -(Number(lw.days) || 3));
        if (fire < today) fire = today;
        const x = fc.days[fc.firstNeg];
        add(`low-${fc.account.id}-${fc.firstNeg}`, at(fire, r.time), `⚠️ ${fc.account.name} may go below 0 ${relative(fc.firstNeg, fire)}`, `About ${fmtMoney(x ? x.end : 0, home, home)} by ${fmtDate(fc.firstNeg, { weekday: true, year: false })}. Tap to see the days.`, { type: 'upcoming', day: fc.firstNeg });
      }
    } catch (e) {
      // the forecast is a nice-to-have
    }
  }
  // 9pm "log today?": only on days with nothing added. Adding something
  // reschedules, which drops that day's one.
  const ev = data.evening || {};
  if (ev.on !== false) {
    const added = new Set();
    liveRecords(data).forEach((rec) => { if (rec.createdAt) added.add(ymd(new Date(rec.createdAt))); });
    for (let k = 0; k < 7; k += 1) {
      const d = addDays(today, k);
      if (added.has(d)) continue;
      add(`evening-${d}`, at(d, ev.time || '21:00'), 'Anything to add today?', 'Nothing in Bag yet today. A coffee, a bus fare?', { type: 'add' });
    }
  }
  return out.sort((a, b) => a.date - b.date).slice(0, 60);
}

async function run(data) {
  const all = await Notifications.getAllScheduledNotificationsAsync().catch(() => []);
  await Promise.all(all.filter((n) => String(n.identifier || '').startsWith(PREFIX)).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier).catch(() => {})));
  const items = plan(data);
  if (!items.length) return;
  await ensureChannel();
  for (const it of items) {
    await Notifications.scheduleNotificationAsync({
      identifier: it.id,
      content: { title: it.title, body: it.body, data: it.payload },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: it.date, channelId: CHANNEL },
    }).catch(() => {});
  }
}

export function scheduleAll(data) {
  if (Platform.OS === 'web') return Promise.resolve();
  queue = queue.then(() => run(data)).catch(() => {});
  return queue;
}

// Shown straight away, e.g. "Wants is over this week".
export async function notifyNow(title, body, data = {}) {
  if (Platform.OS === 'web') return;
  try {
    await ensureChannel();
    await Notifications.scheduleNotificationAsync({ content: { title, body, data }, trigger: null });
  } catch (e) {
    // no permission: the card in Bag still shows it
  }
}
