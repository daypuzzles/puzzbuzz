/**
 * Puzzbuzz API – Cloudflare Worker
 * Sits between the static site (GitHub Pages) and Bria. The Bria key never leaves here.
 *
 * Routes
 *   GET  /health
 *   GET  /img/:id            serve a stored result (id is a random 128-bit value)
 *   POST /api/generate       { prompt, aspect, turnstile }
 *   POST /api/edit           { image | imageId, template | instruction, turnstile }
 *   POST /api/upscale        { imageId, factor, turnstile }
 *
 * Request pipeline (cheapest checks first):
 *   origin allowlist -> body size -> burst rate limit -> validation
 *   -> Turnstile -> daily quota (per visitor + global) -> Bria -> R2
 */

const BRIA = 'https://engine.prod.bria-api.com';
export const ID_RE = /^[a-f0-9]{32}$/;
const ASPECTS = new Set(['1:1', '3:4', '4:3', '2:3', '3:2']);
import STYLE_RECIPES from './style_recipes.json';
import { makePrintArtwork } from './print.js';
import { priceCart } from './pricing.js';
import { getAvailability, refreshAvailability, isOut } from './avail.js';
import { createCheckout, verifyWebhook, whopPing, whopGet } from './whop.js';
import { printifyHealth } from './fulfil.js';
import { notify } from './notify.js';
export { Fulfil } from './fulfil.js';

const IMG_MAGIC = [
  { type: 'image/jpeg', ok: b => b[0] === 0xff && b[1] === 0xd8 },
  { type: 'image/png', ok: b => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 },
  { type: 'image/webp', ok: b => b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 },
];

/* Templates live on the server so visitors cannot smuggle arbitrary text through them. */
const KEEP = 'Keep the same subject, face, pose and identity unchanged. ';
const TEMPLATES = {
  dream: KEEP + 'Restyle with a hazy, dreamy photographic look: soft diffused light, a gentle glow and pastel haze.',
  studio: KEEP + 'Restyle as a professional studio portrait photograph: clean backdrop, soft key light, sharp natural detail.',
  heirloom: KEEP + 'Restyle as a classic oil-painting portrait with rich colors, painterly brushwork and warm gallery lighting.',
  watercolor: KEEP + 'Restyle as a delicate watercolor painting on textured paper with soft washes of color.',
  storybook: KEEP + 'Restyle as a warm children\'s storybook illustration with soft painterly colors.',
  cartoon3d: KEEP + 'Restyle as a charming 3D animated-style render with soft studio lighting and bright, friendly colors.',
  holiday: KEEP + 'Place the subject in a warm holiday scene with twinkling lights, a decorated tree and soft snow.',
};

/* Light first-line filter. Bria applies its own moderation too; this is a family/kids store. */
const BLOCKED = /\b(nude|naked|nsfw|porn|sex(y|ual)?|erotic|fetish|gore|bloody|decapitat\w*|suicide|kill(ing)?|terror\w*|swastika|hitler)\b/i;

const json = (obj, status = 200, extra = {}) =>
  new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra } });

class HttpError extends Error {
  constructor(status, code, message) { super(message); this.status = status; this.code = code; }
}

/* ------------------------------------------------------------------ */
/* Durable Object: exact, atomic daily counters                        */
/* ------------------------------------------------------------------ */
export class Quota {
  constructor(state) { this.s = state.storage; }
  async fetch(req) {
    const { day, limit, delta } = await req.json();
    const cur = (await this.s.get('c')) || { d: day, n: 0 };
    if (cur.d !== day) { cur.d = day; cur.n = 0; }
    if (delta > 0 && cur.n + delta > limit) return json({ ok: false, used: cur.n });
    cur.n = Math.max(0, cur.n + delta);
    await this.s.put('c', cur);
    return json({ ok: true, used: cur.n });
  }
}

/* ------------------------------------------------------------------ */
/* Helpers                                                              */
/* ------------------------------------------------------------------ */
async function sha256Hex(text) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('');
}
export const randomId = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
const today = () => new Date().toISOString().slice(0, 10);

async function charge(env, name, limit, delta, day = today()) {
  const stub = env.QUOTA.get(env.QUOTA.idFromName(name));
  const r = await stub.fetch('https://q/', { method: 'POST', body: JSON.stringify({ day, limit, delta }) });
  return r.json();
}


/* ------------------------------------------------------------------ */
/* Single-use special codes: the cart total drops to MIN_TOTAL (the smallest amount Whop will charge). */
/* Code = <6 chars id>-<8 chars signature>; the signature is an HMAC of the id under the CODE_SECRET Worker secret, */
/* so codes are minted offline (tools/mint-code.mjs) and cannot be guessed. Each id can be claimed once, ever. */
/* ------------------------------------------------------------------ */
export const MIN_TOTAL = 1.0;
const CODE_ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CODE_RE = /^[A-HJKMNP-Z2-9]{6}-[A-HJKMNP-Z2-9]{8}$/;
export const looksLikeCode = c => CODE_RE.test(String(c || '').trim().toUpperCase());
export async function codeSig(secret, id) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode('code:' + id)));
  return [...mac.slice(0, 8)].map(b => CODE_ALPHA[b % CODE_ALPHA.length]).join('');
}
// Returns the code id when the signature is valid, else null. If CODE_SECRET is not set the feature is off.
async function verifyCode(env, raw) {
  const code = String(raw || '').trim().toUpperCase();
  if (!env.CODE_SECRET || !CODE_RE.test(code)) return null;
  const [id, sig] = code.split('-');
  const want = await codeSig(env.CODE_SECRET, id);
  let d = 0; for (let i = 0; i < want.length; i++) d |= want.charCodeAt(i) ^ sig.charCodeAt(i);
  return d === 0 ? id : null;
}
const codeUsed = async (env, id) => (await charge(env, 'code:' + id, 1, 0, 'once')).used >= 1;

