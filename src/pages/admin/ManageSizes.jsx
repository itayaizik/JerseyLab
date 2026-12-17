import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Save, Loader2, Check, Plus, Trash2, RotateCcw, Calculator } from 'lucide-react';
import { useSiteSettings, saveSiteSetting, flagOn } from '@/lib/siteConfig';
import {
  currentSizeConfig, DEFAULT_SIZE_CONFIG, SIZE_CHARTS_KEY, SIZE_CALCULATOR_KEY, KIDS_FIELDS,
} from '@/lib/sizeCharts';

// The size tables, editable. Every number on /size-guide, in the size guide
// drawer on the product page, in the kids size picker and behind the size
// calculator comes from what is saved here.

const cell = 'rounded-lg w-full min-w-[4.5rem] bg-white border border-brand-line px-2 py-1.5 text-sm text-chalk text-center focus:border-turf focus:outline-none';
const clone = (v) => JSON.parse(JSON.stringify(v));

const TABLES = [
  { key: 'fan', title: 'גרסת אוהד', help: 'הטבלה הרגילה. אפשר להוסיף מידה (למשל 4XL) או להסיר אחת.' },
  { key: 'player', title: 'גרסת שחקן', help: 'גזרה צמודה יותר.' },
  { key: 'women', title: 'נשים', help: 'בלי שורת משקל - המחשבון עובד לפי גובה.' },
];

function SectionCard({ title, help, onReset, children }) {
  return (
    <section className="rounded-2xl border border-brand-line bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-heading font-bold text-base text-chalk">{title}</h2>
          {help && <p className="text-xs text-brand-navy/55 mt-1">{help}</p>}
        </div>
        {onReset && (
          <button type="button" onClick={onReset}
            className="rounded-xl inline-flex items-center gap-1.5 border border-brand-line px-3 py-1.5 text-xs text-varnish hover:text-chalk">
            <RotateCcw className="w-3.5 h-3.5" /> חזרה לברירת מחדל
          </button>
        )}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function AdultTableEditor({ table, onChange }) {
  const [newSize, setNewSize] = useState('');
  const setCell = (ri, size, value) => {
    const next = clone(table);
    next.rows[ri].values = { ...(next.rows[ri].values || {}), [size]: value };
    onChange(next);
  };
  const addSize = () => {
    const size = newSize.trim().toUpperCase();
    if (!size || table.sizes.includes(size)) return;
    onChange({ ...clone(table), sizes: [...table.sizes, size] });
    setNewSize('');
  };
  const removeSize = (size) => {
    if (table.sizes.length <= 1) return;
    const next = clone(table);
    next.sizes = next.sizes.filter(s => s !== size);
    next.rows.forEach(r => { delete r.values?.[size]; });
    onChange(next);
  };
  const renameSize = (index, value) => {
    const next = clone(table);
    const old = next.sizes[index];
    next.sizes[index] = value.toUpperCase();
    next.rows.forEach(r => {
      if (r.values && old in r.values) { r.values[next.sizes[index]] = r.values[old]; if (old !== next.sizes[index]) delete r.values[old]; }
    });
    onChange(next);
  };
  const addRow = () => {
    const next = clone(table);
    next.rows.push({ key: `custom_${Date.now()}`, measure: 'מידה חדשה', values: {} });
    onChange(next);
  };

  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr>
              <th className="text-start text-xs font-normal text-varnish pb-2 pe-2 min-w-[9rem]">מדידה</th>
              {table.sizes.map((size, i) => (
                <th key={i} className="pb-2 px-1 font-normal">
                  <div className="flex items-center gap-1">
                    <input value={size} dir="ltr" onChange={e => renameSize(i, e.target.value)} aria-label="שם המידה"
                      className={`${cell} font-bold`} />
                    <button type="button" onClick={() => removeSize(size)} aria-label={`הסרת מידה ${size}`}
                      className="text-varnish hover:text-redcard p-1"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                </th>
              ))}
              <th className="pb-2 ps-2">
                <div className="flex items-center gap-1">
                  <input value={newSize} dir="ltr" placeholder="4XL" onChange={e => setNewSize(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addSize(); } }}
                    aria-label="מידה חדשה" className={`${cell} min-w-[3.5rem]`} />
                  <button type="button" onClick={addSize} className="rounded-lg bg-turf text-pitch px-2.5 py-1.5 text-xs font-bold hover:bg-turf/90 whitespace-nowrap">+ מידה</button>
                </div>
              </th>
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, ri) => (
              <tr key={row.key}>
                <td className="pe-2 py-1">
                  <input value={row.measure} onChange={e => { const next = clone(table); next.rows[ri].measure = e.target.value; onChange(next); }}
                    aria-label="שם המדידה" className={`${cell} text-start`} />
                </td>
                {table.sizes.map((size, i) => (
                  <td key={i} className="px-1 py-1">
                    <input value={row.values?.[size] ?? ''} dir="ltr" placeholder="000-000" onChange={e => setCell(ri, size, e.target.value)}
                      aria-label={`${row.measure} ${size}`} className={cell} />
                  </td>
                ))}
                <td className="ps-2 py-1">
                  <button type="button" onClick={() => { const next = clone(table); next.rows.splice(ri, 1); onChange(next); }}
                    aria-label={`מחיקת השורה ${row.measure}`} className="text-varnish hover:text-redcard p-1"><Trash2 className="w-4 h-4" /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button type="button" onClick={addRow}
        className="rounded-xl mt-3 inline-flex items-center gap-1.5 border border-brand-line px-3 py-1.5 text-xs text-varnish hover:text-chalk">
        <Plus className="w-3.5 h-3.5" /> שורה חדשה
      </button>
      <p className="text-xs text-brand-navy/50 mt-3 leading-relaxed">
        כותבים טווח כך: <span dir="ltr">170-176</span>, או מספר אחד. המחשבון קורא את שורות "גובה" ו"משקל" ומחליט לפיהן, אז כדאי להשאיר אותן ומהקטן לגדול.
      </p>
    </div>
  );
}

