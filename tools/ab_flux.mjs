// A/B test: Bria vs FLUX 3.1 Image (Black Forest Labs) for generate and edit. Output: tools/out/ab/index.html (git-ignored).
// Keys are read from worker/.dev.vars and never printed.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { bria, download, b64 } from './bria.mjs';
const root = new URL('../', import.meta.url).pathname;
const out = root + 'tools/out/ab/'; mkdirSync(out, { recursive: true });
const KEY = (/^BFL_API_KEY\s*=\s*"?([^"\n]+)"?/m.exec(readFileSync(root + 'worker/.dev.vars', 'utf8')) || [])[1]?.trim();
if (!KEY) { console.error('No BFL_API_KEY in worker/.dev.vars'); process.exit(1); }
const H = { 'x-key': KEY, 'content-type': 'application/json' };

async function flux(payload) {
  const t0 = Date.now();
  const s = await fetch('https://api.bfl.ai/v1/flux-3.1-image', { method: 'POST', headers: H, body: JSON.stringify({ output_format: 'jpeg', ...payload }) });
  const sj = await s.json().catch(() => ({}));
  if (!s.ok) throw new Error(`flux submit ${s.status} ${JSON.stringify(sj).slice(0, 200)}`);
  let r;
  for (let i = 0; i < 150; i++) {
    await new Promise(x => setTimeout(x, 1500));
    r = await (await fetch(sj.polling_url, { headers: { 'x-key': KEY } })).json();
    if (!['Pending', 'Reasoning', 'Generating'].includes(r.status)) break;
  }
  if (r.status !== 'Ready') throw new Error('flux ' + JSON.stringify(r).slice(0, 200));
  return { buf: await download(r.result.sample), ms: Date.now() - t0, cost: sj.cost ?? r.cost ?? null };
}
const brGen = async (prompt, aspect) => { const t0 = Date.now(); const r = await bria('/v2/image/generate', { prompt, aspect_ratio: aspect }); return { buf: await download(r.image_url), ms: Date.now() - t0 }; };
const brEdit = async (img, instruction) => { const t0 = Date.now(); const r = await bria('/v2/image/edit', { images: [img], instruction }); return { buf: await download(r.image_url), ms: Date.now() - t0 }; };
const asJpeg = f => execFileSync('python3', ['-c', `import sys,io,base64;from PIL import Image;b=io.BytesIO();Image.open(sys.argv[1]).convert('RGB').save(b,'JPEG',quality=92);sys.stdout.write(base64.b64encode(b.getvalue()).decode())`, f], { maxBuffer: 1 << 26 }).toString();

const GEN = [
  ['portrait', 'Studio portrait of an elderly fisherman with a weathered face and white beard, warm golden light, shallow depth of field, photorealistic'],
  ['landscape', 'A quiet alpine lake at sunrise with mist over the water, pine forest, snow-capped peaks, vivid but natural colors'],
  ['family', 'A happy family of four laughing together on a sunny meadow in autumn, parents and two kids, candid photo, golden hour'],
  ['animal', 'A golden retriever puppy wearing a tiny red scarf sitting in fresh snow, soft winter light, sharp fur detail'],
  ['fantasy', 'A tiny cozy cottage inside a giant glowing mushroom forest, fairy lights, magical atmosphere, rich detail, painterly'],
  ['text', 'A vintage travel poster with the words "VISIT LISBON" in bold retro lettering, tram on a hill, warm colors'],
];
const preset = JSON.parse(readFileSync(root + 'tools/presets.json', 'utf8'));
const src = p => p.base.startsWith('base-') ? root + `tools/refs/${p.base}-p.png` : root + `assets/${p.base}-p.webp`;
const EDIT = ['castle', 'royalfam', 'space', 'heropet'].map(id => preset.find(p => p.id === id));

