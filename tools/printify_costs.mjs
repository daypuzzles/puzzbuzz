// Probes real Printify costs. For every (blueprint, provider, variant):
//   1) a draft order to a US address -> item cost + shipping + tax, then cancelled immediately (never submitted: manual approval)
//   2) the shipping calculator for several regions (no order created)
// Output: tools/out/costs.json
import { writeFileSync } from 'node:fs';
import { pf } from './printify.mjs';
const SHOP = 30055339, IMG = 'https://dreamypuzzles.com/assets/og-image.jpg';
const pairs = [[532,59],[532,99],[596,99],[596,80],[616,1],[616,99],[1149,28],[1149,99],[1155,28],[1155,99]];
const ADDR = {
  US_NY: { country:'US', region:'NY', address1:'1 Main St', city:'New York', zip:'10001' },
  US_CA: { country:'US', region:'CA', address1:'1 Market St', city:'San Francisco', zip:'94105' },
  US_TX: { country:'US', region:'TX', address1:'100 Congress Ave', city:'Austin', zip:'78701' },
  US_WA: { country:'US', region:'WA', address1:'400 Broad St', city:'Seattle', zip:'98109' },
  US_FL: { country:'US', region:'FL', address1:'1 Biscayne Blvd', city:'Miami', zip:'33132' },
  CA: { country:'CA', region:'ON', address1:'100 King St W', city:'Toronto', zip:'M5X 1A9' },
  GB: { country:'GB', region:'', address1:'10 Downing St', city:'London', zip:'SW1A 2AA' },
  DE: { country:'DE', region:'', address1:'Unter den Linden 1', city:'Berlin', zip:'10117' },
  AU: { country:'AU', region:'NSW', address1:'1 Martin Pl', city:'Sydney', zip:'2000' },
};
const person = { first_name:'Test', last_name:'Probe', email:'probe@example.com', phone:'0000000000' };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const item = (b, p, v) => ({ print_provider_id: p, blueprint_id: b, variant_id: v, quantity: 1, print_areas: { front: IMG } });
async function probeOrder(b, p, v, addrKey) {
  const o = await pf(`/shops/${SHOP}/orders.json`, { method: 'POST', body: JSON.stringify({ external_id: `probe-${b}-${p}-${v}-${addrKey}-${Date.now()}`, label: 'cost-probe', line_items: [item(b, p, v)], shipping_method: 1, send_shipping_notification: false, address_to: { ...person, ...ADDR[addrKey] } }) });
  let d; for (let i = 0; i < 12; i++) { await sleep(2500); d = await pf(`/shops/${SHOP}/orders/${o.id}.json`); if (d.status !== 'cost-calculation') break; }
  let cancelled = false;
  try { await pf(`/shops/${SHOP}/orders/${o.id}/cancel.json`, { method: 'POST' }); cancelled = true; } catch {}
  return { item: d.total_price / 100, shipping: d.total_shipping / 100, tax: d.total_tax / 100, status: d.status, cancelled };
}
const out = [];
for (const [b, p] of pairs) {
  const vs = (await pf(`/catalog/blueprints/${b}/print_providers/${p}/variants.json`)).variants;
  let first = true;
  for (const v of vs) {
    const row = { blueprint: b, provider: p, variant: v.id, title: v.title, regions: {} };
    try {
      Object.assign(row, await probeOrder(b, p, v.id, 'US_NY'));
      for (const k of ['CA','GB','DE','AU']) {
        try { const s = await pf(`/shops/${SHOP}/orders/shipping.json`, { method: 'POST', body: JSON.stringify({ line_items: [item(b, p, v.id)].map(({ print_areas, ...r }) => r), address_to: { ...person, ...ADDR[k] } }) }); row.regions[k] = (s.standard ?? null) == null ? null : s.standard / 100; } catch (e) { row.regions[k] = 'n/a'; }
        await sleep(300);
      }
      if (first) { row.tax = {}; for (const k of ['US_CA','US_TX','US_WA','US_FL']) { try { const r = await probeOrder(b, p, v.id, k); row.tax[k] = { tax: r.tax, shipping: r.shipping }; } catch (e) { row.tax[k] = 'ERR'; } } first = false; }
    } catch (e) { row.error = e.message.slice(0, 160); }
    out.push(row); console.log(JSON.stringify({ b, p, v: v.id, t: v.title, item: row.item, ship: row.shipping, tax: row.tax_ny ?? row.tax, st: row.status, c: row.cancelled, err: row.error }));
    writeFileSync(new URL('./out/costs.json', import.meta.url), JSON.stringify(out, null, 1));
  }
}
console.log('done', out.length);
