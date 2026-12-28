// The home screen widgets, drawn with react-native-android-widget.
// Bag (4x2 and bigger): the balance in the middle with one line under it,
// the balance line across the bottom with the jars in gold, Bank / Cash / 🫙
// pills, and Move, Count and + buttons. Faint money drawings sit behind it.
// Bag jar (2x2): what's in the jars and this month's saving.
// Bag small (2x1): everything in one row's height: the balance, what's free
// to spend (or wants left this week, or when pay comes when below 0), Bank · Cash · jar, and the line faint behind. No + button.
import React from 'react';
import { FlexWidget, OverlapWidget, SvgWidget, TextWidget } from 'react-native-android-widget';
import { drawingsSvg, harbourSvg, jarIconSvg, jarSvg, orbsSvg, wideLineSvg } from './model';

export const WIDGET_NAME = 'Bag';
export const JAR_WIDGET = 'BagJar';
export const SMALL_WIDGET = 'BagSmall';

const SERIF = 'Fraunces_400Regular';
const COLORS = {
  // 2.6: frosted glass. Sky by day, navy at night, with soft blue lights.
  light: {
    bg: '#EAF2FC', card: '#FFFFFFB8', ink: '#122036', muted: '#47607E', faint: '#6A7F98', border: '#FFFFFFCC',
    plus: '#2F7BFF', plusInk: '#FFFFFF', spark: '#2F7BFF', fut: '#7F93AD', in: '#1F8A5E', out: '#C2413A',
    askBg: '#FCEFD3E6', ask: '#8A5300', askBtn: '#E9A93A', askBtnInk: '#2A1A00',
    gold: '#C08A2A', goldSoft: '#FBF1DAE6', draw: '#C3CFDD', coin: '#DCC394', btn: '#FFFFFF99',
  },
  dark: {
    bg: '#040A1A', card: '#FFFFFF14', ink: '#EEF4FF', muted: '#9DB0CC', faint: '#6F84A3', border: '#FFFFFF24',
    plus: '#2F7BFF', plusInk: '#FFFFFF', spark: '#8FC2FF', fut: '#7F93AD', in: '#5CD6A0', out: '#FF8A80',
    askBg: '#F5C35B26', ask: '#F5C35B', askBtn: '#F5C35B', askBtnInk: '#2A2213',
    gold: '#F5C35B', goldSoft: '#F5C35B1F', draw: '#1A2A48', coin: '#3D3524', btn: '#FFFFFF1A',
  },
};

const link = (uri) => ({ clickAction: 'OPEN_URI', clickActionData: { uri } });

function Locked({ c }) {
  return (
    <FlexWidget {...link('bag://home')} style={{ height: 'match_parent', width: 'match_parent', backgroundColor: c.bg, borderRadius: 28, padding: 16, alignItems: 'center', justifyContent: 'center', flexGap: 6 }}>
      <TextWidget text="🔒" style={{ fontSize: 26 }} />
      <TextWidget text="Bag is locked" style={{ fontSize: 15, color: c.ink, fontFamily: SERIF }} />
      <TextWidget text="Tap to open" style={{ fontSize: 12, color: c.muted }} />
    </FlexWidget>
  );
}

function Btn({ c, uri, text, label, strong }) {
  return (
    <FlexWidget {...link(uri)} accessibilityLabel={label} style={{ width: 34, height: 34, borderRadius: 12, backgroundColor: strong ? c.plus : c.btn, alignItems: 'center', justifyContent: 'center' }}>
      <TextWidget text={text} style={{ fontSize: strong ? 20 : 15, color: strong ? c.plusInk : c.ink }} />
    </FlexWidget>
  );
}