// Daily cap per visitor and for the whole site on a route, so one abuser cannot run up storage or API calls.
async function capDaily(env, ip, name, perIp, global) {
  const ipKey = name + ':' + (await sha256Hex((env.IP_SALT || '') + ip)).slice(0, 32);
  const a = await charge(env, ipKey, perIp, 1);
  if (!a.ok) throw new HttpError(429, 'daily_limit', 'Daily limit reached. Please try again tomorrow.');
  const g = await charge(env, name + '-global', global, 1);
  if (!g.ok) {
    await charge(env, ipKey, perIp, -1);
    await notify(env, `Daily site-wide limit reached for ${name} (${global}). Check for abuse.`);
    throw new HttpError(503, 'site_busy', 'We are very busy right now. Please try again later.');
  }
}

function allowedOrigins(env) {
  return (env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
}

function corsHeaders(origin) {
  return {
    'access-control-allow-origin': origin,
    'access-control-allow-methods': 'GET,POST,OPTIONS',
    'access-control-allow-headers': 'content-type',
    'access-control-max-age': '86400',
    vary: 'Origin',
  };
}

/* Fallback human check for networks that block challenges.cloudflare.com (offices, schools, some VPNs): a small proof-of-work
   served from our own API. Weaker than Turnstile, so it has its own much smaller daily budgets. Stateless: HMAC-signed, IP-bound,
   expires, one use. */
const POW_BITS = 18, POW_TTL_MS = 5 * 60 * 1000;
async function hmacHex(env, msg) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.TURNSTILE_SECRET || env.IP_SALT || 'dev'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return [...new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(msg)))].map(b => b.toString(16).padStart(2, '0')).join('');
}
async function ipTag(env, ip) { return (await sha256Hex((env.IP_SALT || '') + 'pow' + ip)).slice(0, 12); }
async function powChallenge(env, ip) {
  const body = `${Date.now() + POW_TTL_MS}.${randomId().slice(0, 16)}.${await ipTag(env, ip)}`;
  return { c: `${body}.${(await hmacHex(env, body)).slice(0, 32)}`, bits: POW_BITS };
}
const zeroBits = hex => { let n = 0; for (const ch of hex) { const v = parseInt(ch, 16); if (v === 0) { n += 4; continue; } n += Math.clz32(v) - 28; break; } return n; };
async function verifyPow(env, pow, ip) {
  const bad = () => new HttpError(403, 'captcha', 'Human check failed. Please try again.');
  if (!pow || typeof pow.c !== 'string' || pow.c.length > 200 || !Number.isInteger(pow.n) || pow.n < 0) throw bad();
  const parts = pow.c.split('.');
  if (parts.length !== 4) throw bad();
  const [exp, rid, tag, sig] = parts, body = `${exp}.${rid}.${tag}`;
  if (sig !== (await hmacHex(env, body)).slice(0, 32) || Number(exp) < Date.now() || tag !== await ipTag(env, ip)) throw bad();
  if (zeroBits(await sha256Hex(`${pow.c}:${pow.n}`)) < POW_BITS) throw bad();
  if (!(await charge(env, 'pow:' + rid, 1, 1)).ok) throw bad(); // one use only
  const perIp = Number(env.DAILY_POW_PER_IP || 3), glob = Number(env.DAILY_POW_GLOBAL || 40);
  if (!(await charge(env, 'powip:' + tag, perIp, 1)).ok) throw new HttpError(429, 'daily_limit', `Daily limit reached for this network (${perIp} per day). Try again tomorrow, or switch to mobile data.`);
  if (!(await charge(env, 'powglobal', glob, 1)).ok) { await charge(env, 'powip:' + tag, perIp, -1); throw new HttpError(503, 'site_busy', 'Our AI studio is at capacity for this network type today. Please try again tomorrow or use mobile data.'); }
}

async function verifyTurnstile(env, token, ip, origin, pow) {
  if (pow) return verifyPow(env, pow, ip);
  if (env.DEV === '1' && !env.TURNSTILE_SECRET) return;
  if (!env.TURNSTILE_SECRET) throw new HttpError(500, 'server_config', 'Server is not configured.');
  if (typeof token !== 'string' || token.length < 10 || token.length > 2048) throw new HttpError(403, 'captcha', 'Please complete the human check.');
  const form = new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: token });
  if (ip) form.set('remoteip', ip);
  const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: form });
  const out = await r.json().catch(() => ({}));
  if (!out.success) throw new HttpError(403, 'captcha', 'Human check failed. Please try again.');
  // Token must have been issued for one of our own sites (skip for Cloudflare's dummy test keys).
  if (env.DEV !== '1' && out.hostname) {
    const hosts = allowedOrigins(env).map(o => { try { return new URL(o).hostname; } catch { return ''; } });
    if (!hosts.includes(out.hostname)) throw new HttpError(403, 'captcha', 'Human check failed.');
  }
}

