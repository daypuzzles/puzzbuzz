// Whop (payments) client + webhook verification. Secrets: WHOP_API_KEY, WHOP_WEBHOOK_SECRET.
// Vars: WHOP_ENV ("sandbox" | "production"), WHOP_PRODUCT_ID.
export const whopBase = env => env.WHOP_ENV === 'production' ? 'https://api.whop.com/api/v1' : 'https://sandbox-api.whop.com/api/v1';

async function whop(env, path, init = {}) {
  if (!env.WHOP_API_KEY) throw Object.assign(new Error('whop key missing'), { status: 500, code: 'server_config' });
  const r = await fetch(whopBase(env) + path, {
    ...init,
    headers: { 'content-type': 'application/json', authorization: 'Bearer ' + env.WHOP_API_KEY, 'user-agent': 'DreamyPuzzles-Worker/1.0', ...(init.headers || {}) },
    signal: AbortSignal.timeout(20000),
  });
  const body = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, body };
}

export const whopPing = env => whop(env, '/payments?first=1');

export async function createCheckout(env, { orderId, title, amount, metadata, redirectUrl }) {
  const payload = {
    variant: { title, billing_type: 'one_time', initial_price: amount, currency: 'usd', ...(env.WHOP_PRODUCT_ID ? { product_id: env.WHOP_PRODUCT_ID } : {}) },
    metadata,
    redirect_url: redirectUrl,
  };
  const r = await whop(env, '/checkout_configurations', { method: 'POST', body: JSON.stringify(payload), headers: { 'Idempotency-Key': orderId } });
  return r;
}

const enc = new TextEncoder();
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
function safeEq(a, b) { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }

// Standard Webhooks: HMAC-SHA256 over `${id}.${timestamp}.${rawBody}`, base64, header "v1,<sig> v1,<sig2>".
// The docs are ambiguous about the key form, so try the secret as UTF-8 text and base64-decoded (after the "ws_"/"whsec_" prefix).
export async function verifyWebhook(env, headers, rawBody) {
  const secret = env.WHOP_WEBHOOK_SECRET || '';
  const id = headers.get('webhook-id'), ts = headers.get('webhook-timestamp'), sigHeader = headers.get('webhook-signature') || '';
  if (!secret || !id || !ts) return false;
  if (Math.abs(Date.now() / 1000 - Number(ts)) > 300) return false;
  const sigs = sigHeader.split(' ').map(s => s.split(',')[1]).filter(Boolean);
  const keys = [enc.encode(secret)];
  try { keys.push(unb64(secret.replace(/^(ws_|whsec_)/, ''))); } catch (e) { /* not base64 */ }
  for (const k of keys) {
    const key = await crypto.subtle.importKey('raw', k, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const mac = b64(await crypto.subtle.sign('HMAC', key, enc.encode(`${id}.${ts}.${rawBody}`)));
    if (sigs.some(s => safeEq(s, mac))) return true;
  }
  return false;
}