function Body({ m, c, size }) {
  const W = Math.max(200, Math.round(size.width || 320));
  const H = Math.max(110, Math.round(size.height || 180));
  const tall = H >= 170;
  const comingRows = m.showComing ? (H >= 330 ? 2 : H >= 260 ? 1 : 0) : 0;
  const lineW = W - 28;
  const line = wideLineSvg(m.line, m.gold, { ink: c.spark, fut: c.fut, neg: c.out, goldColor: c.gold, width: lineW, height: tall ? 46 : 30 });
  const back = drawingsSvg(m.look, { color: c.draw, coin: c.coin, width: W, height: H });
  return (
    <OverlapWidget style={{ height: 'match_parent', width: 'match_parent', backgroundColor: c.bg, borderRadius: 30 }}>
      <SvgWidget svg={m.harbour ? harbourSvg({ width: W, height: H, dark: c === COLORS.dark, level: m.harbourLevel, storm: m.harbourStorm }) : orbsSvg({ width: W, height: H, dark: c === COLORS.dark })} style={{ height: 'match_parent', width: 'match_parent' }} />
      {m.harbour ? null : <SvgWidget svg={back} style={{ height: 'match_parent', width: 'match_parent' }} />}
      <FlexWidget style={{ height: 'match_parent', width: 'match_parent', borderRadius: 30, borderWidth: 1, borderColor: c.border, paddingHorizontal: 14, paddingVertical: 12, flexGap: tall ? 8 : 4 }}>
        <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', alignItems: 'center', flexGap: 6 }}>
          {m.groups.slice(0, 3).map((g) => (
            <FlexWidget key={g.id} {...link(g.link)} style={{ backgroundColor: g.id === 'savings' ? c.goldSoft : c.card, borderRadius: 11, paddingHorizontal: 9, paddingVertical: 6 }}>
              <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', flexGap: 4 }}>
                {g.id === 'savings' ? <SvgWidget svg={jarIconSvg(c.gold, 11)} style={{ width: 11, height: 13 }} /> : <TextWidget text={g.emoji} style={{ fontSize: 12 }} />}
                <TextWidget text={g.text.slice(g.emoji.length).trim()} style={{ fontSize: 12, color: g.negative ? c.out : g.id === 'savings' ? c.gold : c.ink }} maxLines={1} />
              </FlexWidget>
            </FlexWidget>
          ))}
          <FlexWidget style={{ flex: 1 }} />
          {W >= 300 ? <Btn c={c} uri="bag://add?type=transfer" text="⇄" label="Move money" /> : null}
          {W >= 260 ? <Btn c={c} uri="bag://check/cash" text="💵" label="Count your wallet" /> : null}
          <Btn c={c} uri="bag://add" text="+" label="Add record" strong />
        </FlexWidget>

        <FlexWidget {...link('bag://home')} style={{ width: 'match_parent', alignItems: 'center', flex: 1, justifyContent: 'center' }}>
          <TextWidget text={m.balanceText} style={{ fontSize: tall ? 34 : 28, color: m.balance < 0 ? c.out : c.ink, fontFamily: SERIF }} maxLines={1} adjustsFontSizeToFit />
          {m.underText && !m.paydayLine ? (
            <FlexWidget style={{ flexDirection: 'row', flexGap: 4 }}>
              {m.underValueText && !/^a day/.test(m.underText) ? <TextWidget text={m.underText} style={{ fontSize: 11.5, color: c.muted }} /> : null}
              {m.underValueText ? <TextWidget text={m.underValueText} style={{ fontSize: 11.5, color: m.underValue < 0 ? c.out : c.ink, fontWeight: '600' }} /> : null}
              {/^a day/.test(m.underText) ? <TextWidget text={m.underText} style={{ fontSize: 11.5, color: c.muted }} /> : null}
              {m.marginText && W >= 300 ? <TextWidget text={` · ${m.marginText}`} style={{ fontSize: 11.5, color: c.faint }} /> : null}
            </FlexWidget>
          ) : null}
          {m.paydayLine ? <TextWidget text={m.paydayLine} style={{ fontSize: 11.5, color: c.muted }} /> : !m.underText && m.second ? <TextWidget text={m.second} style={{ fontSize: 11.5, color: c.muted }} /> : null}
        </FlexWidget>

        <FlexWidget {...link('bag://home')} style={{ width: 'match_parent' }}>
          <SvgWidget svg={line} style={{ width: lineW, height: tall ? 46 : 30 }} />
        </FlexWidget>

        {comingRows && m.coming.length ? (
          <FlexWidget style={{ width: 'match_parent', flexGap: 6 }}>
            {m.coming.slice(0, comingRows).map((it) => (
              <FlexWidget key={it.key} {...link(it.link)} style={{ width: 'match_parent', flexDirection: 'row', alignItems: 'center', flexGap: 10, backgroundColor: it.ask ? c.askBg : c.card, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 7 }}>
                <TextWidget text={it.emoji} style={{ fontSize: 16 }} />
                <FlexWidget style={{ flex: 1 }}>
                  <TextWidget text={`${it.name} ${it.amount.replace(/^[+−]/, '')}`} style={{ fontSize: 12.5, color: c.ink }} maxLines={1} truncate="END" />
                  <TextWidget text={it.sub} style={{ fontSize: 11, color: it.ask ? c.ask : c.muted }} maxLines={1} />
                </FlexWidget>
                {it.ask ? (
                  <FlexWidget {...link(it.payLink)} accessibilityLabel={`Mark ${it.name} paid`} style={{ height: 30, paddingHorizontal: 12, borderRadius: 10, backgroundColor: c.askBtn, alignItems: 'center', justifyContent: 'center' }}>
                    <TextWidget text={it.payWord} style={{ fontSize: 12, color: c.askBtnInk, fontWeight: '600' }} />
                  </FlexWidget>
                ) : <TextWidget text={it.amount} style={{ fontSize: 12.5, color: it.kind === 'in' ? c.in : it.kind === 'out' ? c.out : c.ink }} />}
              </FlexWidget>
            ))}
          </FlexWidget>
        ) : null}
      </FlexWidget>
    </OverlapWidget>
  );
}