function KidsEditor({ rows, onChange }) {
  const setField = (ri, key, value) => { const next = clone(rows); next[ri][key] = value; onChange(next); };
  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr>
              {KIDS_FIELDS.map(f => <th key={f.key} className="text-start text-xs font-normal text-varnish pb-2 px-1">{f.he}</th>)}
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((row, ri) => (
              <tr key={ri}>
                {KIDS_FIELDS.map(f => (
                  <td key={f.key} className="px-1 py-1">
                    <input value={row[f.key] ?? ''} dir="ltr" onChange={e => setField(ri, f.key, e.target.value)}
                      aria-label={`${f.he}, שורה ${ri + 1}`} className={`${cell} ${f.key === 'size' ? 'font-bold' : ''}`} />
                  </td>
                ))}
                <td className="ps-1">
                  <button type="button" onClick={() => onChange(rows.filter((_, i) => i !== ri))} disabled={rows.length <= 1}
                    aria-label={`מחיקת מידה ${row.size}`} className="text-varnish hover:text-redcard p-1 disabled:opacity-30"><Trash2 className="w-4 h-4" /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button type="button" onClick={() => onChange([...rows, { size: '', height: '', age: '', weight: '', length: '', width: '', waist: '' }])}
        className="rounded-xl mt-3 inline-flex items-center gap-1.5 border border-brand-line px-3 py-1.5 text-xs text-varnish hover:text-chalk">
        <Plus className="w-3.5 h-3.5" /> מידה חדשה
      </button>
      <p className="text-xs text-brand-navy/50 mt-3 leading-relaxed">
        הלקוח בוחר מידת ילדים לפי הגובה, אז מהקטנה לגדולה. עמודת המשקל היא הערכה רגילה לגיל ולגובה, לא נתון של הספק - תתאים אותה למה שאתה מכיר.
        המחשבון לילדים עובד לפי גובה, ואם הוזן משקל - גם לפיו.
      </p>
    </div>
  );
}

function validate(config) {
  for (const { key, title } of TABLES) {
    const sizes = config[key].sizes.map(s => s.trim());
    if (sizes.some(s => !s)) return `בטבלת "${title}" יש מידה בלי שם.`;
    if (new Set(sizes).size !== sizes.length) return `בטבלת "${title}" יש מידה שמופיעה פעמיים.`;
  }
  const kids = config.kids.rows.map(r => String(r.size).trim());
  if (kids.some(s => !s)) return 'בטבלת הילדים יש מידה בלי שם.';
  if (new Set(kids).size !== kids.length) return 'בטבלת הילדים יש מידה שמופיעה פעמיים.';
  return '';
}

export default function ManageSizes() {
  const settings = useSiteSettings();
  const [config, setConfig] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [calcSaved, setCalcSaved] = useState(false);

  // Starts from what the site is showing now, once the settings are in.
  useEffect(() => { if (settings && !config) setConfig(currentSizeConfig()); }, [settings, config]);

  if (!config) return <div className="flex items-center justify-center min-h-[40vh]"><div className="w-8 h-8 border-4 border-varnish border-t-turf rounded-full animate-spin" /></div>;

  const calculatorOn = flagOn(settings?.[SIZE_CALCULATOR_KEY], true);
  const set = (key, value) => { setSaved(false); setConfig(c => ({ ...c, [key]: value })); };

  const toggleCalculator = async (on) => {
    setError('');
    try {
      await saveSiteSetting(SIZE_CALCULATOR_KEY, on ? 'yes' : 'no');
      setCalcSaved(true);
      setTimeout(() => setCalcSaved(false), 2000);
    } catch { setError('השמירה נכשלה. נסה שוב.'); }
  };

  const save = async () => {
    const problem = validate(config);
    if (problem) { setError(problem); return; }
    setSaving(true);
    setError('');
    try {
      const tidy = clone(config);
      for (const { key } of TABLES) tidy[key].sizes = tidy[key].sizes.map(s => s.trim());
      tidy.kids.rows = tidy.kids.rows.map(r => ({ ...r, size: String(r.size).trim() }));
      tidy.tips = tidy.tips.map(s => s.trim()).filter(Boolean);
      await saveSiteSetting(SIZE_CHARTS_KEY, JSON.stringify(tidy));
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch {
      setError('השמירה נכשלה. נסה שוב.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-5xl">
      <h1 className="font-heading font-black text-2xl text-turf">מדריך מידות</h1>
      <p className="text-sm text-brand-navy/60 mt-1 mb-6">
        הטבלאות כאן הן אלה שהלקוחות רואים ב<Link to="/size-guide" className="underline">מדריך המידות</Link>, בחלונית המידות שבדף המוצר ובבחירת מידת ילדים. אחרי השמירה זה חי באתר.
      </p>

      <div className="space-y-6">
        <SectionCard title="מחשבון מידה" help="הכלי שמציע ללקוח מידה לפי גובה ומשקל. כיבוי מסתיר אותו בכל האתר, הטבלאות נשארות.">
          <label className="flex cursor-pointer items-center gap-3">
            <input type="checkbox" checked={calculatorOn} onChange={e => toggleCalculator(e.target.checked)} className="h-4 w-4 accent-[#E8622A]" />
            <span className="text-sm text-chalk inline-flex items-center gap-2"><Calculator className="w-4 h-4" /> להציג את מחשבון המידה באתר</span>
            {calcSaved && <span className="inline-flex items-center gap-1 text-xs text-turf"><Check className="w-3.5 h-3.5" /> נשמר</span>}
          </label>
          <p className="text-xs text-brand-navy/50 mt-2 ms-7">המתג נשמר מיד. אין צורך ללחוץ על "שמור".</p>
        </SectionCard>

        {TABLES.map(({ key, title, help }) => (
          <SectionCard key={key} title={title} help={help}
            onReset={() => set(key, clone(DEFAULT_SIZE_CONFIG[key]))}>
            <AdultTableEditor table={config[key]} onChange={table => set(key, table)} />
          </SectionCard>
        ))}

        <SectionCard title="ילדים" help="סט ילדים: חולצה ומכנס. המידות והטווחים לפי גובה." onReset={() => set('kids', clone(DEFAULT_SIZE_CONFIG.kids))}>
          <KidsEditor rows={config.kids.rows} onChange={rows => set('kids', { rows })} />
        </SectionCard>

        <SectionCard title="איך מודדים נכון" help="הטיפים שמופיעים מתחת לטבלה. הטקסט כאן הוא העברי; באתר באנגלית הם יופיעו כפי שנכתבו." onReset={() => set('tips', clone(DEFAULT_SIZE_CONFIG.tips))}>
          <div className="space-y-2">
            {config.tips.map((tip, i) => (
              <div key={i} className="flex items-center gap-2">
                <input value={tip} onChange={e => { const next = [...config.tips]; next[i] = e.target.value; set('tips', next); }}
                  aria-label={`טיפ ${i + 1}`} className={`${cell} text-start`} />
                <button type="button" onClick={() => set('tips', config.tips.filter((_, j) => j !== i))}
                  aria-label="מחיקת הטיפ" className="text-varnish hover:text-redcard p-1"><Trash2 className="w-4 h-4" /></button>
              </div>
            ))}
          </div>
          <button type="button" onClick={() => set('tips', [...config.tips, ''])}
            className="rounded-xl mt-3 inline-flex items-center gap-1.5 border border-brand-line px-3 py-1.5 text-xs text-varnish hover:text-chalk">
            <Plus className="w-3.5 h-3.5" /> טיפ חדש
          </button>
        </SectionCard>

        {error && <p className="text-redcard text-sm" role="alert">{error}</p>}
        <button onClick={save} disabled={saving}
          className="rounded-2xl bg-turf text-pitch px-6 py-3 font-heading font-bold text-sm hover:bg-turf/90 disabled:opacity-50 flex items-center gap-2">
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : saved ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
          {saving ? 'שומר...' : saved ? 'נשמר!' : 'שמור את הטבלאות'}
        </button>
      </div>
    </div>
  );
}
