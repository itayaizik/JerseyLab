// The size tables, shared by the size guide page and the size guide drawer on
// the product page, so the two can never show different numbers.
//
// The numbers below are only the defaults. The owner edits the tables in the
// admin (ניהול > מדריך מידות) and the saved version is written into
// SIZE_DATA when the site's settings arrive (lib/siteConfig.js), so a table can
// be corrected, a size added or a kids size changed without touching code.

import { t } from '@/lib/i18n';
import { onSiteSettings, useSiteSettings, flagOn } from '@/lib/siteConfig';

// ─── Labels ────────────────────────────────────────────────────────────────

// The measures the site knows by name. A row the owner adds gets its own label
// and is shown as typed; a stock row keeps its English text.
export const MEASURE_LABELS = {
  length: ['אורך (ס"מ)', 'Length (cm)'],
  width: ['רוחב (ס"מ)', 'Width (cm)'],
  height: ['גובה (ס"מ)', 'Height (cm)'],
  weight: ['משקל (ק"ג)', 'Weight (kg)'],
};

export const measureText = (row) => {
  const known = MEASURE_LABELS[row.key];
  return known && row.measure === known[0] ? t(known[0], known[1]) : row.measure;
};

export const KIDS_FIELDS = [
  { key: 'size', he: 'מידה', en: 'Size' },
  { key: 'height', he: 'גובה (ס"מ)', en: 'Height (cm)' },
  { key: 'age', he: 'גיל', en: 'Age' },
  { key: 'weight', he: 'משקל (ק"ג)', en: 'Weight (kg)' },
  { key: 'length', he: 'אורך (ס"מ)', en: 'Length (cm)' },
  { key: 'width', he: 'רוחב (ס"מ)', en: 'Width (cm)' },
  { key: 'waist', he: 'היקף מותן (ס"מ)', en: 'Waist (cm)' },
];

export const KIDS_COLUMNS = KIDS_FIELDS.map(f => ({ key: f.key, label: t(f.he, f.en) }));

const row = (key, values) => ({ key, measure: MEASURE_LABELS[key][0], values });

// ─── Defaults ──────────────────────────────────────────────────────────────

// The supplier's tables. The fan table's 4XL column is an extension of the
// 3XL one, not a supplier figure: check it, or delete the column, in the admin.
export const DEFAULT_SIZE_CONFIG = {
  fan: {
    sizes: ['S', 'M', 'L', 'XL', '2XL', '3XL', '4XL'],
    rows: [
      row('length', { S: '69-71', M: '71-73', L: '73-75', XL: '75-78', '2XL': '78-81', '3XL': '81-83', '4XL': '83-85' }),
      row('width', { S: '53-55', M: '55-57', L: '57-58', XL: '58-60', '2XL': '60-62', '3XL': '62-64', '4XL': '64-66' }),
      row('height', { S: '162-170', M: '170-176', L: '175-182', XL: '182-190', '2XL': '192-197', '3XL': '197-200', '4XL': '200-206' }),
      row('weight', { S: '50-62', M: '62-70', L: '70-83', XL: '83-90', '2XL': '90-97', '3XL': '97-104', '4XL': '104-115' }),
    ],
  },
  player: {
    sizes: ['S', 'M', 'L', 'XL', '2XL', '3XL'],
    rows: [
      row('length', { S: '67-69', M: '69-71', L: '71-73', XL: '75-76', '2XL': '76-78', '3XL': '78-79' }),
      row('width', { S: '49-51', M: '51-53', L: '53-55', XL: '55-57', '2XL': '57-60', '3XL': '60-63' }),
      row('height', { S: '162-170', M: '170-176', L: '175-180', XL: '180-185', '2XL': '185-190', '3XL': '190-195' }),
      row('weight', { S: '50-62', M: '62-75', L: '75-80', XL: '80-85', '2XL': '85-90', '3XL': '90-95' }),
    ],
  },
  women: {
    sizes: ['S', 'M', 'L', 'XL'],
    rows: [
      row('length', { S: '61-63', M: '63-66', L: '66-69', XL: '69-71' }),
      row('width', { S: '40-41', M: '41-44', L: '44-47', XL: '47-50' }),
      row('height', { S: '150-160', M: '160-165', L: '165-170', XL: '170-175' }),
    ],
  },
  // Weights are typical for the age and height, not the supplier's: the supplier
  // table has none. They exist so a parent who only knows how much the child
  // weighs still gets a size - edit them if the real kits run differently.
  kids: {
    rows: [
      { size: '14', height: '85-95', age: '2-3', weight: '12-15', length: '41', width: '33', waist: '19-36' },
      { size: '16', height: '95-105', age: '3-4', weight: '15-17', length: '44', width: '35', waist: '20-37' },
      { size: '18', height: '105-115', age: '4-5', weight: '17-20', length: '47', width: '37', waist: '21-39' },
      { size: '20', height: '115-125', age: '5-6', weight: '20-24', length: '50', width: '39', waist: '22-41' },
      { size: '22', height: '125-135', age: '6-7', weight: '24-28', length: '53', width: '41', waist: '23-42' },
      { size: '24', height: '135-145', age: '8-9', weight: '28-35', length: '56', width: '43', waist: '24-44' },
      { size: '26', height: '145-155', age: '10-11', weight: '35-42', length: '59', width: '45', waist: '25-47' },
      { size: '28', height: '155-165', age: '11-12', weight: '42-52', length: '62', width: '47', waist: '26-50' },
    ],
  },
  tips: [
    'מודדים אורך מהכתף ועד קצה החולצה בצד האחורי',
    'רוחב נמדד מבית שחי לבית שחי (מתחת לבית השחי)',
    'גובה ומשקל מתארים טווח מומלץ לבחירת המידה',
    'בין שתי מידות? תמיד עדיף לקחת את הגדולה יותר',
    'מידות עשויות להשתנות בין יצרנים - פנו אלינו לאישור',
  ],
};

