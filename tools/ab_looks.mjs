// Runs FLUX 3.1 Image on all ready-made looks with their own instruction; compares with the shipped Bria images. Output: tools/out/ab2/
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { download } from './bria.mjs';
const root = new URL('../', import.meta.url).pathname;
const out = root + 'tools/out/ab2/'; mkdirSync(out, { recursive: true });
const KEY = (/^BFL_API_KEY\s*=\s*"?([^"\n]+)"?/m.exec(readFileSync(root + 'worker/.dev.vars', 'utf8')) || [])[1]?.trim();
const H = { 'x-key': KEY, 'content-type': 'application/json' };
const rec = JSON.parse(readFileSync(root + 'worker/src/style_recipes.json', 'utf8'));
const presets = JSON.parse(readFileSync(root + 'tools/presets.json', 'utf8'));
const asJpeg = f => execFileSync('python3', ['-c', `import sys,io,base64;from PIL import Image;b=io.BytesIO();Image.open(sys.argv[1]).convert('RGB').save(b,'JPEG',quality=92);sys.stdout.write(base64.b64encode(b.getvalue()).decode())`, f], { maxBuffer: 1 << 26 }).toString();
async function flux(payload) {
  const t0 = Date.now();
  const s = await fetch('https://api.bfl.ai/v1/flux-3.1-image', { method: 'POST', headers: H, body: JSON.stringify({ output_format: 'jpeg', ...payload }) });
  const sj = await s.json().catch(() => ({})); if (!s.ok) throw new Error(`submit ${s.status} ${JSON.stringify(sj).slice(0, 150)}`);
  let r; for (let i = 0; i < 150; i++) { await new Promise(x => setTimeout(x, 1500)); r = await (await fetch(sj.polling_url, { headers: { 'x-key': KEY } })).json(); if (!['Pending', 'Reasoning', 'Generating'].includes(r.status)) break; }
  if (r.status !== 'Ready') throw new Error(JSON.stringify(r).slice(0, 150));
  return { buf: await download(r.result.sample), ms: Date.now() - t0, cost: sj.cost };
}
const src = p => p.base.startsWith('base-') ? root + `tools/refs/${p.base}-p.png` : root + `assets/${p.base}-p.webp`;
const jobs = presets.map(p => ({ p, img: asJpeg(src(p)), instr: (rec[p.id] || {}).instruction || p.instruction }));
const rows = []; let n = 0;
async function run(j) {
  const row = { id: j.p.id, name: j.p.name, instr: j.instr, v: {} };
  for (const [k, o] of [['fast1k', { mode: 'fast', resolution: 'match_first_image', aspect_ratio: 'match_first_image' }], ['q2k', { mode: 'quality', resolution: '2k', aspect_ratio: '3:4' }]]) {
    try { const r = await flux({ prompt: j.instr, images: [j.img], ...o }); const f = `${j.p.id}-${k}.jpg`; writeFileSync(out + f, r.buf); row.v[k] = { f, ms: r.ms, cost: r.cost }; }
    catch (e) { row.v[k] = { err: String(e.message).slice(0, 120) }; }
  }
  rows.push(row); console.log(++n + '/' + jobs.length, row.id, JSON.stringify(Object.fromEntries(Object.entries(row.v).map(([k, v]) => [k, v.err || v.cost]))));
}
const Q = [...jobs]; await Promise.all(Array.from({ length: 4 }, async () => { while (Q.length) await run(Q.shift()); }));
rows.sort((a, b) => presets.findIndex(p => p.id === a.id) - presets.findIndex(p => p.id === b.id));
let h = `<!doctype html><meta charset=utf-8><title>Looks: Bria vs Flux</title><style>body{font:14px system-ui;margin:20px;background:#fafafa}.r{display:flex;gap:10px;margin:0 0 6px}.c{width:240px}.c img{width:100%;border-radius:6px;display:block}small{color:#666}p{max-width:1000px;color:#555;margin:0 0 8px}</style><h1>Ready-made looks: input / Bria (shipped) / Flux fast / Flux quality 2k</h1>`;
for (const r of rows) {
  const p = presets.find(x => x.id === r.id);
  const inp = p.base.startsWith('base-') ? `../../refs/${p.base}-p.png` : `../../../assets/${p.base}-p.webp`;
  h += `<h3>${r.id} - ${r.name}</h3><p>${r.instr.replace(/</g, '&lt;')}</p><div class=r><div class=c><img src="${inp}"><small>Input</small></div><div class=c><img src="../../../assets/${r.id}-p.webp"><small>Bria (shipped)</small></div>`;
  for (const [k, l] of [['fast1k', 'Flux fast'], ['q2k', 'Flux quality 2k']]) { const v = r.v[k]; h += v.err ? `<div class=c>${l}: ${v.err}</div>` : `<div class=c><img src="${v.f}"><small>${l} · ${(v.ms / 1000).toFixed(1)}s · ${v.cost} cr</small></div>`; }
  h += '</div>';
}
writeFileSync(out + 'index.html', h); console.log('done');
