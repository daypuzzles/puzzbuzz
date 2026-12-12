// Server-side price calculation. The browser's prices are never trusted.
// Must match index.html: retail = round(cost * MARKUP) - 0.01 + PRICE_UP, coupon = pct of subtotal rounded to cents.
import PRINT from './print_map.json';

export const MARKUP = 3;
export const COUPONS = { CHRISTMAS20: { pct: 20, label: 'Christmas Sale', until: Date.parse('2026-12-26T00:00:00Z') } };
export const PRICE_UP = 10; // every puzzle +$10
export const TIN_ADD = { t30: 5, t110: 10, t252: 5, t500: 5 }; // metal tin add-on per size, in whole dollars (t110's tin costs $9.6 more than the plain puzzle)
export const retail = cost => Math.round((Math.round(cost * MARKUP) - 0.01 + PRICE_UP) * 100) / 100;
const TIN_BASE = { t30: 'k30', t110: 'p110', t252: 'p252', t500: 'c500' };
const cents = n => Math.round(n * 100);

export function priceCart(items, couponCode, now = Date.now()) {
  if (!Array.isArray(items) || !items.length || items.length > 8) return { error: 'Your cart is empty or too large.' };
  const lines = [];
  let sub = 0;
  for (const it of items) {
    const spec = PRINT[it && it.opt];
    if (!spec) return { error: 'Unknown puzzle option.' };
    const orient = spec.px[it.orient] ? it.orient : null;
    if (!orient) return { error: 'This puzzle is not made in that orientation.' };
    const qty = Number.isInteger(it.qty) && it.qty >= 1 && it.qty <= 10 ? it.qty : null;
    if (!qty) return { error: 'Invalid quantity.' };
    const unit = TIN_BASE[it.opt] ? Math.round((retail(PRINT[TIN_BASE[it.opt]].cost) + TIN_ADD[it.opt]) * 100) / 100 : retail(spec.cost);
    sub += cents(unit) * qty;
    lines.push({ opt: it.opt, orient, qty, unit });
  }
  const k = COUPONS[String(couponCode || '').toUpperCase()];
  const active = k && now < k.until ? k : null;
  const disc = active ? Math.round(sub * active.pct / 100) : 0; // sub is in cents
  return { lines, subtotal: sub / 100, discount: disc / 100, total: (sub - disc) / 100, coupon: active ? String(couponCode).toUpperCase() : '' };
}
