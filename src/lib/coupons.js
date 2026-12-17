// Coupon codes: checking one, and pricing the cart with it.
//
// The rules live in the coupons_raw table, which only the admin can read. The
// cart asks check_coupon() about the one code the customer typed and gets back
// just what it needs to price the order (supabase/coupons.sql).
//
// There is no payment on the site, so the discount is written into the order
// itself: each discounted item's final price goes down by its share, and the
// item says which code did it. The admin panel, the emails and the sales report
// all read that final price, so they agree without knowing coupons exist.

import { supabase } from '@/lib/supabase';
import { cartItemTotal } from '@/lib/cart';
import { MYSTERY_BOX_ID } from '@/lib/mysteryBox';
import { t } from '@/lib/i18n';

export const normalizeCode = (code) => String(code ?? '').trim().toUpperCase().replace(/\s+/g, '');

// One spelling of a phone number.
//
// People type 054-123-4567, 054 123 4567, +972 54 123 4567 and 0541234567,
// and all four are the same person - but the phone is the key a coupon limited
// to one use per customer is checked against, so without this the same person
// gets the same single-use coupon again by typing dashes the second time.
//
// Israeli numbers given in international form come back to the local 0 prefix,
// because that is the shape the rest of them are stored in.
export function normalizePhone(phone) {
  const digits = String(phone ?? '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('972')) return `0${digits.slice(3)}`;
  if (digits.startsWith('00972')) return `0${digits.slice(5)}`;
  return digits;
}

// A code printed as FRIENDS25, typed without switching the keyboard out of
// Hebrew, arrives as ןרןקמגד25. The keys are the same ones, so the letters are
// mapped back before the code is given up on: a customer should not have to
// notice which language their keyboard is in.
const HEBREW_KEYS = {
  'ק': 'E', 'ר': 'R', 'א': 'T', 'ט': 'Y', 'ו': 'U', 'ן': 'I', 'ם': 'O', 'פ': 'P',
  'ש': 'A', 'ד': 'S', 'ג': 'D', 'כ': 'F', 'ע': 'G', 'י': 'H', 'ח': 'J', 'ל': 'K', 'ך': 'L',
  'ז': 'Z', 'ס': 'X', 'ב': 'C', 'ה': 'V', 'נ': 'B', 'מ': 'N', 'צ': 'M',
};

const fromHebrewKeyboard = (code) => code.replace(/[֐-׿]/g, ch => HEBREW_KEYS[ch] ?? ch);

// The spellings worth trying for what was typed, best first.
export function codeVariants(code) {
  const typed = normalizeCode(code);
  const swapped = fromHebrewKeyboard(typed);
  return swapped === typed ? [typed] : [typed, swapped];
}

const REASONS = {
  not_found: () => t('הקוד לא קיים או שכבר לא בתוקף', "This code doesn't exist or is no longer active"),
  not_started: () => t('הקוד עוד לא פעיל', "This code isn't active yet"),
  expired: () => t('תוקף הקוד פג', 'This code has expired'),
  used_up: () => t('הקוד כבר נוצל עד הסוף', 'This code has been fully used'),
  already_used: () => t('כבר השתמשתם בקוד הזה', "You've already used this code"),
  unavailable: () => t('לא הצלחנו לבדוק את הקוד. נסו שוב בעוד רגע.', "We couldn't check the code. Please try again in a moment."),
};
export const couponReason = (reason) => (REASONS[reason] || REASONS.not_found)();

// { ok: true, coupon } or { ok: false, message }.
export async function checkCoupon(code, { email, phone } = {}) {
  const normalized = normalizeCode(code);
  if (!normalized) return { ok: false, message: couponReason('not_found') };
  let reason = 'not_found';
  for (const candidate of codeVariants(normalized)) {
    const { data, error } = await supabase.rpc('check_coupon', {
      p_code: candidate, p_email: email || null, p_phone: phone || null,
    });
    if (error) return { ok: false, message: couponReason('unavailable') };
    if (data?.ok) return { ok: true, coupon: data };
    reason = data?.reason;
    // Only an unknown code is worth trying in the other keyboard: a code that
    // exists but has run out should say so, not "no such code".
    if (reason !== 'not_found') break;
  }
  return { ok: false, message: couponReason(reason) };
}

// Best effort: the order is already saved when this runs.
export function redeemCoupon({ code, orderId, email, phone, discount }) {
  return supabase.rpc('redeem_coupon', {
    p_code: code, p_order_id: orderId, p_email: email, p_phone: phone, p_discount: discount,
  });
}

const isMystery = (item) => item?.shirtId === MYSTERY_BOX_ID;

function eligible(item, coupon) {
  if (coupon.applies_to === 'mystery' && !isMystery(item)) return false;
  if (coupon.applies_to === 'shirts' && isMystery(item)) return false;
  if (coupon.exclude_sale_items && item.onSale) return false;
  return true;
}

const shekels = (n) => `₪${Number(n)}`;

// Writes a discount into the order: each item's share, in whole shekels, comes
// off its price, with what rounding leaves over going to the last one, so the
// shares add up to the discount exactly. `describe(share)` is the line that
// tells the admin and the customer what took the money off. Shared by coupons
// and store credit, which are two ways of arriving at the same thing.
export function spreadDiscount(items, indexes, discount, subtotal, describe) {
  const shares = new Map();
  let given = 0;
  indexes.forEach((i, n) => {
    const share = n === indexes.length - 1
      ? discount - given
      : Math.floor(discount * cartItemTotal(items[i]) / subtotal);
    shares.set(i, share);
    given += share;
  });
  return items.map((item, i) => {
    const share = shares.get(i);
    if (!share) return item;
    return {
      ...item,
      unitPrice: cartItemTotal(item) - share,
      details: [...(item.details || []), describe(share)],
    };
  });
}

// What the coupon does to this cart:
// { discount, items, message } - `items` is the cart with the discount written
// into each item's price, `message` says why there is no discount when there
// is none.
export function applyCoupon(cart, coupon) {
  const items = cart || [];
  if (!coupon) return { discount: 0, items, message: '' };

  const indexes = items.map((item, i) => (eligible(item, coupon) ? i : -1)).filter(i => i >= 0);
  const subtotal = indexes.reduce((sum, i) => sum + cartItemTotal(items[i]), 0);
  const scope = coupon.applies_to === 'mystery'
    ? t('מיסטרי בוקסים', 'Mystery Boxes')
    : coupon.applies_to === 'shirts' ? t('חולצות', 'shirts') : t('פריטים', 'items');

  if (!indexes.length) {
    return { discount: 0, items, message: coupon.applies_to === 'mystery'
      ? t('הקוד תקף רק למיסטרי בוקס', 'This code is for Mystery Boxes only')
      : coupon.applies_to === 'shirts'
        ? t('הקוד תקף רק לחולצות מהקטלוג', 'This code is for catalog shirts only')
        : t('הקוד לא חל על פריטים שכבר במבצע', "This code doesn't apply to items already on sale") };
  }
  const minItems = Number(coupon.min_items) || 0;
  if (indexes.length < minItems) {
    const more = minItems - indexes.length;
    return { discount: 0, items, message: t(`הקוד פועל מ-${minItems} ${scope} ומעלה. הוסיפו עוד ${more}.`, `This code needs at least ${minItems} ${scope}. Add ${more} more.`) };
  }
  const minTotal = Number(coupon.min_total) || 0;
  if (subtotal < minTotal) {
    return { discount: 0, items, message: t(`הקוד פועל בהזמנה מעל ${shekels(minTotal)}. חסרים ${shekels(minTotal - subtotal)}.`, `This code needs an order over ${shekels(minTotal)}. ${shekels(minTotal - subtotal)} to go.`) };
  }

  const value = Number(coupon.discount_value) || 0;
  let discount = coupon.discount_type === 'fixed' ? value : Math.round(subtotal * value / 100);
  if (coupon.discount_type === 'percent' && coupon.max_discount) discount = Math.min(discount, Number(coupon.max_discount));
  discount = Math.max(0, Math.min(Math.round(discount), subtotal));
  if (!discount) return { discount: 0, items, message: '' };

  const priced = spreadDiscount(items, indexes, discount, subtotal,
    share => ({ label: 'קופון', labelEn: 'Coupon', value: `${coupon.code} (-₪${share})` }));
  return { discount, items: priced, message: '' };
}
