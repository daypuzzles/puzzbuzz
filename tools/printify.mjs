// Shared Printify helper. The token is read from PRINTIFY_API_TOKEN / PRINTIFY_TOKEN or worker/.dev.vars (git-ignored); never printed.
import { readFileSync, existsSync } from 'node:fs';
const BASE = 'https://api.printify.com/v1';
export function token() {
  if (process.env.PRINTIFY_TOKEN) return process.env.PRINTIFY_TOKEN;
  const f = new URL('../worker/.dev.vars', import.meta.url);
  if (existsSync(f)) { const m = [...readFileSync(f, 'utf8').matchAll(/^PRINTIFY_TOKEN\s*=\s*"?([^"\n]+)"?/gm)].pop(); if (m) return m[1].trim(); }
  console.error('No Printify token in worker/.dev.vars'); process.exit(1);
}
export async function pf(path, opts = {}) {
  const r = await fetch(BASE + path, { ...opts, headers: { authorization: 'Bearer ' + token(), 'user-agent': 'DreamyPuzzles-Tools/1.0', 'content-type': 'application/json', ...(opts.headers || {}) } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${path} -> ${r.status} ${JSON.stringify(j).slice(0, 200)}`);
  return j;
}
