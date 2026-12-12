// Live Printify availability. A cron refreshes it every 5 minutes into R2; the storefront and checkout read that copy.
// Printify's catalog API is limited to 100 requests per window (x-ratelimit-limit: 100), so visitors never trigger Printify calls:
// one refresh = one request per (blueprint, provider) pair = 5 requests every 5 minutes.
// Out-of-stock variants are simply absent from variants.json (they only show with ?show-out-of-stock=1).
import PRINT from './print_map.json';

const PF = 'https://api.printify.com/v1';
const KEY = 'availability.json';
const MAX_AGE_MS = 12 * 60 * 1000;

export async function refreshAvailability(env) {
  const pairs = new Map();
  for (const [opt, s] of Object.entries(PRINT)) pairs.set(`${s.bp}:${s.prov}`, [...(pairs.get(`${s.bp}:${s.prov}`) || []), opt]);
  const off = {};
  let ok = 0;
  for (const [k, opts] of pairs) {
    const [bp, prov] = k.split(':');
    try {
      const r = await fetch(`${PF}/catalog/blueprints/${bp}/print_providers/${prov}/variants.json`, {
        headers: { authorization: 'Bearer ' + env.PRINTIFY_TOKEN, 'user-agent': 'DreamyPuzzles-Worker/1.0' },
        signal: AbortSignal.timeout(10000),
      });
      if (!r.ok) throw new Error('status ' + r.status);
      const inStock = new Set(((await r.json()).variants || []).map(v => v.id));
      ok++;
      for (const opt of opts) {
        const gone = Object.entries(PRINT[opt].vid).filter(([, vid]) => !inStock.has(vid)).map(([o]) => o);
        if (gone.length) off[opt] = gone;
      }
    } catch (e) {
      console.log(JSON.stringify({ evt: 'avail_fail', pair: k, msg: String(e && e.message).slice(0, 100) }));
    }
  }
  // If every pair failed keep the previous copy (do not mark everything available by accident).
  if (!ok) return null;
  const doc = { at: Date.now(), off };
  await env.IMAGES.put(KEY, JSON.stringify(doc), { httpMetadata: { contentType: 'application/json' } });
  return doc;
}

/** Returns { at, off } or null when unknown (callers must then treat everything as available). */
export async function getAvailability(env) {
  try {
    const o = await env.IMAGES.get(KEY);
    if (o) {
      const doc = JSON.parse(await o.text());
      if (Date.now() - doc.at < MAX_AGE_MS) return doc;
    }
    return await refreshAvailability(env);
  } catch { return null; }
}

export const isOut = (doc, opt, orient) => !!(doc && doc.off && doc.off[opt] && doc.off[opt].includes(orient));