const DEFAULT_TIPS_EN = [
  'Length is measured from the shoulder to the hem, on the back',
  'Width is measured from armpit to armpit (just below the armpits)',
  'Height and weight give a recommended range for choosing a size',
  'Between two sizes? The larger one is always the safer choice',
  'Sizes can vary between makers - ask us to confirm',
];

const clone = (value) => JSON.parse(JSON.stringify(value));

// ─── The live data ─────────────────────────────────────────────────────────
//
// Mutated in place when the saved tables arrive, so a module that imported
// KIDS_ROWS or KIDS_SIZES by name still sees the current ones.

export const SIZE_DATA = clone({ fan: DEFAULT_SIZE_CONFIG.fan, player: DEFAULT_SIZE_CONFIG.player, women: DEFAULT_SIZE_CONFIG.women });
export const KIDS_ROWS = clone(DEFAULT_SIZE_CONFIG.kids.rows);
export const KIDS_SIZES = KIDS_ROWS.map(r => r.size);
export const SIZE_TIPS = DEFAULT_SIZE_CONFIG.tips.map((tip, i) => t(tip, DEFAULT_TIPS_EN[i]));

export const SIZE_TABS = [
  { key: 'fan', label: t('גרסת אוהד', 'Fan version') },
  { key: 'player', label: t('גרסת שחקן', 'Player version') },
  { key: 'women', label: t('נשים', 'Women') },
  { key: 'kids', label: t('ילדים', 'Kids') },
];

export const SIZE_CALCULATOR_KEY = 'size_calculator';
export const SIZE_CHARTS_KEY = 'size_charts';

const isTable = (table) => table && Array.isArray(table.sizes) && table.sizes.length && Array.isArray(table.rows);

// What the owner saved, laid over the defaults. Anything missing or malformed
// keeps its default, so a half-saved or hand-edited value cannot blank a table.
export function applySizeSettings(map) {
  let saved = null;
  try { saved = map?.[SIZE_CHARTS_KEY] ? JSON.parse(map[SIZE_CHARTS_KEY]) : null; } catch { saved = null; }
  for (const tab of ['fan', 'player', 'women']) {
    SIZE_DATA[tab] = clone(isTable(saved?.[tab]) ? saved[tab] : DEFAULT_SIZE_CONFIG[tab]);
  }
  const kids = Array.isArray(saved?.kids?.rows) && saved.kids.rows.length ? saved.kids.rows : DEFAULT_SIZE_CONFIG.kids.rows;
  KIDS_ROWS.splice(0, KIDS_ROWS.length, ...clone(kids));
  KIDS_SIZES.splice(0, KIDS_SIZES.length, ...KIDS_ROWS.map(r => String(r.size)));
  const tips = Array.isArray(saved?.tips) && saved.tips.length ? saved.tips : null;
  SIZE_TIPS.splice(0, SIZE_TIPS.length, ...(tips || DEFAULT_SIZE_CONFIG.tips.map((tip, i) => t(tip, DEFAULT_TIPS_EN[i]))));
}

onSiteSettings(applySizeSettings);

// What the admin editor starts from: the saved tables, or the defaults.
export function currentSizeConfig() {
  return clone({
    fan: SIZE_DATA.fan, player: SIZE_DATA.player, women: SIZE_DATA.women,
    kids: { rows: KIDS_ROWS },
    tips: SIZE_TIPS,
  });
}

// Re-renders a component once the saved tables are in, and says whether the
// calculator is switched on.
export function useSizeCharts() {
  const settings = useSiteSettings();
  return { ready: !!settings, calculatorEnabled: flagOn(settings?.[SIZE_CALCULATOR_KEY], true) };
}

// ─── Choices the calculator asks about ────────────────────────────────────

export const BODY_TYPES = [
  { id: 'slim', label: t('רזה', 'Slim') },
  { id: 'average', label: t('ממוצע', 'Average') },
  { id: 'full', label: t('מלא / עם בטן', 'Fuller / some belly') },
  { id: 'broad', label: t('רחב / שרירי', 'Broad / muscular') },
];

