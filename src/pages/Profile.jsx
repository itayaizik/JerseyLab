import React, { useState, useEffect, useMemo } from 'react';
import LiquidButton from '@/components/shop/LiquidButton';
import { useNavigate, Link } from 'react-router-dom';
import { Heart, MessageCircle, LogOut, Package, Check, Wallet } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import ProductImage from '@/components/ui/ProductImage';
import EmptyState from '@/components/ui/EmptyState';
import Breadcrumb from '@/components/shop/Breadcrumb';
import { WHATSAPP_URL, INSTAGRAM_URL } from '@/lib/contact';
import { formatDate } from '@/lib/dates';
import { shirtBasePrice } from '@/lib/cart';
import { BOX_TYPES } from '@/lib/mysteryBox';
import { t, isEn } from '@/lib/i18n';
import { shirtName } from '@/lib/english';
import { useCreditConfig, useCreditBalance, REASON_LABELS } from '@/lib/credits';

// An order moves through these three states; the badge alone did not tell a
// customer whether anything was still going to happen.
const STATUS_STEPS = [t('נשלחה', 'Sent'), t('יצרנו קשר', 'Contacted'), t('הושלמה', 'Completed')];
const STATUS_STEP = { new: 0, contacted: 1, closed: 2 };
const STATUS_STYLE = {
  new: 'bg-brand-orange-soft text-brand-orange-ink',
  contacted: 'bg-amber-100 text-amber-900',
  closed: 'bg-emerald-50 text-emerald-700',
};
const STATUS_LABELS = { new: t('חדשה', 'New'), contacted: t('נוצר קשר', 'Contacted'), closed: t('הושלמה', 'Completed') };

// Short, readable handle for an order - what a customer quotes to us in chat.
function orderRef(request) {
  return `#${String(request.order_id || request.id).slice(-6).toUpperCase()}`;
}

// Orders store the Hebrew name. A catalogue shirt gets its English name from
// the shirt itself; a mystery box ("מיסטרי בוקס — רטרו") from its box type.
function requestName(request, shirt) {
  if (shirt) return shirtName(shirt);
  const name = request.shirt_name || t('חולצה', 'Shirt');
  if (!isEn || !name.startsWith('מיסטרי בוקס')) return name;
  const box = BOX_TYPES.find(b => name.endsWith(b.label));
  return box ? `Mystery Box — ${box.labelEn}` : 'Mystery Box';
}

