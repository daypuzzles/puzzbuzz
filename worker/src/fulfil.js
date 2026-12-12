// Order fulfilment as a Cloudflare Workflow: print artwork per item -> Printify order -> (optionally) send to production.
// Started by the verified Whop webhook, one instance per order (instance id = order id, so duplicate webhooks cannot create two).
import { WorkflowEntrypoint } from 'cloudflare:workers';
import { makePrintArtwork, DRAWING_STYLES } from './print.js';
import { bria, randomId, ID_RE } from './index.js';
import { notify } from './notify.js';

const PF = 'https://api.printify.com/v1';
async function pf(env, path, opts = {}) {
  const r = await fetch(PF + path, { ...opts, headers: { authorization: 'Bearer ' + env.PRINTIFY_TOKEN, 'user-agent': 'DreamyPuzzles-Worker/1.0', 'content-type': 'application/json' }, signal: AbortSignal.timeout(30000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`printify ${path} -> ${r.status} ${JSON.stringify(j).slice(0, 200)}`);
  return j;
}

export async function printifyHealth(env) {
  const shop = await pf(env, `/shops/${env.PRINTIFY_SHOP_ID}/orders.json?limit=1`);
  return { ok: true, total: shop.total };
}

export class Fulfil extends WorkflowEntrypoint {
  async run(event, step) {
    const tag = event.payload.whopEnv === 'production' ? '' : '[TEST] ';
    const short = String(event.payload.order || '').slice(0, 8);
    try {
      const out = await this.exec(event, step);
      await step.do('notify-done', { retries: { limit: 2, delay: '10 seconds' } }, async () => {
        await notify(this.env, `${tag}Order ${short} sent to Printify (${out.printify})${out.produced ? ' and to production' : ': ON HOLD, approve it in Printify'}.`);
        return true;
      });
      return out;
    } catch (e) {
      await step.do('notify-fail', { retries: { limit: 2, delay: '10 seconds' } }, async () => {
        await notify(this.env, `${tag}FULFILMENT FAILED for order ${event.payload.order}\n${String((e && e.message) || e).slice(0, 300)}\nRestart: POST /admin/order-restart?id=${event.payload.order}`);
        return true;
      });
      throw e;
    }
  }

  async exec(event, step) {
    const env = this.env;
    const { order, whopEnv, email, phone, address, items } = event.payload;
    const origin = (env.API_ORIGIN || 'https://api.dreamypuzzles.com').replace(/\/$/, '');
    const deps = {
      bria: (path, payload, o) => bria(env, path, payload, o),
      store: async (buf, kind) => { const id = randomId(); await env.IMAGES.put(id, buf, { httpMetadata: { contentType: 'image/jpeg' }, customMetadata: { kind, at: new Date().toISOString() } }); return id; },
      publicUrl: id => `${origin}/img/${id}`,
    };

    const lines = [];
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const art = await step.do(`artwork-${i}`, { retries: { limit: 2, delay: '15 seconds', backoff: 'exponential' }, timeout: '6 minutes' }, async () => {
        if (!ID_RE.test(it.src || '')) throw new Error('item has no source image');
        const obj = await env.IMAGES.get(it.src);
        if (!obj) throw new Error('source image expired or missing');
        const srcKind = obj.customMetadata && obj.customMetadata.kind;
        // Which upscaler: drawings and customer originals use Upscale Exact (faithful); photoreal AI results use Increase Resolution.
        const kind = DRAWING_STYLES.has(it.style) ? 'drawing' : (srcKind === 'original' ? 'upload' : 'photo');
        const r = await makePrintArtwork(env, deps, { bytes: await obj.arrayBuffer(), opt: it.opt, orient: it.orient === 'l' ? 'landscape' : 'portrait', kind, pos: it.pos });
        return { url: deps.publicUrl(r.id), vid: r.vid, bp: r.bp, prov: r.prov, model: r.model, factor: r.factor, interp: r.interp, W: r.W, H: r.H };
      });
      lines.push({ print_provider_id: art.prov, blueprint_id: art.bp, variant_id: art.vid, quantity: it.qty, print_areas: { front: art.url } });
    }

    const [first, ...rest] = String(address.name || 'Customer').trim().split(/\s+/);
    const body = {
      external_id: order,
      label: (whopEnv === 'production' ? 'DP-' : 'SANDBOX-') + order.slice(0, 8),
      line_items: lines,
      shipping_method: 1,
      send_shipping_notification: whopEnv === 'production',
      address_to: { first_name: first, last_name: rest.join(' ') || first, email: email || '', phone: phone || '0000000000', country: address.country, region: address.state || '', address1: address.line1, address2: address.line2 || '', city: address.city, zip: address.postal_code },
    };
    const pfOrder = await step.do('printify-order', { retries: { limit: 0, delay: '1 second' }, timeout: '2 minutes' }, async () => {
      const o = await pf(env, `/shops/${env.PRINTIFY_SHOP_ID}/orders.json`, { method: 'POST', body: JSON.stringify(body) });
      return { id: o.id };
    });

    const status = await step.do('printify-status', { retries: { limit: 3, delay: '20 seconds' }, timeout: '3 minutes' }, async () => {
      let d;
      for (let i = 0; i < 10; i++) { d = await pf(env, `/shops/${env.PRINTIFY_SHOP_ID}/orders/${pfOrder.id}.json`); if (d.status !== 'cost-calculation') break; await new Promise(r => setTimeout(r, 4000)); }
      return { status: d.status, items: d.total_price, shipping: d.total_shipping, tax: d.total_tax };
    });

    if (whopEnv !== 'production') {
      // Sandbox payments are fake: prove the whole chain worked, then cancel so nothing is ever produced or billed.
      await step.do('sandbox-cancel', { retries: { limit: 2, delay: '20 seconds' } }, async () => { await pf(env, `/shops/${env.PRINTIFY_SHOP_ID}/orders/${pfOrder.id}/cancel.json`, { method: 'POST' }); return true; });
      return { order, printify: pfOrder.id, status, sandbox: true };
    }
    if (env.PRINTIFY_AUTO_PRODUCE === '1') {
      await step.do('send-to-production', { retries: { limit: 0, delay: '1 second' }, timeout: '2 minutes' }, async () => { await pf(env, `/shops/${env.PRINTIFY_SHOP_ID}/orders/${pfOrder.id}/send_to_production.json`, { method: 'POST' }); return true; });
    }
    return { order, printify: pfOrder.id, status, produced: env.PRINTIFY_AUTO_PRODUCE === '1' };
  }
}
