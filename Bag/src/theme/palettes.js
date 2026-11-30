// Light and dark colours. Every colour keeps one meaning in both:
// green money in, red money out or a problem, amber a heads-up, the accent
// for what's selected. "Blue and orange" swaps the money colours for eyes
// that mix up red and green.
import { ACCENTS } from '../data/defaults';

// Slate and ice. Light is Deen's "Slate" palette; dark is deep slate with an
// ice-blue arch.
const LIGHT = {
  mode: 'light',
  bg: '#F1F3F6', card: '#FFFFFF', soft: '#E7EBF0', track: '#E3E8EE', line: '#E3E8EE', lineStrong: '#D3DAE3',
  ink: '#18202B', muted: '#4A5768', faint: '#6B7888', faint2: '#8391A3', disabled: '#A6B1BE',
  warn: '#8A5300', warnSoft: '#FCEFD3', warnBorder: '#F0D9A0', warnBtn: '#E9A93A', warnBtnInk: '#2A1A00', warnBar: '#D97706', danger: '#C0392B', dangerSoft: '#FBEFEE', catBar: '#A6B1BE',
  overlay: 'rgba(26,34,48,0.4)', statusBar: 'dark-content', tabBg: 'rgba(255,255,255,0.94)', chipOn: '#3B4B5E', chipOnInk: '#F4F6F9', segOn: '#FFFFFF',
  importSoft: '#E4F2EA', importInk: '#2E8A5E',
  // A faint colour at the top of each tab, so you know where you are.
  tints: { Home: '#DCE8F6', Records: '#E2E4F7', Upcoming: '#F7E2E6', Reports: '#E9E2F7' },
  gold: '#C9902E', goldSoft: '#FBF1DA', lineA: '#3B6EA8', lineB: '#1E8C9C', area: '#2A9AAA', lineP: '#7B5CC9', lineIn: '#1E8C9C', glowA: '#5EC8D8', glowB: '#B79CF0', dot: '#18202B', dotRing: '#F1F3F6',
  roseA: '#FBE9EA', roseB: '#F7F1F4', roseBorder: '#F0D3D6', plusA: '#55697F', plusB: '#2F3D4E', plusInk: '#FFFFFF',
  pinBg: '#FCEBD8', barA: '#D5DCE5', barB: '#E6EAF0', barOnA: '#55697F', barOnB: '#2F3D4E',
};

const DARK = {
  mode: 'dark',
  bg: '#0E131A', card: '#151C25', soft: '#1C2430', track: '#151C25', line: '#212A35', lineStrong: '#2A3441',
  ink: '#EEF2F6', muted: '#9AA7B6', faint: '#6F7D8D', faint2: '#5D6B7D', disabled: '#4E5B6B',
  warn: '#F5C35B', warnSoft: '#2E2615', warnBorder: '#4A3B17', warnBtn: '#F5C35B', warnBtnInk: '#2A2213', warnBar: '#F59E0B', danger: '#F0857E', dangerSoft: '#3A2226', catBar: '#4E5B6B',
  overlay: 'rgba(0,0,0,0.55)', statusBar: 'light-content', tabBg: 'rgba(21,28,37,0.94)', chipOn: '#D6E3F0', chipOnInk: '#0E131A', segOn: '#1C2430',
  importSoft: '#16302A', importInk: '#5CC79A',
  tints: { Home: '#18263A', Records: '#1A2338', Upcoming: '#2A1C22', Reports: '#20203A' },
  gold: '#F5C35B', goldSoft: '#2E2615', lineA: '#7FB2F0', lineB: '#5EC8D8', area: '#5EC8D8', lineP: '#B79CF0', lineIn: '#5EC8D8', glowA: '#5EC8D8', glowB: '#B79CF0', dot: '#EEF2F6', dotRing: '#0E131A',
  roseA: '#2A1E22', roseB: '#17181F', roseBorder: '#3A2A2E', plusA: '#EEF4FA', plusB: '#A9C1DA', plusInk: '#0E131A',
  pinBg: '#2A2018', barA: '#2A3542', barB: '#1E2733', barOnA: '#EEF4FA', barOnB: '#9FB8D3',
};

const MONEY = {
  greenRed: { light: { in: '#2E8A5E', out: '#C0392B' }, dark: { in: '#5CC79A', out: '#F0857E' } },
  blueOrange: { light: { in: '#1D4ED8', out: '#C2410C' }, dark: { in: '#8AB4FF', out: '#FB923C' } },
};

