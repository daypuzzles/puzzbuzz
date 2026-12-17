// Shared FLUX 3.1 Image helper for local tooling. Key comes from worker/.dev.vars (git-ignored), never printed.
import { readFileSync } from 'node:fs';
import { download } from './bria.mjs';
const root = new URL('../', import.meta.url).pathname;
export const KEY = (/^BFL_API_KEY\s*=\s*"?([^"\n]+)"?/m.exec(readFileSync(root + 'worker/.dev.vars', 'utf8')) || [])[1]?.trim();
export async function flux(payload) {
  const t0 = Date.now();
  const s = await fetch('https://api.bfl.ai/v1/flux-3.1-image', { method: 'POST', headers: { 'x-key': KEY, 'content-type': 'application/json' }, body: JSON.stringify({ output_format: 'jpeg', ...payload }) });
  const sj = await s.json().catch(() => ({})); if (!s.ok) throw new Error(`submit ${s.status} ${JSON.stringify(sj).slice(0, 150)}`);
  let r; for (let i = 0; i < 200; i++) { await new Promise(x => setTimeout(x, 1500)); r = await (await fetch(sj.polling_url, { headers: { 'x-key': KEY } })).json(); if (!['Pending', 'Reasoning', 'Generating'].includes(r.status)) break; }
  if (r.status !== 'Ready') throw new Error(JSON.stringify(r).slice(0, 150));
  return { buf: await download(r.result.sample), ms: Date.now() - t0, cost: sj.cost };
}
