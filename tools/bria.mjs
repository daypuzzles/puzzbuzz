// Shared helpers for the style tooling. The Bria token is read from the BRIA_API_TOKEN environment
// variable or from worker/.dev.vars (git-ignored). It is never printed or written anywhere.
import { readFileSync, existsSync } from 'node:fs';
const BASE = 'https://engine.prod.bria-api.com';
export function token() {
  if (process.env.BRIA_API_TOKEN) return process.env.BRIA_API_TOKEN;
  const f = new URL('../worker/.dev.vars', import.meta.url);
  if (existsSync(f)) { const m = /^BRIA_API_TOKEN\s*=\s*"?([^"\n]+)"?/m.exec(readFileSync(f, 'utf8')); if (m) return m[1].trim(); }
  console.error('No Bria token. Put BRIA_API_TOKEN=... in worker/.dev.vars'); process.exit(1);
}
export async function bria(path, payload) {
  const H = { 'content-type': 'application/json', api_token: token() };
  let r = await fetch(BASE + path, { method: 'POST', headers: H, body: JSON.stringify({ ...payload, sync: true }) });
  let j = await r.json().catch(() => ({}));
  if (r.status >= 400) throw new Error(`${path} -> ${r.status} ${JSON.stringify(j).slice(0, 200)}`);
  for (let i = 0; i < 60 && !j.result && (j.status_url || j.request_id); i++) {
    await new Promise(s => setTimeout(s, 2500));
    j = await (await fetch(j.status_url || `${BASE}/v2/status/${j.request_id}`, { headers: H })).json();
    if (['ERROR', 'FAILED'].includes(String(j.status).toUpperCase())) throw new Error(`${path} failed: ${JSON.stringify(j).slice(0, 200)}`);
  }
  if (!j.result) throw new Error(`${path}: no result ${JSON.stringify(j).slice(0, 200)}`);
  return j.result;
}
export const b64 = file => readFileSync(file).toString('base64');
export async function download(url) { return Buffer.from(await (await fetch(url)).arrayBuffer()); }