const PLANNED = {
  slate: ['#C9D3DF', '#33404F'],
  blue: ['#BFD0F8', '#2C3E6B'], teal: ['#A7E3D9', '#1F4D47'], purple: ['#D9CCF7', '#3B2F63'], pink: ['#F6C3D8', '#5A2A42'], ink: ['#D4D4CF', '#3A3A40'],
};

const FILL = {
  slate: ['#3B4B5E', '#D6E3F0', null],
  blue: ['#1D4ED8', '#2F5BEA', '#FFFFFF'], teal: ['#0F766E', '#0F766E', '#FFFFFF'], purple: ['#6D28D9', '#7C3AED', '#FFFFFF'],
  pink: ['#BE185D', '#DB2777', '#FFFFFF'], ink: ['#18181B', '#F4F4F5', null],
};

// Deen-style colour sets: a tinted deep ground with a slightly lighter band at
// the top of each screen, warm off-white text, gold for the jars. Cards sit
// a step above the ground with a thin line round them. Every token is mixed
// from a few base colours, so each set has every key the app uses.
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => { const x = hex(a); const y = hex(b); return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')}`; };
const rgba = (h, o) => { const [r, g, b] = hex(h); return `rgba(${r},${g},${b},${o})`; };

export const PALETTES = {
  teal: { name: 'Deep teal', dark: true, bg: '#0C2229', bg2: '#10303A', ink: '#EEF1E8', gold: '#E3B65C', in: '#4CC3A0', out: '#F0857E', blue: '#7FC8D8', purple: '#B9A4F2', link: '#9FD3DE' },
  lapis: { name: 'Lapis', dark: true, bg: '#0E1A3A', bg2: '#13224A', ink: '#EEE6D3', gold: '#E3B65C', in: '#43C793', out: '#F2766F', blue: '#86B8F0', purple: '#B9A4F2', link: '#A9C4EE' },
  charcoal: { name: 'Charcoal', dark: true, bg: '#151618', bg2: '#1C1D20', ink: '#ECE7DD', gold: '#E0B860', in: '#4BBF8A', out: '#F2766F', blue: '#8FC3D6', purple: '#B9A4F2', link: '#C9D3DF' },
  slate: { name: 'Slate', dark: true, base: true },
  paper: { name: 'Paper', dark: false, bg: '#F6F4EF', bg2: '#ECE8DF', ink: '#222222', gold: '#A6761C', in: '#1E8A5E', out: '#C0392B', blue: '#2D6E8E', purple: '#6D4FC0', link: '#2D5E8E' },
  slateLight: { name: 'Slate', dark: false, base: true },
};
export const DARK_SETS = ['teal', 'lapis', 'charcoal', 'slate'];
export const LIGHT_SETS = ['slateLight', 'paper'];

function fromSet(p) {
  const d = p.dark;
  const card = d ? mix(p.bg, p.ink, 0.055) : mix(p.bg, '#FFFFFF', 0.7);
  return {
    mode: d ? 'dark' : 'light',
    bg: p.bg, bg2: p.bg2, card, soft: d ? mix(p.bg, p.ink, 0.1) : mix(p.bg, p.ink, 0.05), track: d ? mix(p.bg, p.ink, 0.08) : mix(p.bg, p.ink, 0.07),
    line: d ? mix(p.bg, p.ink, 0.13) : mix(p.bg, p.ink, 0.11), lineStrong: d ? mix(p.bg, p.ink, 0.2) : mix(p.bg, p.ink, 0.17), cardBorder: d ? mix(p.bg, p.ink, 0.13) : mix(p.bg, p.ink, 0.1),
    ink: p.ink, muted: mix(p.bg, p.ink, 0.66), faint: mix(p.bg, p.ink, d ? 0.52 : 0.58), faint2: mix(p.bg, p.ink, d ? 0.4 : 0.46), disabled: mix(p.bg, p.ink, 0.32),
    warn: d ? p.gold : '#8A5300', warnSoft: mix(p.bg, p.gold, d ? 0.14 : 0.16), warnBorder: mix(p.bg, p.gold, d ? 0.32 : 0.4), warnBtn: d ? p.gold : '#E9A93A', warnBtnInk: d ? p.bg : '#2A1A00', warnBar: d ? '#F59E0B' : '#D97706',
    danger: p.out, dangerSoft: mix(p.bg, p.out, 0.14), catBar: mix(p.bg, p.ink, 0.32),
    overlay: d ? 'rgba(0,0,0,0.55)' : rgba(p.ink, 0.35), statusBar: d ? 'light-content' : 'dark-content', tabBg: rgba(card, 0.95), chipOn: p.ink, chipOnInk: p.bg, segOn: mix(p.bg, p.ink, d ? 0.14 : 0.0),
    importSoft: mix(p.bg, p.in, 0.14), importInk: p.in,
    // The band at the top of every tab, like Deen's.
    tints: { Home: p.bg2, Records: p.bg2, Upcoming: p.bg2, Reports: p.bg2 },
    gold: p.gold, goldSoft: mix(p.bg, p.gold, 0.14), lineA: p.blue, lineB: p.blue, area: p.blue, lineP: p.purple, lineIn: p.blue, glowA: p.blue, glowB: p.purple, dot: p.ink, dotRing: p.bg,
    roseA: mix(p.bg, p.out, 0.1), roseB: mix(p.bg, p.ink, 0.03), roseBorder: mix(p.bg, p.out, 0.25), plusA: p.ink, plusB: mix(p.ink, p.bg, 0.25), plusInk: p.bg,
    pinBg: mix(p.bg, p.gold, 0.16), barA: mix(p.bg, p.ink, 0.16), barB: mix(p.bg, p.ink, 0.09), barOnA: p.ink, barOnB: mix(p.ink, p.bg, 0.3),
    money: { in: p.in, out: p.out }, link: p.link,
  };
}

export function resolveTheme({ mode = 'light', accent = 'slate', money = 'greenRed', textSize = 1, darkSet = 'teal', lightSet = 'slateLight' } = {}) {
  const set = PALETTES[mode === 'dark' ? (PALETTES[darkSet] && PALETTES[darkSet].dark ? darkSet : 'teal') : (PALETTES[lightSet] && !PALETTES[lightSet].dark ? lightSet : 'slateLight')];
  if (!set.base) {
    const t = fromSet(set);
    const dark = set.dark;
    const a = ACCENTS[accent] || ACCENTS.slate;
    const m = money === 'blueOrange' ? MONEY.blueOrange[dark ? 'dark' : 'light'] : t.money;
    const p = PLANNED[accent] || PLANNED.slate;
    const ownAccent = accent === 'slate';
    return {
      ...t,
      accent: ownAccent ? t.link : dark ? a.dark : a.light,
      accentSoft: ownAccent ? mix(set.bg, set.link, 0.16) : dark ? a.softDark : a.soft,
      accentFill: t.ink, onAccent: set.bg,
      // Deen's arch: the text colour as a fill, the ground colour on it.
      arch: t.ink, archInk: set.bg, archSub: mix(set.ink, set.bg, 0.3),
      planned: ownAccent ? mix(set.bg, set.ink, 0.22) : dark ? p[1] : p[0],
      in: m.in, out: m.out, textScale: textSize,
    };
  }
  return resolveBase({ mode, accent, money, textSize });
}

function resolveBase({ mode = 'light', accent = 'slate', money = 'greenRed', textSize = 1 } = {}) {
  const dark = mode === 'dark';
  const base = dark ? DARK : LIGHT;
  const a = ACCENTS[accent] || ACCENTS.slate;
  const m = (MONEY[money] || MONEY.greenRed)[dark ? 'dark' : 'light'];
  const p = PLANNED[accent] || PLANNED.slate;
  const f = FILL[accent] || FILL.slate;
  const fill = dark ? f[1] : f[0];
  const onFill = f[2] || (dark ? '#121821' : '#FFFFFF');
  return {
    ...base,
    accent: dark ? a.dark : a.light,
    accentSoft: dark ? a.softDark : a.soft,
    accentFill: fill,
    onAccent: onFill,
    // The arch behind the balance, like Deen's prayer card.
    arch: fill,
    archInk: onFill,
    archSub: accent === 'slate' ? (dark ? '#3B4B5E' : '#D6E3F0') : dark ? 'rgba(18,24,33,0.7)' : 'rgba(255,255,255,0.78)',
    planned: dark ? p[1] : p[0],
    in: m.in,
    out: m.out,
    textScale: textSize,
  };
}
