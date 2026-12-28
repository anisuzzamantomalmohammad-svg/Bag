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

// The 2.6 colours. Each set has its ground (bg, bg2), text, money colours and
// four soft lights (orbs) that drift behind the glass cards. "calm" sets are
// for night: the lights stay dim and still. Older sets stay so a saved choice
// still works, but only the 2.6 ones are offered in Settings.
export const PALETTES = {
  glass: { name: 'Blue glass', dark: true, bg: '#040A1A', bg2: '#081530', ink: '#DCE4F5', gold: '#E8C278', in: '#5CCFAA', out: '#EE8796', blue: '#86A9EE', purple: '#9C8CF0', link: '#9EC2F7', orbs: ['#2F7BFF', '#22C6E8', '#FF9A7A', '#7C6CFF'], plus: ['#3E7BF0', '#5B5FE0'] },
  navy: { name: 'Navy', dark: true, calm: true, bg: '#01040C', bg2: '#050C1E', ink: '#DDE6F7', gold: '#D9BC7A', in: '#6CC6A6', out: '#E3868F', blue: '#7FA6EC', purple: '#9C9CF2', link: '#9DB8EE', orbs: ['#1E3A8A', '#1E5A8A', '#2A2F6E', '#173060'], plus: ['#244C9E', '#2A3A86'] },
  midnight: { name: 'Midnight', dark: true, calm: true, bg: '#030312', bg2: '#080822', ink: '#E2E2F6', gold: '#D8BD80', in: '#72C8AE', out: '#E58A9E', blue: '#9C9CF2', purple: '#B39CF0', link: '#B0B0F6', orbs: ['#2B2F8F', '#4A2E8A', '#1F4D8C', '#2A2470'], plus: ['#3A3AA0', '#4B2E8E'] },
  steel: { name: 'Steel', dark: true, calm: true, bg: '#05080C', bg2: '#0B1117', ink: '#DCE3EA', gold: '#D2B983', in: '#79C2A6', out: '#DE8E8E', blue: '#93B2CF', purple: '#A9A9D6', link: '#A8C2DA', orbs: ['#2E4A66', '#3D5872', '#25384D', '#34495E'], plus: ['#34526E', '#2B4058'] },
  ice: { name: 'Ice', dark: true, calm: true, bg: '#04070B', bg2: '#0A1119', ink: '#E4EEF8', gold: '#E0C68A', in: '#7DD3B6', out: '#EC97A0', blue: '#A8CBF2', purple: '#B6B0F2', link: '#B9D6F6', orbs: ['#3A6A9A', '#5A8AB8', '#2C4B70', '#466E96'], plus: ['#3C6EA6', '#4B5FA8'] },
  deepTeal: { name: 'Deep teal', dark: true, calm: true, bg: '#010708', bg2: '#061416', ink: '#D8ECEC', gold: '#D6BC7C', in: '#62CDA8', out: '#E08A8A', blue: '#7DC2D6', purple: '#A9A4E6', link: '#94D0DE', orbs: ['#0E5A63', '#1B4F78', '#0F3F4A', '#14505A'], plus: ['#11606A', '#1A4A70'] },
  aurora: { name: 'Aurora', dark: true, bg: '#0A0C16', bg2: '#10132A', ink: '#F1F2F7', gold: '#F2C977', in: '#6EDDB3', out: '#F59199', blue: '#9DB4F7', purple: '#B49CF2', link: '#A9C6F7', orbs: ['#34C99A', '#7F62E8', '#EC8F5E', '#3A8DFF'], plus: ['#3E7BF0', '#7F62E8'] },
  sunset: { name: 'Sunset', dark: true, bg: '#120A12', bg2: '#1E101C', ink: '#F4EEF0', gold: '#F2C977', in: '#6EDDB3', out: '#F59199', blue: '#9DB4F7', purple: '#C9A0EE', link: '#F2B8C6', orbs: ['#EC6A86', '#F2AE55', '#A45FE0', '#FF7A59'], plus: ['#D85C78', '#C98A3E'] },
  warmNight: { name: 'Warm night', dark: true, calm: true, bg: '#000000', bg2: '#0A0806', ink: '#E6E1D8', gold: '#D9B677', in: '#7FC4A8', out: '#E08C8C', blue: '#9DAFD6', purple: '#B4A4C8', link: '#D8C8A8', orbs: ['#3A4A7A', '#5A4A6E', '#7A5A48', '#3E3F66'], plus: ['#5A4A3A', '#3E3550'] },
  sky: { name: 'Sky', dark: false, bg: '#EAF0FB', bg2: '#DCE6F7', ink: '#12203F', gold: '#A87812', in: '#16936B', out: '#C94358', blue: '#2F5FD0', purple: '#6D4FC0', link: '#2F5FD0', orbs: ['#9CC4FF', '#A6EAF5', '#FFD3C2', '#C9C2FF'], plus: ['#3E7BF0', '#5B5FE0'] },
  sand: { name: 'Sand', dark: false, bg: '#F3EFE8', bg2: '#E9E2D6', ink: '#2A2218', gold: '#9A6B12', in: '#1E8A5E', out: '#C0392B', blue: '#2D6E8E', purple: '#6D4FC0', link: '#8A5A20', orbs: ['#E8CFA8', '#C9D8C0', '#F2C1A0', '#D9C7E8'], plus: ['#B98A4E', '#9A6B3E'] },
  mint: { name: 'Mint', dark: false, bg: '#EFF3F1', bg2: '#E1EAE5', ink: '#14281F', gold: '#8E6A12', in: '#16936B', out: '#C0392B', blue: '#2F6FB0', purple: '#5E58B8', link: '#1F7A5A', orbs: ['#A8DCC8', '#BFD3F0', '#D8EBC2', '#B5E3E8'], plus: ['#2F9A78', '#3A7AC0'] },
  lilac: { name: 'Lilac', dark: false, bg: '#F4EEF6', bg2: '#EAE0EE', ink: '#25182E', gold: '#9A6B12', in: '#1E8A5E', out: '#C0392B', blue: '#4A5FC0', purple: '#7A4FC0', link: '#7A4FC0', orbs: ['#D5C2EE', '#F2C9D2', '#C7D3F5', '#E8C9EE'], plus: ['#8A6AD0', '#C47098'] },
  // Before 2.6
  teal: { name: 'Deep teal (2.5)', dark: true, bg: '#0C2229', bg2: '#10303A', ink: '#EEF1E8', gold: '#E3B65C', in: '#4CC3A0', out: '#F0857E', blue: '#7FC8D8', purple: '#B9A4F2', link: '#9FD3DE' },
  lapis: { name: 'Lapis', dark: true, bg: '#0E1A3A', bg2: '#13224A', ink: '#EEE6D3', gold: '#E3B65C', in: '#43C793', out: '#F2766F', blue: '#86B8F0', purple: '#B9A4F2', link: '#A9C4EE' },
  charcoal: { name: 'Charcoal', dark: true, bg: '#151618', bg2: '#1C1D20', ink: '#ECE7DD', gold: '#E0B860', in: '#4BBF8A', out: '#F2766F', blue: '#8FC3D6', purple: '#B9A4F2', link: '#C9D3DF' },
  slate: { name: 'Slate', dark: true, base: true },
  paper: { name: 'Paper', dark: false, bg: '#F6F4EF', bg2: '#ECE8DF', ink: '#222222', gold: '#A6761C', in: '#1E8A5E', out: '#C0392B', blue: '#2D6E8E', purple: '#6D4FC0', link: '#2D5E8E' },
  slateLight: { name: 'Slate', dark: false, base: true },
};
export const DARK_SETS = ['glass', 'navy', 'midnight', 'steel', 'ice', 'deepTeal', 'aurora', 'sunset', 'warmNight'];
export const LIGHT_SETS = ['sky', 'sand', 'mint', 'lilac'];
// A set saved before 2.6 moves to the nearest new one.
export const OLD_SET = { teal: 'deepTeal', lapis: 'navy', charcoal: 'steel', slate: 'glass', paper: 'sand', slateLight: 'sky' };
export const setFor = (id, dark) => {
  const nid = PALETTES[id] && (PALETTES[id].orbs ? id : OLD_SET[id]);
  const ok = nid && PALETTES[nid] && !!PALETTES[nid].dark === !!dark;
  return ok ? nid : dark ? 'glass' : 'sky';
};
// Swatch for Settings: the ground with its two main lights.
export const swatchOf = (id) => { const p = PALETTES[id]; return p ? [p.bg, (p.orbs || [p.blue])[0], (p.orbs || [p.gold])[1] || p.gold] : ['#000', '#888', '#AAA']; };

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
    money: { in: p.in, out: p.out }, link: p.link, cardSolid: card,
    // Glass: see-through cards over the lights, with a brighter top edge.
    orbs: p.orbs || [p.blue, p.purple, p.gold, p.in], calm: !!p.calm,
    glass: d ? rgba(mix(p.bg, p.ink, 0.6), p.calm ? 0.05 : 0.065) : 'rgba(255,255,255,0.6)',
    glassEdge: d ? rgba(p.ink, p.calm ? 0.09 : 0.13) : 'rgba(255,255,255,0.95)',
    glassHi: d ? rgba(p.ink, p.calm ? 0.16 : 0.24) : '#FFFFFF',
    plusGrad: p.plus || [p.ink, mix(p.ink, p.bg, 0.25)],
  };
}