function Jar({ m, c }) {
  const ring = jarSvg(m.jarFill, { gold: c.gold, track: c.border, size: 64 });
  return (
    <OverlapWidget {...link('bag://savings')} style={{ height: 'match_parent', width: 'match_parent', backgroundColor: c.bg, borderRadius: 28 }}>
    <SvgWidget svg={m.harbour ? harbourSvg({ width: 160, height: 160, dark: c === COLORS.dark, level: Math.max(0.1, Math.min(0.7, m.jarFill || 0)), jar: true }) : orbsSvg({ width: 160, height: 160, dark: c === COLORS.dark })} style={{ height: 'match_parent', width: 'match_parent' }} />
    <FlexWidget {...link('bag://savings')} style={{ height: 'match_parent', width: 'match_parent', borderRadius: 28, borderWidth: 1, borderColor: c.border, padding: 12, alignItems: 'center', justifyContent: 'center', flexGap: 4 }}>
      <OverlapWidget style={{ width: 64, height: 64 }}>
        <SvgWidget svg={ring} style={{ width: 64, height: 64 }} />
        <FlexWidget style={{ width: 64, height: 64, alignItems: 'center', justifyContent: 'center' }}>
          <SvgWidget svg={jarIconSvg(c.gold, 24)} style={{ width: 24, height: 28 }} />
        </FlexWidget>
      </OverlapWidget>
      <TextWidget text={m.jarText} style={{ fontSize: 20, color: c.gold, fontFamily: SERIF }} maxLines={1} adjustsFontSizeToFit />
      <TextWidget text={m.jarGoalText || m.savedMonthText} style={{ fontSize: 11, color: c.muted }} maxLines={1} />
      <FlexWidget {...link('bag://add?type=transfer&to=jar')} style={{ marginTop: 2, backgroundColor: c.goldSoft, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 5 }}>
        <TextWidget text="+ Put in" style={{ fontSize: 12, color: c.gold, fontWeight: '600' }} />
      </FlexWidget>
    </FlexWidget>
    </OverlapWidget>
  );
}

