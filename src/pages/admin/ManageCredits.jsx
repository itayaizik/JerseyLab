import React, { useState, useEffect, useMemo } from 'react';
import { Wallet, Loader2, Check } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { supabase } from '@/lib/supabase';
import { formatDate } from '@/lib/dates';
import { useSiteSettings, saveSiteSetting } from '@/lib/siteConfig';
import { creditConfig, CREDIT_KEYS, REASON_LABELS } from '@/lib/credits';

// Store credit. The rules (on or off, how much an order earns, how much of an
// order credit may pay for), a way to add or take credit by hand, and who holds
// how much. Credit itself is a ledger in supabase/credits.sql: this page only
// reads it and writes through the admin functions.

const input = 'rounded-lg w-full bg-white border border-brand-line px-3 py-2.5 text-sm text-chalk focus:border-turf focus:outline-none';

const ADJUST_ERRORS = {
  no_account: 'אין חשבון באתר עם האימייל הזה. הלקוח צריך להירשם קודם.',
  bad_amount: 'הכנס סכום שאינו אפס.',
  forbidden: 'אין הרשאה.',
};

function RulesCard() {
  const settings = useSiteSettings();
  const [earn, setEarn] = useState('');
  const [max, setMax] = useState('');
  const [saved, setSaved] = useState('');
  const [error, setError] = useState('');
  const cfg = creditConfig(settings);

  useEffect(() => {
    if (!settings) return;
    setEarn(String(cfg.earnPercent));
    setMax(String(cfg.maxPercent));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!settings]);

  const save = async (key, value, label) => {
    setError('');
    try {
      await saveSiteSetting(key, value);
      setSaved(label);
      setTimeout(() => setSaved(s => (s === label ? '' : s)), 2000);
    } catch { setError('השמירה נכשלה. נסה שוב.'); }
  };

  const percentField = (id, label, value, setValue, key, help) => (
    <div>
      <label htmlFor={id} className="text-sm text-varnish block mb-1">{label}</label>
      <div className="flex items-center gap-2">
        <input id={id} type="number" min="0" max="100" dir="ltr" value={value} onChange={e => setValue(e.target.value)} className={`${input} max-w-[7rem]`} />
        <span className="text-sm text-varnish">%</span>
        <button type="button" onClick={() => save(key, String(Math.min(100, Math.max(0, Number(value) || 0))), id)}
          className="rounded-lg bg-turf text-pitch px-3 py-2 text-xs font-bold hover:bg-turf/90">שמירה</button>
        {saved === id && <span className="inline-flex items-center gap-1 text-xs text-turf"><Check className="w-3.5 h-3.5" /> נשמר</span>}
      </div>
      <p className="text-xs text-brand-navy/50 mt-1">{help}</p>
    </div>
  );

  return (
    <section className="rounded-2xl border border-brand-line bg-white p-5">
      <h2 className="font-heading font-bold text-base text-chalk">הכללים</h2>
      <label className="mt-4 flex cursor-pointer items-center gap-3">
        <input type="checkbox" checked={cfg.enabled}
          onChange={e => save(CREDIT_KEYS.enabled, e.target.checked ? 'yes' : 'no', 'enabled')}
          className="h-4 w-4 accent-[#E8622A]" />
        <span className="text-sm text-chalk">מערכת הקרדיטים פעילה (לקוחות רואים קרדיט ואפשר לנצל אותו בסל)</span>
        {saved === 'enabled' && <span className="inline-flex items-center gap-1 text-xs text-turf"><Check className="w-3.5 h-3.5" /> נשמר</span>}
      </label>
      <p className="text-xs text-brand-navy/50 mt-1 ms-7">כבוי כברירת מחדל. כשהוא כבוי לקוחות לא רואים קרדיט בסל, אבל קרדיט שנצבר נשמר.</p>
      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        {percentField('credit-earn', 'כמה חוזר ללקוח על הזמנה שהושלמה', earn, setEarn, CREDIT_KEYS.earn,
          'מחושב משווי החולצות אחרי הנחות. נוסף אוטומטית כשמסמנים הזמנה כ"סגור", פעם אחת להזמנה, ורק ללקוח שהזמין מחשבון רשום.')}
        {percentField('credit-max', 'כמה מההזמנה אפשר לשלם בקרדיט', max, setMax, CREDIT_KEYS.max,
          'תקרה, כדי שהקרדיט לא יכסה הזמנה שלמה. 100 = בלי הגבלה.')}
      </div>
      {error && <p className="text-redcard text-sm mt-3">{error}</p>}
    </section>
  );
}