// How many sizes up each preference moves the answer. A regular fit adds
// nothing: the tables are already the size for a regular fit, and adding one
// here was why almost every answer came out a size too big.
export const FIT_TYPES = [
  { id: 'snug', label: t('צמוד לגוף', 'Close to the body'), step: 0 },
  { id: 'regular', label: t('רגיל', 'Regular'), step: 0 },
  { id: 'loose', label: t('רפוי / אוברסייז', 'Loose / oversized'), step: 1 },
];

// ─── The calculator ───────────────────────────────────────────────────────

// "162-170" -> [162, 170]; "41" -> [41, 41]; "200+" -> [200, Infinity].
export function parseRange(text) {
  const s = String(text ?? '').trim();
  if (!s) return null;
  const plus = s.match(/^(\d+(?:\.\d+)?)\s*\+$/);
  if (plus) return [Number(plus[1]), Infinity];
  const m = s.match(/^(\d+(?:\.\d+)?)(?:\s*[-–]\s*(\d+(?:\.\d+)?))?$/);
  if (!m) return null;
  const lo = Number(m[1]);
  return [lo, m[2] !== undefined ? Number(m[2]) : lo];
}

// The first size whose upper end is above the value. A value exactly on the
// line between two sizes, or in the gap between them, goes to the larger one:
// "between two sizes, take the bigger" is the advice the guide itself gives.
// Past the last size it is the last size, and below the first it is the first.
function indexIn(value, uppers) {
  let last = -1;
  for (let i = 0; i < uppers.length; i += 1) {
    if (uppers[i] == null) continue;
    last = i;
    if (value < uppers[i]) return i;
  }
  return last;
}

const tableRow = (table, key) => table.rows.find(r => r.key === key);

const uppersOf = (table, key) => {
  const r = tableRow(table, key);
  return r ? table.sizes.map(size => parseRange(r.values?.[size])?.[1] ?? null) : null;
};

const num = (v) => { const n = Number(String(v ?? '').replace(',', '.')); return Number.isFinite(n) && String(v ?? '').trim() !== '' ? n : null; };

// The size that suits a child: by height, and by weight when given - whichever
// asks for the bigger one, because the bigger one is the one that fits.
export function recommendKidsSize(height, weight) {
  const h = num(height);
  const w = num(weight);
  if (h == null && w == null) return null;
  if (h != null && !(h >= 60 && h <= 190)) return null;
  if (w != null && !(w >= 6 && w <= 90)) return null;
  const byHeight = h == null ? -1 : indexIn(h, KIDS_ROWS.map(r => parseRange(r.height)?.[1] ?? null));
  const byWeight = w == null ? -1 : indexIn(w, KIDS_ROWS.map(r => parseRange(r.weight)?.[1] ?? null));
  const i = Math.max(byHeight, byWeight);
  return i < 0 ? null : String(KIDS_ROWS[i].size);
}

// The size to recommend from height, weight, build and how the shirt should sit.
//
// Height and weight each pick a size from the table. When they agree, that is
// the size. When they disagree the larger wins, except that a gap of two sizes
// or more is closed by one: a tall, slim customer is not a 3XL, and a short,
// heavy one is not a 3XL either, but each is more than the smaller measure says.
// A fuller or broader build adds a size, so does a loose fit, and the two
// together add at most two.
//
// The result can be any size in the table - S as well as the biggest one the
// shop sells - because the sizes come from the table the owner edits.
export function recommendSize(height, weight, tab = 'fan', body = 'average', fit = 'regular') {
  if (tab === 'kids') return recommendKidsSize(height, weight);
  const table = SIZE_DATA[tab];
  if (!table) return null;
  const h = num(height);
  const w = num(weight);
  if (h == null || !(h >= 100 && h <= 230)) return null;
  if (w != null && !(w >= 15 && w <= 250)) return null;

  const hUppers = uppersOf(table, 'height');
  const wUppers = w == null ? null : uppersOf(table, 'weight');
  const byHeight = hUppers ? indexIn(h, hUppers) : -1;
  const byWeight = wUppers ? indexIn(w, wUppers) : -1;
  if (byHeight < 0 && byWeight < 0) return null;

  let base;
  if (byHeight < 0) base = byWeight;
  else if (byWeight < 0) base = byHeight;
  else {
    base = Math.max(byHeight, byWeight);
    if (Math.abs(byHeight - byWeight) >= 2) base -= 1;
  }
  const bodyStep = body === 'full' || body === 'broad' ? 1 : 0;
  const fitStep = FIT_TYPES.find(f => f.id === fit)?.step ?? 0;
  const index = Math.min(Math.max(base + Math.min(bodyStep + fitStep, 2), 0), table.sizes.length - 1);
  return table.sizes[index];
}

// A child's measurements typed into the adult calculator: worth saying so,
// rather than answering S and sending them a shirt that is far too big.
export const looksLikeKid = (height, weight) => {
  const h = num(height);
  const w = num(weight);
  return (h != null && h < 150) || (w != null && w < 45);
};