function Small({ m, c, size }) {
  const W = Math.max(140, Math.round(size.width || 180));
  const H = Math.max(56, Math.round(size.height || 80));
  const line = wideLineSvg(m.line, null, { ink: c.spark, fut: c.fut, neg: c.out, goldColor: c.gold, width: W, height: Math.round(H * 0.4) });
  const big = H >= 100;
  return (
    <OverlapWidget {...link('bag://home')} style={{ height: 'match_parent', width: 'match_parent', backgroundColor: c.bg, borderRadius: 22 }}>
      <SvgWidget svg={m.harbour ? harbourSvg({ width: W, height: H, dark: c === COLORS.dark, level: m.harbourLevel, storm: m.harbourStorm }) : orbsSvg({ width: W, height: H, dark: c === COLORS.dark })} style={{ height: 'match_parent', width: 'match_parent' }} />
      <FlexWidget style={{ height: 'match_parent', width: 'match_parent', justifyContent: 'flex-end' }}>
        <SvgWidget svg={line.replace('<svg ', '<svg opacity="0.45" ')} style={{ width: W, height: Math.round(H * 0.4) }} />
      </FlexWidget>
      <FlexWidget {...link('bag://home')} style={{ height: 'match_parent', width: 'match_parent', borderRadius: 22, borderWidth: 1, borderColor: c.border, paddingHorizontal: 11, paddingVertical: 8, justifyContent: 'center' }}>
        <TextWidget text={m.balanceText} style={{ fontSize: big ? 30 : 22, color: m.balance < 0 ? c.out : c.ink, fontFamily: SERIF }} maxLines={1} adjustsFontSizeToFit />
        <FlexWidget style={{ flexDirection: 'row', marginTop: 2 }}>
          {m.smallShows === 'wants' ? (
            <>
              <TextWidget text="Wants left " style={{ fontSize: big ? 13 : 10.5, color: c.muted }} maxLines={1} />
              <TextWidget text={m.wantsText} style={{ fontSize: big ? 13 : 10.5, color: m.wantsLeft < 0 ? c.out : c.ink, fontWeight: '600' }} maxLines={1} />
              <TextWidget text=" this week" style={{ fontSize: big ? 13 : 10.5, color: c.muted }} maxLines={1} />
            </>
          ) : m.paydayLine ? (
            <TextWidget text={m.paydayLine} style={{ fontSize: big ? 13 : 10.5, color: c.muted }} maxLines={1} />
          ) : (
            <>
              <TextWidget text={m.spendText} style={{ fontSize: big ? 13 : 10.5, color: m.spend < 0 ? c.out : c.ink, fontWeight: '600' }} maxLines={1} />
              <TextWidget text=" to spend" style={{ fontSize: big ? 13 : 10.5, color: c.muted }} maxLines={1} />
            </>
          )}
        </FlexWidget>
        <FlexWidget style={{ flexDirection: 'row', flexGap: 4, marginTop: big ? 8 : 5 }}>
          {m.groups.slice(0, 3).map((g) => (
            <FlexWidget key={g.id} {...link(g.link)} style={{ flexDirection: 'row', alignItems: 'center', flexGap: 3, backgroundColor: c.card, borderRadius: 7, paddingHorizontal: 5, paddingVertical: 2 }}>
              {g.id === 'savings' ? <SvgWidget svg={jarIconSvg(c.gold, big ? 11 : 8)} style={{ width: big ? 11 : 8, height: big ? 13 : 10 }} /> : <TextWidget text={g.emoji} style={{ fontSize: big ? 12 : 9.5 }} />}
              <TextWidget text={g.text.slice(g.emoji.length).trim()} style={{ fontSize: big ? 12 : 9.5, color: g.negative ? c.out : g.id === 'savings' ? c.gold : c.ink }} maxLines={1} />
            </FlexWidget>
          ))}
        </FlexWidget>
      </FlexWidget>
    </OverlapWidget>
  );
}

// Light and dark versions; Android picks one to match the phone, unless
// Bag is set to always light or always dark.
export function renderBagWidget(model, size, themeMode, name = WIDGET_NAME) {
  const make = (k) => (model.locked ? <Locked c={COLORS[k]} /> : name === JAR_WIDGET ? <Jar m={model} c={COLORS[k]} /> : name === SMALL_WIDGET ? <Small m={model} c={COLORS[k]} size={size} /> : <Body m={model} c={COLORS[k]} size={size} />);
  if (themeMode === 'light') return make('light');
  if (themeMode === 'dark') return make('dark');
  return { light: make('light'), dark: make('dark') };
}