function cleanPrompt(env, text, label = 'prompt') {
  const max = Number(env.MAX_PROMPT_CHARS || 5000);
  if (typeof text !== 'string') throw new HttpError(400, 'bad_input', `Missing ${label}.`);
  const t = text.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  if (t.length < 3) throw new HttpError(400, 'bad_input', `Please describe what you want (${label} too short).`);
  if (t.length > max) throw new HttpError(400, 'bad_input', `Keep it under ${max} characters.`);
  if (BLOCKED.test(t)) throw new HttpError(422, 'rejected', 'That request is not allowed on this site.');
  return t;
}

/** Validate a base64 data-URL upload without decoding it all (keeps CPU low). Returns raw base64. */
function checkUpload(env, dataUrl) {
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(typeof dataUrl === 'string' ? dataUrl : '');
  if (!m) throw new HttpError(400, 'bad_image', 'Upload a JPG, PNG or WEBP photo.');
  const b64 = m[2];
  const bytes = Math.floor(b64.length * 3 / 4);
  const maxBytes = Number(env.MAX_UPLOAD_MB || 5) * 1024 * 1024;
  if (bytes > maxBytes) throw new HttpError(413, 'too_large', `Photo is too large (max ${env.MAX_UPLOAD_MB || 5} MB).`);
  const head = Uint8Array.from(atob(b64.slice(0, 16)), c => c.charCodeAt(0));
  if (!IMG_MAGIC.some(x => x.type === m[1] && x.ok(head))) throw new HttpError(400, 'bad_image', 'That file is not a valid image.');
  return b64;
}

/* ------------------------------------------------------------------ */
/* Bria                                                                 */
/* ------------------------------------------------------------------ */
export async function bria(env, path, payload, { sync = true, timeoutMs = 100000 } = {}) {
  if (!env.BRIA_API_TOKEN) throw new HttpError(500, 'server_config', 'Server is not configured.');
  const headers = { 'content-type': 'application/json', api_token: env.BRIA_API_TOKEN, 'User-Agent': 'DreamyPuzzles-Worker/1.0' };
  const deadline = Date.now() + timeoutMs;
  const call = async (url, init) => {
    const r = await fetch(url, { ...init, headers, signal: AbortSignal.timeout(Math.max(1000, deadline - Date.now())) });
    if (r.status === 429) throw new HttpError(503, 'busy', 'We are busy right now. Please try again in a minute.');
    if (r.status >= 500) throw new HttpError(502, 'upstream', 'The image service had a problem. Please try again.');
    const body = await r.json().catch(() => ({}));
    if (r.status >= 400) throw new HttpError(422, 'rejected', 'We could not process that. Try a different photo or wording.');
    return body;
  };
  try {
    let body = await call(BRIA + path, { method: 'POST', body: JSON.stringify(sync ? { ...payload, sync: true } : payload) });
    let statusUrl = body.status_url;
    for (let i = 0; i < 60; i++) {
      const url = body.result?.image_url;
      if (url) return url;
      const st = String(body.status || '').toUpperCase();
      if (['ERROR', 'FAILED', 'UNKNOWN'].includes(st)) throw new HttpError(422, 'rejected', 'We could not process that. Try a different photo or wording.');
      if (!statusUrl && body.request_id) statusUrl = `${BRIA}/v2/status/${body.request_id}`;
      if (!statusUrl) break;
      if (Date.now() > deadline) throw new HttpError(504, 'timeout', 'That took too long. Please try again.');
      await new Promise(r => setTimeout(r, 2500));
      body = await call(statusUrl, { method: 'GET' });
    }
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw new HttpError(504, 'timeout', 'That took too long. Please try again.');
  }
  throw new HttpError(502, 'upstream', 'The image service returned no image.');
}

/* ------------------------------------------------------------------ */
/* FLUX 3.1 Image (Black Forest Labs). Returns a signed https result URL, like bria(). */
/* ------------------------------------------------------------------ */
export async function flux(env, payload, { timeoutMs = 100000 } = {}) {
  if (!env.BFL_API_KEY) throw new HttpError(500, 'server_config', 'Server is not configured.');
  const headers = { 'content-type': 'application/json', 'x-key': env.BFL_API_KEY };
  const deadline = Date.now() + timeoutMs;
  const call = (url, init) => fetch(url, { ...init, headers, signal: AbortSignal.timeout(Math.max(1000, deadline - Date.now())) });
  try {
    const sub = await call('https://api.bfl.ai/v1/flux-3.1-image', { method: 'POST', body: JSON.stringify({ output_format: 'jpeg', safety_tolerance: 2, ...payload }) });
    if (sub.status === 429) throw new HttpError(503, 'busy', 'We are busy right now. Please try again in a minute.');
    if (sub.status >= 500) throw new HttpError(502, 'upstream', 'The image service had a problem. Please try again.');
    const sj = await sub.json().catch(() => ({}));
    // Any submit-time error (bad key, no credit, invalid input) is ours to absorb: 'upstream' lets generateImage fall back to Bria. Only a moderation verdict while polling is final.
    if (sub.status >= 400 || !sj.polling_url) throw new HttpError(502, 'upstream', 'The image service had a problem. Please try again.');
    const pu = new URL(sj.polling_url);
    if (pu.protocol !== 'https:' || !/(^|\.)bfl\.(ai|ml)$/.test(pu.hostname)) throw new HttpError(502, 'upstream', 'The image service returned a bad reply.');
    for (let i = 0; i < 120; i++) {
      await new Promise(r => setTimeout(r, i < 4 ? 1000 : 2000));
      const r = await call(pu, { method: 'GET' });
      if (r.status >= 500) continue;
      const j = await r.json().catch(() => ({}));
      const st = String(j.status || '');
      if (st === 'Ready' && j.result && j.result.sample) return j.result.sample;
      if (['Request Moderated', 'Content Moderated'].includes(st)) throw new HttpError(422, 'rejected', 'We could not process that. Try a different photo or wording.');
      if (['Error', 'Failed', 'Task not found'].includes(st)) throw new HttpError(502, 'upstream', 'The image service had a problem. Please try again.');
      if (Date.now() > deadline) throw new HttpError(504, 'timeout', 'That took too long. Please try again.');
    }
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw new HttpError(504, 'timeout', 'That took too long. Please try again.');
  }
  throw new HttpError(502, 'upstream', 'The image service returned no image.');
}

