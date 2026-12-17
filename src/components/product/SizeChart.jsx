import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { t } from '@/lib/i18n';
import {
  SIZE_DATA, KIDS_ROWS, KIDS_COLUMNS, SIZE_TIPS, SIZE_TABS, recommendSize,
  BODY_TYPES, FIT_TYPES, measureText, useSizeCharts, looksLikeKid,
} from '@/lib/sizeCharts';

// Height, weight, build and preferred fit in, a size out.
function ChoiceGroup({ name, legend, options, value, onChange }) {
  return (
    <fieldset className="mt-4">
      <legend className="text-sm font-medium text-brand-navy/70">{legend}</legend>
      <div className="mt-1.5 flex flex-wrap gap-2">
        {options.map(option => (
          <label key={option.id}
            className="cursor-pointer rounded-full border border-brand-line bg-white px-4 py-2 text-sm text-brand-navy transition has-[:checked]:border-brand-navy has-[:checked]:bg-brand-navy has-[:checked]:text-white has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-orange">
            <input type="radio" name={name} value={option.id} checked={value === option.id}
              onChange={() => onChange(option.id)} className="sr-only" />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function SizeCalculator({ tab }) {
  const { calculatorEnabled } = useSizeCharts();
  const [height, setHeight] = useState('');
  const [weight, setWeight] = useState('');
  const [body, setBody] = useState('average');
  const [fit, setFit] = useState('regular');
  // The owner can switch the calculator off in the admin (ניהול > מדריך מידות).
  if (!calculatorEnabled) return null;

  const kids = tab === 'kids';
  const women = tab === 'women';
  const size = recommendSize(height, weight, tab, body, fit);
  const typed = String(height).trim() || String(weight).trim();
  const field = (id, label, unit, value, onChange) => (
    <label htmlFor={id} className="flex min-w-0 flex-1 flex-col gap-1.5">
      <span className="text-sm font-medium text-brand-navy/70">{label}</span>
      <span className="relative">
        <input id={id} type="number" inputMode="decimal" dir="ltr" min="0" value={value}
          onChange={e => onChange(e.target.value)}
          className="h-12 w-full rounded-xl border border-brand-line bg-white pe-3 ps-12 text-start text-base tabular-nums text-brand-navy outline-none focus:border-brand-navy" />
        <span className="pointer-events-none absolute inset-y-0 start-3 flex items-center text-sm text-brand-navy/45">{unit}</span>
      </span>
    </label>
  );

  const versionName = {
    fan: t('בגרסת אוהד', 'fan version'),
    player: t('בגרסת שחקן', 'player version'),
    women: t('בנשים', 'women'),
    kids: t('בסט ילדים', 'kids kit'),
  }[tab];

  return (
    <div className="mt-5 rounded-3xl bg-brand-mist p-5 sm:p-6">
      <h3 className="text-base font-semibold text-brand-navy">{t('מחשבון מידה', 'Size calculator')}</h3>
      <p className="mt-1 text-sm text-brand-navy/60">
        {kids
          ? t('הגובה מספיק. המשקל מדייק, ואפשר גם ילד שמשקלו 25 או 30 ק"ג.', 'Height is enough. Weight makes it more exact, and a child of 25 or 30 kg works too.')
          : t('ספרו לנו קצת עליכם ונמליץ על מידה.', "Tell us a little about yourself and we'll suggest a size.")}
      </p>
      <div className="mt-4 flex gap-3">
        {field('size-calc-height', t('גובה', 'Height'), t('ס"מ', 'cm'), height, setHeight)}
        {!women && field('size-calc-weight', kids ? t('משקל (לא חובה)', 'Weight (optional)') : t('משקל', 'Weight'), t('ק"ג', 'kg'), weight, setWeight)}
      </div>
      {!kids && !women && (
        <>
          <ChoiceGroup name="size-calc-body" legend={t('מבנה גוף', 'Build')} options={BODY_TYPES} value={body} onChange={setBody} />
          <ChoiceGroup name="size-calc-fit" legend={t('איך אתם אוהבים שהחולצה יושבת?', 'How do you like the shirt to fit?')} options={FIT_TYPES} value={fit} onChange={setFit} />
        </>
      )}
      <div aria-live="polite" className="mt-5 min-h-[3rem]">
        {size ? (
          <p className="flex flex-wrap items-center gap-3 text-brand-navy">
            <span>{t(`המידה המומלצת ${versionName}:`, `Recommended size, ${versionName}:`)}</span>
            <span dir="ltr" className="rounded-xl bg-brand-navy px-4 py-2 text-lg font-bold text-white">{size}</span>
          </p>
        ) : typed ? (
          <p className="text-sm text-brand-navy/60">{t('בדקו שהגובה בס"מ והמשקל בק"ג.', 'Check that height is in cm and weight in kg.')}</p>
        ) : null}
        {!kids && size && looksLikeKid(height, weight) && (
          <p className="mt-2 text-sm text-brand-orange-ink">
            {t('המידות האלה נראות כמו של ילד - בלשונית "ילדים" יש סט ילדים במידות לפי גובה.', "These look like a child's measurements - the Kids tab has the kids kit, sized by height.")}
          </p>
        )}
      </div>
      <p className="mt-4 border-t border-brand-line pt-4 text-[13px] leading-relaxed text-brand-navy/60">
        {t('ההמלצה היא הערכה כללית ולא מתאימה בהכרח לכל אחד. לא בטוחים במידה?', "This is a general estimate and won't suit everyone. Not sure about your size?")}{' '}
        <Link to="/contact" className="font-semibold text-brand-navy underline underline-offset-2 hover:text-brand-orange-ink">
          {t('דברו איתנו', 'Talk to us')}
        </Link>
        {' '}{t('ונעזור לכם לבחור.', "and we'll help you choose.")}
      </p>
    </div>
  );
}

// The size tables as the shop shows them: a navy header row and alternating
// light rows. Used by the size guide page and the drawer on the product page.

export function SizeChartTabs({ value, onChange }) {
  return (
    <div role="tablist" aria-label={t('גרסה', 'Version')} className="flex flex-wrap gap-2">
      {SIZE_TABS.map(tab => (
        <button key={tab.key} type="button" role="tab" aria-selected={value === tab.key}
          onClick={() => onChange(tab.key)}
          className={`shop-chip px-5 ${value === tab.key ? 'shop-chip-active' : ''}`}>
          {tab.label}
        </button>
      ))}
    </div>
  );
}

function MeasureTable({ rows, sizes }) {
  return (
    <table className="w-full min-w-[32rem] text-sm">
      <thead>
        <tr className="bg-brand-navy text-white">
          <th scope="col" className="sticky start-0 z-10 bg-brand-navy px-4 py-3.5 text-start font-semibold">{t('מידה', 'Size')}</th>
          {sizes.map(size => (
            <th key={size} scope="col" dir="ltr" className="px-3 py-3.5 text-center font-semibold">{size}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, i) => (
          <tr key={`${row.key}-${i}`} className={i % 2 ? 'bg-brand-mist' : 'bg-white'}>
            {/* Its own background, not the row's: a sticky cell slides over the
                others, and without one the numbers show through it. */}
            <th scope="row" className={`sticky start-0 z-10 whitespace-nowrap px-4 py-3.5 text-start font-medium text-brand-navy/70 ${i % 2 ? 'bg-brand-mist' : 'bg-white'}`}>{measureText(row)}</th>
            {sizes.map(size => (
              <td key={size} dir="ltr" className="px-3 py-3.5 text-center tabular-nums text-brand-navy">{row.values?.[size] || '-'}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function KidsTable() {
  return (
    <table className="w-full min-w-[32rem] text-sm">
      <thead>
        <tr className="bg-brand-navy text-white">
          {KIDS_COLUMNS.map((col, ci) => (
            <th key={col.key} scope="col"
              className={`px-3 py-3.5 text-center font-semibold ${ci === 0 ? 'sticky start-0 z-10 bg-brand-navy' : ''}`}>{col.label}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {KIDS_ROWS.map((row, i) => (
          <tr key={row.size} className={i % 2 ? 'bg-brand-mist' : 'bg-white'}>
            {KIDS_COLUMNS.map((col, ci) => (
              <td key={col.key} dir="ltr"
                className={`px-3 py-3.5 text-center tabular-nums ${ci === 0
                  ? `sticky start-0 z-10 font-semibold text-brand-navy ${i % 2 ? 'bg-brand-mist' : 'bg-white'}`
                  : 'text-brand-navy/80'}`}>
                {row[col.key]}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function SizeChartTable({ tab }) {
  // The tables are edited in the admin: re-render once the saved ones load.
  useSizeCharts();
  return (
    <div>
      <p className="mb-2 text-xs text-brand-navy/55 sm:hidden">{t('אפשר להחליק את הטבלה הצידה לשאר המידות', 'Swipe the table sideways for the other sizes')}</p>
      <div className="overflow-x-auto rounded-2xl ring-1 ring-brand-line">
      {tab !== 'kids' && SIZE_DATA[tab] && <MeasureTable rows={SIZE_DATA[tab].rows} sizes={SIZE_DATA[tab].sizes} />}
      {tab === 'kids' && <KidsTable />}
      </div>
    </div>
  );
}

export function SizeTips({ compact = false }) {
  useSizeCharts();
  return (
    <div>
      <h3 className={`font-semibold text-brand-navy ${compact ? 'text-base' : 'text-lg'}`}>{t('איך מודדים נכון?', 'How to measure')}</h3>
      <ol className="mt-4 space-y-3">
        {SIZE_TIPS.map((tip, i) => (
          <li key={tip} className="flex items-start gap-3 text-[15px] leading-relaxed text-brand-navy/75">
            <span className="mt-0.5 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-white text-xs font-bold text-brand-orange-ink shadow-card">
              {i + 1}
            </span>
            {tip}
          </li>
        ))}
      </ol>
    </div>
  );
}