function AdjustCard({ onDone }) {
  const [email, setEmail] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    const { data, error } = await supabase.rpc('admin_adjust_credits', { p_email: email, p_amount: Number(amount), p_note: note || null });
    setBusy(false);
    if (error || !data?.ok) {
      setMessage({ ok: false, text: ADJUST_ERRORS[data?.reason] || 'הפעולה נכשלה. אם עוד לא הרצת את supabase/credits.sql, זו הסיבה.' });
      return;
    }
    setMessage({ ok: true, text: `נשמר. היתרה של הלקוח עכשיו ₪${data.balance}.` });
    setEmail(''); setAmount(''); setNote('');
    onDone();
  };

  return (
    <section className="rounded-2xl border border-brand-line bg-white p-5">
      <h2 className="font-heading font-bold text-base text-chalk">הוספה או הורדה ידנית</h2>
      <p className="text-xs text-brand-navy/55 mt-1">למשל פיצוי, מתנה, או תיקון. מינוס מוריד קרדיט.</p>
      <form onSubmit={submit} className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,2fr)_auto] sm:items-end">
        <div>
          <label htmlFor="adj-email" className="text-sm text-varnish block mb-1">אימייל החשבון</label>
          <input id="adj-email" type="email" dir="ltr" required value={email} onChange={e => setEmail(e.target.value)} className={input} />
        </div>
        <div>
          <label htmlFor="adj-amount" className="text-sm text-varnish block mb-1">סכום ב-₪</label>
          <input id="adj-amount" type="number" dir="ltr" required value={amount} onChange={e => setAmount(e.target.value)} placeholder="20 או -20" className={input} />
        </div>
        <div>
          <label htmlFor="adj-note" className="text-sm text-varnish block mb-1">הערה (הלקוח רואה אותה)</label>
          <input id="adj-note" value={note} maxLength={120} onChange={e => setNote(e.target.value)} className={input} />
        </div>
        <button type="submit" disabled={busy || !email || !amount}
          className="rounded-xl bg-turf text-pitch px-5 py-2.5 font-heading font-bold text-sm hover:bg-turf/90 disabled:opacity-50 flex items-center gap-2 justify-center">
          {busy && <Loader2 className="w-4 h-4 animate-spin" />} עדכון
        </button>
      </form>
      {message && <p role="status" className={`text-sm mt-3 ${message.ok ? 'text-turf' : 'text-redcard'}`}>{message.text}</p>}
    </section>
  );
}

export default function ManageCredits() {
  const [rows, setRows] = useState(null);
  const [failed, setFailed] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    base44.entities.CreditLedger.list('-created_date', 1000)
      .then(setRows)
      .catch(() => setFailed(true));
  }, [reload]);

  const customers = useMemo(() => {
    const map = new Map();
    for (const r of rows || []) {
      const c = map.get(r.user_id) || { userId: r.user_id, email: '', balance: 0, earned: 0, spent: 0, last: r.created_date };
      c.email = c.email || r.email || '';
      const amount = Number(r.amount);
      c.balance += amount;
      if (amount > 0) c.earned += amount; else c.spent -= amount;
      map.set(r.user_id, c);
    }
    return [...map.values()].sort((a, b) => b.balance - a.balance);
  }, [rows]);

  const outstanding = customers.reduce((sum, c) => sum + Math.max(c.balance, 0), 0);

  return (
    <div className="max-w-4xl">
      <h1 className="font-heading font-black text-2xl text-turf flex items-center gap-2"><Wallet className="w-6 h-6" /> קרדיטים</h1>
      <p className="text-sm text-brand-navy/60 mt-1 mb-6">קרדיט הוא כסף שהלקוח צבר אצלכם ומנצל בהזמנה הבאה. כל תנועה נרשמת עם תאריך, סיבה והזמנה.</p>

      <div className="space-y-6">
        <RulesCard />
        <AdjustCard onDone={() => setReload(n => n + 1)} />

        <section className="rounded-2xl border border-brand-line bg-white p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-heading font-bold text-base text-chalk">מי מחזיק קרדיט</h2>
            {rows && <span className="text-xs text-varnish">סה"כ קרדיט פתוח: <span className="font-mono text-chalk">₪{outstanding}</span> (זו התחייבות שלכם ללקוחות)</span>}
          </div>
          {failed ? (
            <p className="text-sm text-redcard mt-3">לא הצלחנו לטעון. אם עוד לא הרצת את supabase/credits.sql, זו הסיבה.</p>
          ) : !rows ? (
            <div className="mt-4 h-16 rounded-xl skeleton" />
          ) : customers.length === 0 ? (
            <p className="text-sm text-varnish mt-3">עוד אין קרדיט במערכת. הוא יתחיל להצטבר כשתסמן הזמנה כ"סגור", או כשתוסיף ידנית.</p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-start text-xs text-varnish">
                    <th className="text-start font-normal pb-2">לקוח</th>
                    <th className="text-start font-normal pb-2">יתרה</th>
                    <th className="text-start font-normal pb-2">נצבר</th>
                    <th className="text-start font-normal pb-2">נוצל</th>
                    <th className="text-start font-normal pb-2">אחרון</th>
                  </tr>
                </thead>
                <tbody>
                  {customers.map(c => (
                    <tr key={c.userId} className="border-t border-brand-line">
                      <td dir="ltr" className="py-2 text-start">{c.email || c.userId.slice(0, 8)}</td>
                      <td className="py-2 font-mono font-bold text-chalk">₪{c.balance}</td>
                      <td className="py-2 font-mono text-varnish">₪{c.earned}</td>
                      <td className="py-2 font-mono text-varnish">₪{c.spent}</td>
                      <td className="py-2 text-varnish">{formatDate(c.last, '')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {rows && rows.length > 0 && (
          <section className="rounded-2xl border border-brand-line bg-white p-5">
            <h2 className="font-heading font-bold text-base text-chalk">תנועות אחרונות</h2>
            <ul className="mt-3 divide-y divide-brand-line text-sm">
              {rows.slice(0, 30).map(r => {
                const amount = Number(r.amount);
                return (
                  <li key={r.id} className="flex items-center justify-between gap-3 py-2">
                    <span className="min-w-0">
                      <span dir="ltr" className="text-start">{r.email || r.user_id.slice(0, 8)}</span>
                      <span className="text-varnish"> · {(REASON_LABELS[r.reason] || REASON_LABELS.manual)()}{r.note ? ` · ${r.note}` : ''} · {formatDate(r.created_date, '')}</span>
                    </span>
                    <span className={`font-mono font-bold ${amount > 0 ? 'text-turf' : 'text-chalk'}`}>{amount > 0 ? '+' : '-'}₪{Math.abs(amount)}</span>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