// The customer's store credit: what they have, and how it came and went. Shown
// once the shop has switched credit on, or to anyone who already holds some.
function CreditSection({ user }) {
  const cfg = useCreditConfig();
  const [balance] = useCreditBalance(user);
  const [history, setHistory] = useState([]);

  useEffect(() => {
    if (!user) return;
    base44.entities.CreditLedger.list('-created_date', 15).then(setHistory).catch(() => setHistory([]));
  }, [user]);

  if (balance == null || (!cfg.enabled && !history.length)) return null;

  return (
    <section className="mt-4 rounded-3xl bg-brand-mist p-6" aria-labelledby="credit-heading">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 id="credit-heading" className="text-sm text-brand-navy/55">{t('הקרדיט שלי', 'My credit')}</h2>
          <p className="mt-1 text-3xl font-bold tabular-nums text-brand-navy">₪{balance}</p>
          <p className="mt-2 max-w-md text-[13px] leading-relaxed text-brand-navy/60">
            {cfg.enabled
              ? t(`על כל הזמנה שהושלמה מקבלים ${cfg.earnPercent}% קרדיט. אפשר לנצל אותו בסל, עד ${cfg.maxPercent}% מערך ההזמנה.`,
                  `Every completed order earns ${cfg.earnPercent}% credit. Use it in the cart, up to ${cfg.maxPercent}% of an order.`)
              : t('הקרדיט שצברתם שמור אצלנו.', 'The credit you have earned is kept for you.')}
          </p>
        </div>
        <Wallet className="h-6 w-6 flex-shrink-0 text-brand-orange-ink" aria-hidden="true" />
      </div>
      {history.length > 0 && (
        <ul className="mt-4 divide-y divide-brand-line rounded-2xl bg-white px-4">
          {history.map(row => {
            const amount = Number(row.amount);
            return (
              <li key={row.id} className="flex items-center justify-between gap-3 py-3 text-[14px]">
                <span className="min-w-0">
                  <span className="block truncate text-brand-navy">{(REASON_LABELS[row.reason] || REASON_LABELS.manual)()}</span>
                  <span className="block text-[12px] text-brand-navy/50">{formatDate(row.created_date, '')}{row.note ? ` · ${row.note}` : ''}</span>
                </span>
                <span className={`flex-shrink-0 font-semibold tabular-nums ${amount > 0 ? 'text-emerald-700' : 'text-brand-navy'}`}>
                  {amount > 0 ? '+' : '-'}₪{Math.abs(amount)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export default function Profile() {
  const [user, setUser] = useState(null);
  const [requests, setRequests] = useState([]);
  const [shirtsById, setShirtsById] = useState({});
  const [wishlistCount, setWishlistCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    async function load() {
      try {
        const me = await base44.auth.me();
        setUser(me);
        const [reqs, wl] = await Promise.all([
          base44.entities.InterestRequest.filter({ user_id: me.id }, '-created_date', 20),
          base44.entities.Wishlist.filter({ user_id: me.id }),
        ]);
        setRequests(reqs);
        setWishlistCount(wl.length);
        const shirtIds = [...new Set(reqs.map(r => r.shirt_id).filter(Boolean))];
        if (shirtIds.length) {
          const shirts = await Promise.all(shirtIds.map(id => base44.entities.Shirt.get(id).catch(() => null)));
          setShirtsById(Object.fromEntries(shirts.filter(Boolean).map(s => [s.id, s])));
        }
      } catch {
        if (!navigator.onLine) setError(true);
        else navigate('/login');
      }
      setLoading(false);
    }
    load();
  }, []);

  // Items from the same cart checkout share an order_id - group them so a
  // multi-shirt order shows as one card instead of N disconnected ones.
  const requestGroups = useMemo(() => {
    const map = new Map();
    for (const r of requests) {
      const key = r.order_id || r.id;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(r);
    }
    return Array.from(map.values());
  }, [requests]);

  const handleLogout = async () => {
    await base44.auth.logout('/');
  };

  if (error) {
    return (
      <div className="shop-container py-16">
        <EmptyState
          icon={Package}
          title={t('לא הצלחנו לטעון את החשבון', "We couldn't load your account")}
          description={t('בדקו את החיבור לאינטרנט ונסו שוב.', 'Check your internet connection and try again.')}
          actionLabel={t('לנסות שוב', 'Try again')}
          onAction={() => window.location.reload()}
        />
      </div>
    );
  }

  if (loading) {
    return (
      <div className="shop-container py-8 lg:py-12" aria-busy="true">
        <div className="h-32 rounded-3xl skeleton" />
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {[0, 1, 2].map(i => <div key={i} className="h-28 rounded-3xl skeleton" />)}
        </div>
      </div>
    );
  }

  const newRequests = requests.filter(r => r.status === 'new').length;

  return (
    <div className="shop-container py-8 lg:py-12">
      <Breadcrumb trail={[{ label: t('החשבון שלי', 'My account') }]} />

      <div className="shop-card flex flex-wrap items-center justify-between gap-5 p-6 sm:p-8">
        <div className="flex min-w-0 items-center gap-4">
          <div className="flex h-16 w-16 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-orange to-brand-navy text-2xl font-bold text-white">
            {user?.full_name?.[0]?.toUpperCase() || '?'}
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-bold text-brand-navy sm:text-3xl">{user?.full_name || t('החשבון שלי', 'My account')}</h1>
            <p dir="ltr" className="truncate text-start text-[15px] text-brand-navy/55">{user?.email}</p>
          </div>
        </div>
        <LiquidButton variant="secondary" type="button" onClick={handleLogout}>
          <LogOut className="h-4 w-4" aria-hidden="true" />
          {t('התנתקות', 'Log out')}
        </LiquidButton>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-3">
        <Link to="/wishlist" className="group rounded-3xl bg-brand-mist p-6 transition hover:bg-brand-mist-dark">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm text-brand-navy/55">{t('מועדפים', 'Wishlist')}</p>
              <p className="mt-1 text-3xl font-bold tabular-nums text-brand-navy">{wishlistCount}</p>
            </div>
            <Heart className="h-6 w-6 text-brand-orange-ink transition-transform group-hover:scale-110" aria-hidden="true" />
          </div>
        </Link>

        <a href="#requests" className="group rounded-3xl bg-brand-mist p-6 transition hover:bg-brand-mist-dark">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm text-brand-navy/55">{t('הזמנות ובקשות', 'Orders and requests')}</p>
              <p className="mt-1 text-3xl font-bold tabular-nums text-brand-navy">{requests.length}</p>
            </div>
            <MessageCircle className="h-6 w-6 text-brand-navy transition-transform group-hover:scale-110" aria-hidden="true" />
          </div>
          {newRequests > 0 && (
            <span className="mt-3 inline-flex rounded-full bg-brand-orange px-2.5 py-1 text-xs font-semibold text-white">
              {t(`${newRequests} חדשות`, `${newRequests} new`)}
            </span>
          )}
        </a>

        <Link to="/catalog" className="group rounded-3xl bg-brand-navy p-6 text-white transition hover:bg-brand-navy-light">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm text-white/60">{t('מחפשים עוד?', 'Looking for more?')}</p>
              <p className="mt-2 text-lg font-semibold">{t('לכל החולצות', 'All shirts')}</p>
            </div>
            <Package className="h-6 w-6 text-brand-gold transition-transform group-hover:scale-110" aria-hidden="true" />
          </div>
        </Link>
      </div>

      <CreditSection user={user} />

      <section id="requests" className="mt-12 scroll-mt-28" aria-labelledby="requests-heading">
        <div className="mb-6 flex items-center justify-between">
          <h2 id="requests-heading" className="text-2xl font-bold text-brand-navy sm:text-[1.75rem]">{t('ההזמנות שלי', 'My orders')}</h2>
          {requestGroups.length > 0 && (
            <span className="text-sm text-brand-navy/55">{t('סה״כ', 'Total')} {requestGroups.length}</span>
          )}
        </div>

        {requestGroups.length > 0 ? (
          <div className="space-y-4">
            {requestGroups.map(group => {
              const first = group[0];
              const step = STATUS_STEP[first.status] ?? 0;
              const ref = orderRef(first);
              const channel = first.contact_channel === 'instagram' ? 'instagram' : 'whatsapp';
              const askUrl = channel === 'instagram'
                ? INSTAGRAM_URL
                : `${WHATSAPP_URL}?text=${encodeURIComponent(t(`היי, לגבי הזמנה ${ref}`, `Hi, about order ${ref}`))}`;

              return (
                <article key={first.order_id || first.id} className="overflow-hidden rounded-3xl border border-brand-line bg-white">
                  {/* Order header - the reference number is what a customer
                      actually needs when they message us about this order. */}
                  <div className="flex items-center justify-between gap-3 px-5 py-4">
                    <div className="min-w-0">
                      <p dir="ltr" className="text-start text-base font-semibold tabular-nums text-brand-navy">{ref}</p>
                      <p className="mt-0.5 text-[13px] text-brand-navy/55">
                        {formatDate(first.created_date, t('ללא תאריך', 'No date'))}
                        {group.length > 1 && ` · ${t(`${group.length} פריטים`, `${group.length} items`)}`}
                      </p>
                    </div>
                    <span className={`flex-shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${STATUS_STYLE[first.status] || 'bg-brand-mist text-brand-navy'}`}>
                      {STATUS_LABELS[first.status] || first.status}
                    </span>
                  </div>

                  {/* Where the order stands. Without this the status word alone
                      left people unsure whether anything happens next. */}
                  <ol className="flex items-center gap-2 border-y border-brand-line px-5 py-3">
                    {STATUS_STEPS.map((label, i) => (
                      <React.Fragment key={label}>
                        <li className="flex min-w-0 items-center gap-2">
                          <span className={`flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${i <= step ? 'bg-brand-orange text-white' : 'bg-brand-mist text-brand-navy/40'}`}>
                            {i < step ? <Check className="h-3.5 w-3.5" /> : i + 1}
                          </span>
                          <span className={`truncate text-[13px] ${i <= step ? 'font-medium text-brand-navy' : 'text-brand-navy/40'}`}>{label}</span>
                        </li>
                        {i < STATUS_STEPS.length - 1 && (
                          <span aria-hidden="true" className={`h-0.5 flex-1 rounded-full ${i < step ? 'bg-brand-orange' : 'bg-brand-line'}`} />
                        )}
                      </React.Fragment>
                    ))}
                  </ol>

                  <ul className="divide-y divide-brand-line px-5">
                    {group.map(r => {
                      const shirt = shirtsById[r.shirt_id];
                      // A mystery box has no catalogue page to link to, so the
                      // row stays plain text rather than pointing at a 404.
                      const Thumb = shirt ? Link : 'div';
                      const thumbProps = shirt ? { to: `/shirt/${r.shirt_id}` } : {};
                      return (
                        <li key={r.id} className="flex items-center gap-4 py-4">
                          <Thumb {...thumbProps} className="relative h-16 w-16 flex-shrink-0 overflow-hidden rounded-2xl bg-brand-mist">
                            <ProductImage src={shirt?.main_image} alt="" sizes="64px" className="h-full w-full object-cover" />
                          </Thumb>
                          <div className="min-w-0 flex-1">
                            <Thumb {...thumbProps}
                              className={`line-clamp-2 text-[15px] font-semibold text-brand-navy ${shirt ? 'transition hover:text-brand-orange-ink' : ''}`}>
                              {requestName(r, shirt)}
                            </Thumb>
                            <div className="mt-1.5 flex flex-wrap gap-1.5">
                              {r.wanted_size && (
                                <span dir="ltr" className="rounded-full bg-brand-mist px-2.5 py-0.5 text-xs font-semibold text-brand-navy">{r.wanted_size}</span>
                              )}
                              {r.message?.includes('גרסת שחקן') && (
                                <span className="rounded-full bg-brand-orange-soft px-2.5 py-0.5 text-xs font-semibold text-brand-orange-ink">{t('גרסת שחקן', 'Player version')}</span>
                              )}
                            </div>
                          </div>
                          {shirt && (
                            <span className="flex-shrink-0 text-[15px] font-semibold tabular-nums text-brand-navy">₪{shirtBasePrice(shirt)}</span>
                          )}
                        </li>
                      );
                    })}
                  </ul>

                  {first.message && !first.message.includes('סל קניות') && (
                    <div className="mx-5 mb-4 rounded-2xl bg-brand-mist p-4">
                      <p className="text-xs text-brand-navy/50">{t('הערה שצירפתם', 'Your note')}</p>
                      <p dir="auto" className="mt-1 text-start text-sm text-brand-navy">{first.message}</p>
                    </div>
                  )}

                  {/* Nothing is paid on the site, so the only real next action is
                      to talk to us - make it one tap, with the order already
                      named in the message. */}
                  <div className="flex flex-wrap items-center justify-between gap-3 bg-brand-mist/70 px-5 py-3">
                    <p className="text-[13px] text-brand-navy/60">
                      {first.status === 'closed'
                        ? t('ההזמנה הושלמה.', 'This order is complete.')
                        : channel === 'instagram'
                          ? t('נחזור אליכם באינסטגרם.', "We'll get back to you on Instagram.")
                          : t('נחזור אליכם בוואטסאפ.', "We'll get back to you on WhatsApp.")}
                    </p>
                    <LiquidButton variant="dark" href={askUrl} target="_blank" rel="noopener noreferrer" className="min-h-[2.75rem] px-4 text-sm">
                      <MessageCircle className="h-4 w-4" aria-hidden="true" />
                      {t('שאלה על ההזמנה', 'Ask about this order')}
                    </LiquidButton>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <EmptyState
            icon={MessageCircle}
            title={t('עדיין לא שלחתם הזמנות', "You haven't sent any orders yet")}
            description={t('כשתשלחו הזמנה היא תופיע כאן, עם מספר סימוכין ומעקב אחרי הסטטוס.', 'When you send an order it will appear here, with a reference number and its status.')}
            actionLabel={t('לכל החולצות', 'All shirts')}
            actionTo="/catalog"
            secondaryLabel={t('בקשת חולצה שאין באתר', "Request a shirt we don't have")}
            secondaryTo="/request-shirt"
          />
        )}
      </section>
    </div>
  );
}