export function resolveTheme({ mode = 'light', accent = 'slate', money = 'greenRed', textSize = 1, darkSet = 'glass', lightSet = 'sky' } = {}) {
  const set = PALETTES[mode === 'dark' ? setFor(darkSet, true) : setFor(lightSet, false)];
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
      ...(set.orbs ? { cardSolid: dark ? mix(set.bg, set.ink, 0.08) : '#FFFFFF', card: t.glass, cardBorder: t.glassEdge, plusA: t.plusGrad[0], plusB: t.plusGrad[1], plusInk: '#FFFFFF', tabBg: dark ? rgba(set.bg, 0.72) : 'rgba(255,255,255,0.78)', chipOn: dark ? rgba(set.blue, 0.28) : set.ink, chipOnInk: dark ? set.ink : set.bg, segOn: dark ? rgba(set.blue, 0.24) : '#FFFFFF' } : {}),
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

// 2.7: Glass strength (Settings › Look › Glass). Strong, the default, makes
// the cards nearly solid and the grey text brighter, so everything reads
// clearly over the moving worlds. Clear keeps the see-through 2.6 look.
export function withGlass(t, glass = 'strong') {
  if (glass === 'clear' || !t || !t.bg || !t.ink || !/^#/.test(t.bg)) return t;
  const d = t.mode === 'dark';
  const base = d ? mix(t.bg, t.ink, 0.07) : '#FFFFFF';
  return {
    ...t,
    card: rgba(base, d ? 0.95 : 0.96),
    solid: base,
    cardBorder: rgba(t.ink, d ? 0.13 : 0.1),
    muted: mix(t.bg, t.ink, d ? 0.9 : 0.82),
    faint: mix(t.bg, t.ink, d ? 0.8 : 0.72),
    faint2: mix(t.bg, t.ink, d ? 0.68 : 0.6),
    tabBg: d ? mix(t.bg, t.ink, 0.06) : '#FFFFFF',
    soft: d ? mix(t.bg, t.ink, 0.12) : mix(t.bg, t.ink, 0.06),
    glassStrong: true,
  };
}