// Text-to-image. GEN_PROVIDER=flux uses FLUX (needs the BFL_API_KEY secret) and falls back to Bria if FLUX is unavailable or errors;
// a moderation rejection from FLUX is final. Anything else (or no key) uses Bria.
async function generateImage(env, prompt, aspect) {
  if (String(env.GEN_PROVIDER || '').toLowerCase() === 'flux' && env.BFL_API_KEY) {
    try {
      return await flux(env, { prompt, mode: env.GEN_FLUX_MODE === 'fast' ? 'fast' : 'quality', resolution: ['1k', '2k'].includes(env.GEN_FLUX_RES) ? env.GEN_FLUX_RES : '2k', aspect_ratio: aspect });
    } catch (e) {
      if (e instanceof HttpError && e.code === 'rejected') throw e;
      console.log(JSON.stringify({ evt: 'flux_fallback', code: e && e.code, status: e && e.status, msg: String(e && e.message).slice(0, 100) }));
    }
  }
  return bria(env, '/v2/image/generate', { prompt, aspect_ratio: aspect });
}

async function storeResult(env, resultUrl, kind) {
  const u = new URL(resultUrl);
  if (u.protocol !== 'https:') throw new HttpError(502, 'upstream', 'Bad result.');
  const r = await fetch(u, { signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new HttpError(502, 'upstream', 'Could not fetch the result.');
  const len = Number(r.headers.get('content-length') || 0);
  if (len > 40 * 1024 * 1024) throw new HttpError(502, 'upstream', 'Result too large.');
  const ct = (r.headers.get('content-type') || '').split(';')[0].trim();
  const type = ['image/jpeg', 'image/png', 'image/webp'].includes(ct) ? ct : 'image/png';
  const id = randomId();
  await env.IMAGES.put(id, await r.arrayBuffer(), { httpMetadata: { contentType: type }, customMetadata: { kind, at: new Date().toISOString() } });
  return id;
}

/* ------------------------------------------------------------------ */
/* Handlers                                                             */
/* ------------------------------------------------------------------ */
async function handleApi(req, env, url, ip) {
  const path = url.pathname;
  const T = { t0: Date.now() };
  const body = await req.json().catch(() => { throw new HttpError(400, 'bad_input', 'Invalid request.'); });

  if (path === '/api/coupon-check') {
    await capDaily(env, ip, 'couponchk', 30, 1000); // blocks guessing
    const id = await verifyCode(env, body.code);
    if (!id) return json({ ok: false, message: 'That code is not valid.' });
    if (await codeUsed(env, id)) return json({ ok: false, message: 'That code has already been used.' });
    return json({ ok: true, label: 'Special price', total: MIN_TOTAL });
  }

  if (path === '/api/checkout') {
    await capDaily(env, ip, 'checkout', Number(env.DAILY_CHECKOUT_PER_IP || 30), Number(env.DAILY_CHECKOUT_GLOBAL || 300));
    return await handleCheckout(env, url, body);
  }

  // Validate first (cheap, no cost to anyone).
  let plan;
  if (path === '/api/generate') {
    const prompt = cleanPrompt(env, body.prompt);
    const aspect = ASPECTS.has(body.aspect) ? body.aspect : '3:4';
    plan = { kind: 'generate', run: () => generateImage(env, prompt, aspect) };
  } else if (path === '/api/edit') {
    let instruction, seed;
    if (body.template != null) {
      const recipe = Object.hasOwn(STYLE_RECIPES, body.template) ? STYLE_RECIPES[body.template] : null;
      instruction = Object.hasOwn(TEMPLATES, body.template) ? TEMPLATES[body.template] : recipe?.instruction;
      seed = recipe?.seed;
      if (!instruction) throw new HttpError(400, 'bad_input', 'Unknown template.');
      if (body.instruction) instruction += ' ' + cleanPrompt(env, body.instruction, 'extra details');
    } else {
      instruction = cleanPrompt(env, body.instruction, 'instruction');
    }
    let image;
    if (body.imageId != null) {
      if (!ID_RE.test(body.imageId)) throw new HttpError(400, 'bad_input', 'Unknown image.');
      image = `${url.origin}/img/${body.imageId}`;
    } else {
      image = checkUpload(env, body.image);
    }
    plan = { kind: 'edit', run: () => bria(env, '/v2/image/edit', seed != null ? { images: [image], instruction, seed } : { images: [image], instruction }) };
  } else if (path === '/api/upscale') {
    if (!ID_RE.test(body.imageId || '')) throw new HttpError(400, 'bad_input', 'Unknown image.');
    const factor = [2, 3, 4].includes(Number(body.factor)) ? Number(body.factor) : 2;
    const image = `${url.origin}/img/${body.imageId}`;
    plan = { kind: 'upscale', run: () => bria(env, '/v2/image/upscale/exact', { image, upscale_factor: factor, output_type: 'jpeg' }, { sync: false, timeoutMs: 110000 }) };
  } else {
    throw new HttpError(404, 'not_found', 'Not found.');
  }

  T.parsed = Date.now() - T.t0;
  await verifyTurnstile(env, body.turnstile, ip, req.headers.get('Origin'), body.pow);
  T.turnstile = Date.now() - T.t0;

  // Charge the budgets, refund on any failure so visitors never pay for our errors.
  const ipKey = 'ip:' + (await sha256Hex((env.IP_SALT || '') + ip)).slice(0, 32);
  const perIp = Number(env.DAILY_PER_IP || 5), global = Number(env.DAILY_GLOBAL || 200);
  const a = await charge(env, ipKey, perIp, 1);
  if (!a.ok) throw new HttpError(429, 'daily_limit', `Daily limit reached (${perIp} per day). Come back tomorrow!`);
  const g = await charge(env, 'global', global, 1);
  if (!g.ok) { await charge(env, ipKey, perIp, -1); throw new HttpError(503, 'site_busy', 'Our AI studio is at capacity today. Please try again tomorrow.'); }

  try {
    T.charged = Date.now() - T.t0;
    const resultUrl = await plan.run();
    T.bria = Date.now() - T.t0;
    const id = await storeResult(env, resultUrl, plan.kind);
    T.stored = Date.now() - T.t0;
    console.log(JSON.stringify({ evt: 'api_ok', kind: plan.kind, template: body.template || null, ms: T }));
    return json({ id, url: `${url.origin}/img/${id}`, kind: plan.kind, remaining: Math.max(0, perIp - a.used) });
  } catch (e) {
    console.log(JSON.stringify({ evt: 'api_fail', kind: plan.kind, template: body.template || null, code: e && e.code, status: e && e.status, msg: e && e.message, ms: T, total: Date.now() - T.t0 }));
    await Promise.allSettled([charge(env, ipKey, perIp, -1), charge(env, 'global', global, -1)]);
    throw e;
  }
}

async function serveImage(env, id) {
  if (!ID_RE.test(id)) return new Response('Not found', { status: 404 });
  const obj = await env.IMAGES.get(id);
  if (!obj) return new Response('Not found', { status: 404 });
  return new Response(obj.body, {
    headers: {
      'content-type': obj.httpMetadata?.contentType || 'image/png',
      'cache-control': 'public, max-age=86400, immutable',
      'x-content-type-options': 'nosniff',
      'cross-origin-resource-policy': 'cross-origin',
      'content-security-policy': "default-src 'none'; sandbox",
    },
  });
}

// Admin-only dry run of the print pipeline (needs the ADMIN_TOKEN secret). Not used by the public site.
async function adminPrint(req, env, url) {
  const tok = env.ADMIN_TOKEN || '';
  const got = (req.headers.get('Authorization') || '').replace(/^Bearer /, '');
  if (!tok || got.length !== tok.length || got !== tok) throw new HttpError(404, 'not_found', 'Not found.');
  const b = await req.json().catch(() => ({}));
  if (!ID_RE.test(b.image_id || '')) throw new HttpError(400, 'bad_input', 'image_id required.');
  const obj = await env.IMAGES.get(b.image_id);
  if (!obj) throw new HttpError(404, 'not_found', 'Source not found.');
  const bytes = await obj.arrayBuffer();
  const deps = {
    bria: (path, payload, o) => bria(env, path, payload, o),
    store: async (buf, kind) => { const id = randomId(); await env.IMAGES.put(id, buf, { httpMetadata: { contentType: 'image/jpeg' }, customMetadata: { kind, at: new Date().toISOString() } }); return id; },
    publicUrl: id => `${url.origin}/img/${id}`,
  };
  const r = await makePrintArtwork(env, deps, { bytes, opt: String(b.opt || ''), orient: b.orient === 'landscape' ? 'landscape' : 'portrait', kind: ['photo', 'drawing', 'upload'].includes(b.kind) ? b.kind : 'upload' });
  return json({ ...r, url: deps.publicUrl(r.id) });
}

/* ------------------------------------------------------------------ */
/* Checkout (Whop). Prices are recomputed here; the browser's are ignored. */
/* ------------------------------------------------------------------ */
async function handleCheckout(env, url, body) {
  const isCode = looksLikeCode(body.coupon);
  const priced = priceCart(body.items, isCode ? '' : body.coupon);
  if (priced.error) throw new HttpError(400, 'bad_cart', priced.error);
  const av = await getAvailability(env); // null = unknown -> never block a sale because of our own lookup failing
  for (const l of priced.lines) if (isOut(av, l.opt, l.orient)) throw new HttpError(409, 'out_of_stock', 'Sorry, that size is temporarily out of stock. Please go back and choose another size.');
  let codeId = null;
  if (isCode) {
    codeId = await verifyCode(env, body.coupon);
    if (!codeId) throw new HttpError(400, 'bad_coupon', 'That code is not valid.');
    if (!(await charge(env, 'code:' + codeId, 1, 1, 'once')).ok) throw new HttpError(400, 'coupon_used', 'That code has already been used.');
    const total = Math.min(priced.subtotal, MIN_TOTAL);
    priced.total = total; priced.discount = Math.round((priced.subtotal - total) * 100) / 100; priced.coupon = 'SPECIAL';
  }
  const orderId = randomId();
  const styles = (Array.isArray(body.items) ? body.items : []).map(i => (/^[a-z0-9-]{1,20}$/.test(String(i && i.style)) ? i.style : 'x'));
  // Photo position chosen in the editor: fx/fy 0-100 (%), z 100-200 (%). Out-of-range or missing = centred, no zoom.
  const rawItems = Array.isArray(body.items) ? body.items : [];
  const pct = (v, lo, hi, d) => { const n = Math.round(Number(v) * 100); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
  const items = priced.lines.map((l, k) => `${l.opt}:${l.orient[0]}:${l.qty}:${styles[k]}:${pct(rawItems[k] && rawItems[k].fx, 0, 100, 50)}:${pct(rawItems[k] && rawItems[k].fy, 0, 100, 50)}:${pct(rawItems[k] && rawItems[k].z, 100, 200, 100)}`).join('|');
  const srcs = (Array.isArray(body.items) ? body.items : []).map(i => (ID_RE.test(i && i.src) ? i.src : '-')).join('|');
  const site = (env.SITE_URL || 'https://dreamypuzzles.com').replace(/\/$/, '');
  const r = await createCheckout(env, {
    orderId,
    title: `DreamyPuzzles order ${orderId.slice(0, 8)}`,
    amount: priced.total,
    metadata: { order_id: orderId, items, srcs, coupon: priced.coupon, subtotal: String(priced.subtotal), discount: String(priced.discount), ...(codeId ? { code_id: codeId } : {}) },
    redirectUrl: `${site}/order-complete?order=${orderId}`,
  });
  if (!r.ok || !r.body.purchase_url) {
    console.error('whop checkout failed', r.status, JSON.stringify(r.body).slice(0, 300));
    if (codeId) await charge(env, 'code:' + codeId, 1, -1, 'once'); // give the code back: no checkout was created
    throw new HttpError(502, 'upstream', 'Checkout is not available right now. Please try again in a minute.');
  }
  return json({ order: orderId, total: priced.total, subtotal: priced.subtotal, discount: priced.discount, url: r.body.purchase_url });
}

async function recordAlert(env, key, info) {
  console.error('ORDER_ALERT', JSON.stringify({ key, ...info }));
  await notify(env, `ORDER ALERT: ${info.reason}\norder/key: ${key}\npayment: ${info.pay || '-'}${info.action ? '\nAction: ' + info.action : ''}`);
  try { await env.IMAGES.put('alerts/' + key, JSON.stringify({ at: new Date().toISOString(), ...info }), { httpMetadata: { contentType: 'application/json' } }); } catch (e) { /* logged above */ }
}

// Events that only need a Telegram heads-up (no fulfilment). Whop delivers at-least-once, so each webhook-id alerts once.
const WATCHED_EVENTS = {
  'payment.failed': 'Payment failed',
  'refund.created': 'Refund created',
  'dispute.created': 'Dispute (chargeback) opened',
  'dispute_alert.created': 'Dispute alert received',
  'resolution_center_case.created': 'Whop resolution-center case opened',
};
async function watchEvent(env, ev, whid) {
  try {
    const mark = 'seen/' + String(whid || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 80);
    if (whid && await env.IMAGES.head(mark)) return;
    const d = ev.data || {}, md = d.metadata || {};
    const amt = v => (v && typeof v === 'object' ? v.amount : v);
    const lines = [`WHOP: ${WATCHED_EVENTS[ev.type]}`, `event: ${ev.type}`];
    const ord = String(md.order_id || '').slice(0, 8); if (ord) lines.push('order: ' + ord);
    const pay = d.payment_id || (String(d.id || '').startsWith('pay_') ? d.id : ''); if (pay) lines.push('payment: ' + pay);
    const total = amt(d.total) ?? amt(d.amount) ?? amt(d.subtotal); if (total !== undefined && total !== null) lines.push('amount: ' + total + (d.currency ? ' ' + String(d.currency).toUpperCase() : ''));
    if (d.decline_code) lines.push('decline: ' + String(d.decline_code).slice(0, 60));
    if (d.failure_message) lines.push('reason: ' + String(d.failure_message).slice(0, 160));
    if (ev.type !== 'payment.failed') lines.push('Action: review it in the Whop dashboard.');
    console.log('WHOP_WATCH', ev.type, ord || '-', pay || '-');
    await notify(env, lines.join('\n'));
    if (whid) await env.IMAGES.put(mark, '1', { httpMetadata: { contentType: 'text/plain' } });
  } catch (e) { console.error('watchEvent failed', e && e.message); }
}

async function handleWhopWebhook(req, env) {
  const raw = await req.text();
  const signedBy = await verifyWebhook(env, req.headers, raw);
  if (!signedBy) return new Response('bad signature', { status: 401 });
  let ev; try { ev = JSON.parse(raw); } catch (e) { return new Response('bad json', { status: 400 }); }
  const active = env.WHOP_ENV === 'production' ? 'production' : 'sandbox';
  if (ev.type !== 'payment.succeeded') {
    if (signedBy === active && WATCHED_EVENTS[ev.type]) await watchEvent(env, ev, req.headers.get('webhook-id'));
    return new Response('ok');
  }
  if (signedBy !== active) { console.log('ignored payment event from', signedBy, '(active:', active + ')'); return new Response('ok'); }

  const d = ev.data || {}, md = d.metadata || {};
  const pay = d.id || 'unknown';
  const order = String(md.order_id || '');
  const money = m => Number(m && m.amount);
  if (!ID_RE.test(order)) { await recordAlert(env, 'pay-' + pay, { reason: 'no_order_id', pay }); return new Response('ok'); }

  const items = String(md.items || '').split('|').map(x => { const [opt, o, qty, style, fx, fy, z] = x.split(':'); const pos = fx === undefined ? null : { fx: Number(fx) / 100, fy: Number(fy) / 100, z: Number(z) / 100 }; return { opt, orient: o === 'l' ? 'landscape' : 'portrait', qty: Number(qty), style, pos }; });
  const srcs = String(md.srcs || '').split('|');
  const priced = priceCart(items.map(({ opt, orient, qty }) => ({ opt, orient, qty })), md.coupon, Date.now());
  if (priced.error) { await recordAlert(env, order, { reason: 'bad_items', detail: priced.error, pay }); return new Response('ok'); }

  // Amount check: what Whop charged (before tax) must equal what we asked for (server-computed at checkout time).
  const asked = Math.round((Number(md.subtotal) - Number(md.discount)) * 100);
  const charged = Math.round(money(d.subtotal) * 100);
  if (!(asked > 0) || charged !== asked) { await recordAlert(env, order, { reason: 'amount_mismatch', asked, charged, pay }); return new Response('ok'); }

  const a = d.shipping_address || {};
  if (a.country !== 'US') { await recordAlert(env, order, { reason: 'non_us_address', country: a.country || null, pay, action: 'refund the customer; we ship to the US only' }); return new Response('ok'); }
  if (!a.line1 || !a.city || !a.state || !a.postal_code) { await recordAlert(env, order, { reason: 'incomplete_address', pay }); return new Response('ok'); }

  try {
    await env.FULFIL.create({ id: order, params: {
      order, whopEnv: signedBy, pay, email: d.customer_email || '', phone: d.customer_phone || '',
      address: { name: a.name, line1: a.line1, line2: a.line2 || '', city: a.city, state: a.state, postal_code: a.postal_code, country: 'US' },
      items: items.map((it, i) => ({ ...it, orient: it.orient === 'landscape' ? 'l' : 'p', src: srcs[i] || '' })),
    } });
    console.log('fulfilment started', JSON.stringify({ env: signedBy, order, pay, lines: items.length }));
    await notify(env, `${signedBy === 'production' ? 'NEW ORDER' : '[TEST] new order'}${md.coupon === 'SPECIAL' ? ' (special code)' : ''}: $${(charged / 100).toFixed(2)}, ${items.reduce((n, x) => n + x.qty, 0)} puzzle(s)\norder ${order.slice(0, 8)} / payment ${pay}`);
  } catch (e) {
    if (/already|exists|duplicate/i.test(String(e && e.message))) { console.log('duplicate webhook for order', order); return new Response('ok'); }
    console.error('workflow create failed', e && e.message);
    return new Response('retry', { status: 500 }); // Whop retries
  }
  return new Response('ok');
}

function adminAuth(req, env) {
  const tok = env.ADMIN_TOKEN || '';
  const got = (req.headers.get('Authorization') || '').replace(/^Bearer /, '');
  if (!tok || got.length !== tok.length || got !== tok) throw new HttpError(404, 'not_found', 'Not found.');
}

export default {
  async scheduled(_event, env, ctx) { ctx.waitUntil(refreshAvailability(env)); },
  async fetch(req, env) {
    const url = new URL(req.url);
    const origin = req.headers.get('Origin') || '';
    const okOrigin = allowedOrigins(env).includes(origin);
    const cors = okOrigin ? corsHeaders(origin) : {};
    const withCors = r => { for (const [k, v] of Object.entries(cors)) r.headers.set(k, v); return r; };
    try {
      if (req.method === 'OPTIONS') return okOrigin ? new Response(null, { status: 204, headers: cors }) : new Response(null, { status: 403 });
      if (url.pathname === '/health') return json({ ok: true });
      if (req.method === 'GET' && url.pathname.startsWith('/img/')) return withCors(await serveImage(env, url.pathname.slice(5)));

      if (req.method === 'GET' && url.pathname === '/api/availability') {
        const doc = await getAvailability(env);
        const res = json({ ok: !!doc, off: doc ? doc.off : {}, at: doc ? doc.at : 0 });
        res.headers.set('cache-control', 'public, max-age=60');
        return withCors(res);
      }
      if (req.method === 'GET' && url.pathname === '/api/pow') {
        if (!okOrigin) throw new HttpError(403, 'forbidden', 'Not allowed.');
        const ip0 = req.headers.get('CF-Connecting-IP') || '0.0.0.0';
        if (!(await env.RL.limit({ key: ip0 })).success) throw new HttpError(429, 'slow_down', 'Too many requests. Please wait a minute.');
        const res = json(await powChallenge(env, ip0));
        res.headers.set('cache-control', 'no-store');
        return withCors(res);
      }
      if (req.method === 'POST' && url.pathname === '/admin/print') return await adminPrint(req, env, url);
      if (req.method === 'POST' && url.pathname === '/webhook/whop') return await handleWhopWebhook(req, env);
      if (req.method === 'GET' && url.pathname === '/admin/whop-payment') {
        adminAuth(req, env);
        const e2 = url.searchParams.get('env') === 'production' ? { ...env, WHOP_ENV: 'production' } : env;
        const id = String(url.searchParams.get('id') || '');
        if (!/^pay_[A-Za-z0-9]+$/.test(id)) throw new HttpError(400, 'bad_input', 'id');
        const r = await whopGet(e2, '/payments/' + id);
        const d = r.body || {}; const m = x => x && { amount: x.amount, currency: x.currency };
        return json({ status: r.status, subtotal: m(d.subtotal), total: m(d.total), tax_amount: m(d.tax_amount), amount_charged: m(d.amount_charged), amount_after_fees: m(d.amount_after_fees), metadata: d.metadata, has_email: !!d.customer_email, ship_country: d.shipping_address && d.shipping_address.country, ship_keys: d.shipping_address && Object.keys(d.shipping_address), paid_at: d.paid_at, line_items: (d.line_items || []).map(l => ({ title: l.variant_title, subtotal: m(l.subtotal), qty: l.quantity })) });
      }
      if (req.method === 'GET' && url.pathname === '/admin/orders') {
        adminAuth(req, env);
        const l = await env.IMAGES.list({ prefix: 'alerts/', limit: 50 });
        const out = []; for (const o of l.objects) { const g = await env.IMAGES.get(o.key); out.push({ key: o.key, ...(JSON.parse(await g.text())) }); }
        return json({ alerts: out });
      }
      if (req.method === 'GET' && url.pathname === '/admin/order') {
        adminAuth(req, env);
        const id = String(url.searchParams.get('id') || '');
        if (!ID_RE.test(id)) throw new HttpError(400, 'bad_input', 'id');
        return json(await (await env.FULFIL.get(id)).status());
      }
      if (req.method === 'POST' && url.pathname === '/admin/order-restart') {
        adminAuth(req, env);
        const id = String(url.searchParams.get('id') || '');
        if (!ID_RE.test(id)) throw new HttpError(400, 'bad_input', 'id');
        const inst = await env.FULFIL.get(id); await inst.restart();
        return json({ restarted: id });
      }
      if (req.method === 'GET' && url.pathname === '/admin/notify-test') { adminAuth(req, env); return json({ sent: await notify(env, 'DreamyPuzzles: Telegram notifications are working.') }); }
      if (req.method === 'GET' && url.pathname === '/admin/printify-ping') { adminAuth(req, env); return json(await printifyHealth(env)); }
      if (req.method === 'POST' && url.pathname === '/api/original') {
        if (!okOrigin) throw new HttpError(403, 'forbidden_origin', 'This site is not allowed to use the API.');
        const ct = (req.headers.get('content-type') || '').split(';')[0].trim();
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(ct)) throw new HttpError(415, 'bad_type', 'Please upload a JPG, PNG or WEBP photo.');
        const len = Number(req.headers.get('content-length') || 0);
        if (!len || len > 25 * 1024 * 1024) throw new HttpError(413, 'too_large', 'That photo is too large (max 25 MB).');
        const ip0 = req.headers.get('CF-Connecting-IP') || '0.0.0.0';
        const rl = await env.RL.limit({ key: ip0 });
        if (!rl.success) throw new HttpError(429, 'slow_down', 'Too many requests. Please wait a minute.');
        await capDaily(env, ip0, 'orig', Number(env.DAILY_ORIG_PER_IP || 30), Number(env.DAILY_ORIG_GLOBAL || 400));
        const id = randomId();
        await env.IMAGES.put(id, await req.arrayBuffer(), { httpMetadata: { contentType: ct }, customMetadata: { kind: 'original', at: new Date().toISOString() } });
        return withCors(json({ id }));
      }
      if (req.method === 'GET' && url.pathname === '/admin/whop-ping') {
        adminAuth(req, env);
        // ?env=production tests the production key without flipping WHOP_ENV; ?checkout=1 also creates an unpaid $1 test checkout (no charge unless someone pays it).
        const e2 = url.searchParams.get('env') === 'production' ? { ...env, WHOP_ENV: 'production' } : env;
        const r = await whopPing(e2);
        const out = { status: r.status, ok: r.ok, env: e2.WHOP_ENV || 'sandbox', product: (e2.WHOP_ENV === 'production' ? e2.WHOP_PRODUCT_ID_PROD : e2.WHOP_PRODUCT_ID) || null, error: r.ok ? undefined : r.body };
        if (url.searchParams.get('checkout') === '1') {
          const c = await createCheckout(e2, { orderId: randomId(), title: 'DreamyPuzzles connection test', amount: 1, metadata: { test: '1' }, redirectUrl: `${env.SITE_URL || 'https://dreamypuzzles.com'}/order-complete?order=test` });
          out.checkout = { status: c.status, ok: c.ok, url: c.body && c.body.purchase_url, error: c.ok ? undefined : c.body };
        }
        return json(out);
      }
      if (req.method !== 'POST' || !url.pathname.startsWith('/api/')) throw new HttpError(404, 'not_found', 'Not found.');
      if (!okOrigin) throw new HttpError(403, 'forbidden_origin', 'This site is not allowed to use the API.');
      const len = Number(req.headers.get('content-length') || 0);
      const maxBody = (Number(env.MAX_UPLOAD_MB || 5) * 1.4 + 0.5) * 1024 * 1024; // base64 overhead
      if (!len || len > maxBody) throw new HttpError(413, 'too_large', 'Request too large.');
      if (!(req.headers.get('content-type') || '').includes('application/json')) throw new HttpError(415, 'bad_type', 'Unsupported type.');

      const ip = req.headers.get('CF-Connecting-IP') || '0.0.0.0';
      const { success } = await env.RL.limit({ key: ip });
      if (!success) throw new HttpError(429, 'slow_down', 'Too many requests. Please wait a minute.');

      return withCors(await handleApi(req, env, url, ip));
    } catch (e) {
      if (e instanceof HttpError) return withCors(json({ error: e.code, message: e.message }, e.status));
      console.error('unhandled', e && e.message);
      return withCors(json({ error: 'server', message: 'Something went wrong.' }, 500));
    }
  },
};
