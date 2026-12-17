// Store credit: what a customer has, what they can use, and pricing a cart with it.
//
// The balance is the sum of a ledger (supabase/credits.sql). Credit is earned
// when an order is completed (the admin's status change grants it) or granted by
// hand, and spent at checkout like a coupon: the amount is written into the
// order's prices, because nothing is paid on the site, and recorded in the ledger
// by spend_credits() so it cannot be spent twice.
//
// The rules are three settings the owner edits in ניהול > קרדיטים:
//   credits_enabled      'yes' to show credit to customers at all
//   credits_earn_percent how much of a completed order comes back as credit
//   credits_max_percent  the most of an order that credit may pay for

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { cartTotal } from '@/lib/cart';
import { spreadDiscount } from '@/lib/coupons';
import { useSiteSettings, loadSiteSettings } from '@/lib/siteConfig';
import { t } from '@/lib/i18n';

export const CREDIT_KEYS = {
  enabled: 'credits_enabled',
  earn: 'credits_earn_percent',
  max: 'credits_max_percent',
};

export const DEFAULT_EARN_PERCENT = 5;
export const DEFAULT_MAX_PERCENT = 50;

const percent = (value, fallback) => {
  const n = Number(value);
  return value !== '' && value != null && Number.isFinite(n) && n >= 0 && n <= 100 ? n : fallback;
};

export function creditConfig(settings) {
  return {
    // Off until the owner switches it on: credit is money, so it should not
    // appear to customers the moment the feature is deployed.
    enabled: settings?.[CREDIT_KEYS.enabled] === 'yes',
    earnPercent: percent(settings?.[CREDIT_KEYS.earn], DEFAULT_EARN_PERCENT),
    maxPercent: percent(settings?.[CREDIT_KEYS.max], DEFAULT_MAX_PERCENT),
  };
}

// For code outside a component (the admin's status change).
export const siteCreditSettings = () => loadSiteSettings().then(creditConfig);

export function useCreditConfig() {
  return creditConfig(useSiteSettings());
}

// What a completed order of this value earns, in whole shekels.
export const creditEarned = (orderValue, earnPercent) => Math.floor((Number(orderValue) || 0) * earnPercent / 100);

// The most a customer can put towards an order: what they have, capped at the
// share of the order credit may cover, in whole shekels.
export const maxUsable = (balance, itemsTotal, maxPercent) =>
  Math.max(0, Math.floor(Math.min(Number(balance) || 0, (Number(itemsTotal) || 0) * maxPercent / 100)));

export async function fetchBalance() {
  const { data, error } = await supabase.rpc('my_credit_balance');
  if (error) return null;
  return Number(data) || 0;
}

export function spendCredits(orderId, amount) {
  return supabase.rpc('spend_credits', { p_order_id: orderId, p_amount: amount })
    .then(({ data, error }) => (error ? { ok: false, reason: 'unavailable' } : data));
}

// Best effort: called when the order failed to save after the credit was spent.
export function refundCredits(orderId) {
  return Promise.resolve(supabase.rpc('refund_credits', { p_order_id: orderId })).catch(() => {});
}

const REASONS = {
  insufficient: () => t('הקרדיט שלכם השתנה. בדקו את הסכום ושלחו שוב.', 'Your credit has changed. Check the total and send again.'),
  duplicate: () => t('ההזמנה הזו כבר נשלחה.', 'This order was already sent.'),
  not_signed_in: () => t('צריך להתחבר כדי להשתמש בקרדיט.', 'Sign in to use credit.'),
  unavailable: () => t('לא הצלחנו להשתמש בקרדיט. נסו שוב בעוד רגע.', "We couldn't use your credit. Please try again in a moment."),
};
export const creditReason = (reason) => (REASONS[reason] || REASONS.unavailable)();

// The signed-in customer's balance, refreshed when `refreshKey` changes.
export function useCreditBalance(user, refreshKey = 0) {
  const [balance, setBalance] = useState(null);
  useEffect(() => {
    let cancelled = false;
    if (!user) { setBalance(null); return undefined; }
    fetchBalance().then(value => { if (!cancelled) setBalance(value); });
    return () => { cancelled = true; };
  }, [user, refreshKey]);
  return [balance, setBalance];
}

// What the credit does to this cart: { discount, items }, the same shape as a
// coupon's, with the amount written into each item's price.
export function applyCredits(items, amount) {
  const list = items || [];
  const subtotal = cartTotal(list);
  const discount = Math.max(0, Math.min(Math.floor(Number(amount) || 0), subtotal));
  if (!discount) return { discount: 0, items: list };
  const indexes = list.map((_, i) => i);
  const priced = spreadDiscount(list, indexes, discount, subtotal,
    share => ({ label: 'קרדיט', labelEn: 'Credit', value: `-₪${share}` }));
  return { discount, items: priced };
}

// How a ledger row reads to the customer.
export const REASON_LABELS = {
  order_reward: () => t('קרדיט על הזמנה', 'Credit for an order'),
  manual: () => t('קרדיט מהחנות', 'Credit from the shop'),
  spend: () => t('שימוש בהזמנה', 'Used on an order'),
  refund: () => t('החזר קרדיט', 'Credit returned'),
};