const jobs = [];
for (const [id, prompt] of GEN) {
  jobs.push({ sec: 'gen:' + id, note: prompt, label: 'Bria', fn: () => brGen(prompt, '3:4') });
  jobs.push({ sec: 'gen:' + id, note: prompt, label: 'Flux fast 1k', fn: () => flux({ prompt, mode: 'fast', resolution: '1k', aspect_ratio: '3:4' }) });
  jobs.push({ sec: 'gen:' + id, note: prompt, label: 'Flux fast 2k', fn: () => flux({ prompt, mode: 'fast', resolution: '2k', aspect_ratio: '3:4' }) });
  jobs.push({ sec: 'gen:' + id, note: prompt, label: 'Flux quality 2k', fn: () => flux({ prompt, mode: 'quality', resolution: '2k', aspect_ratio: '3:4' }) });
}
for (const p of EDIT) {
  const img = asJpeg(src(p));
  jobs.push({ sec: 'edit:' + p.id, note: p.instruction, label: 'Input', fn: async () => ({ buf: Buffer.from(img, 'base64'), ms: 0 }) });
  jobs.push({ sec: 'edit:' + p.id, note: p.instruction, label: 'Bria', fn: () => brEdit(img, p.instruction) });
  jobs.push({ sec: 'edit:' + p.id, note: p.instruction, label: 'Flux fast 1k', fn: () => flux({ prompt: p.instruction, images: [img], mode: 'fast', resolution: 'match_first_image', aspect_ratio: 'match_first_image' }) });
  jobs.push({ sec: 'edit:' + p.id, note: p.instruction, label: 'Flux quality 2k', fn: () => flux({ prompt: p.instruction, images: [img], mode: 'quality', resolution: '2k', aspect_ratio: '3:4' }) });
}

let n = 0;
async function run(j) {
  const f = `${j.sec.replace(':', '-')}-${j.label.replace(/ /g, '_')}.jpg`;
  try {
    const r = await j.fn(); writeFileSync(out + f, r.buf);
    const dim = execFileSync('python3', ['-c', 'import sys;from PIL import Image;print("x".join(map(str,Image.open(sys.argv[1]).size)))', out + f]).toString().trim();
    Object.assign(j, { file: f, ms: r.ms, cost: r.cost ?? null, dim });
  } catch (e) { j.err = String(e.message).slice(0, 200); }
  console.log(++n + '/' + jobs.length, j.sec, j.label, j.err ? 'ERR ' + j.err : (j.dim + ' ' + (j.ms / 1000).toFixed(1) + 's cost=' + j.cost));
}
const Q = [...jobs]; await Promise.all(Array.from({ length: 4 }, async () => { while (Q.length) await run(Q.shift()); }));

const secs = [...new Set(jobs.map(j => j.sec))];
let h = `<!doctype html><meta charset=utf-8><title>Bria vs Flux</title><style>body{font:14px system-ui;margin:20px;background:#fafafa}h2{margin:28px 0 4px}p.n{color:#555;max-width:900px;margin:0 0 8px}.r{display:flex;gap:12px;flex-wrap:wrap}.c{width:320px}.c img{width:100%;border-radius:6px;display:block}.c b{display:block;margin:4px 0 0}.c small{color:#666}.e{color:#b00;width:320px}</style><h1>Bria vs FLUX 3.1 Image</h1>`;
for (const s of secs) {
  const js = jobs.filter(j => j.sec === s);
  h += `<h2>${s}</h2><p class=n>${js[0].note.replace(/</g, '&lt;')}</p><div class=r>`;
  for (const j of js) h += j.err ? `<div class=e><b>${j.label}</b>${j.err}</div>` : `<div class=c><img src="${j.file}"><b>${j.label}</b><small>${j.dim} · ${(j.ms / 1000).toFixed(1)}s${j.cost != null ? ' · ' + j.cost + ' credits' : ''}</small></div>`;
  h += '</div>';
}
writeFileSync(out + 'index.html', h);
console.log('done', out + 'index.html');
