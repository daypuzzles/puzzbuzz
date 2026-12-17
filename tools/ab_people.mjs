// Bria vs FLUX edit on real photos (provided by the owner) with 3 looks' own recipes. Output: tools/out/ab3/ (git-ignored).
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { bria, download } from './bria.mjs';
const root = new URL('../', import.meta.url).pathname, out = root + 'tools/out/ab3/';
const KEY = (/^BFL_API_KEY\s*=\s*"?([^"\n]+)"?/m.exec(readFileSync(root + 'worker/.dev.vars', 'utf8')) || [])[1].trim();
const H = { 'x-key': KEY, 'content-type': 'application/json' };
const rec = JSON.parse(readFileSync(root + 'worker/src/style_recipes.json', 'utf8'));
const b64 = f => readFileSync(f).toString('base64');
const dims = f => execFileSync('python3', ['-c', 'import sys;from PIL import Image;print(*Image.open(sys.argv[1]).size)', f]).toString().trim().split(' ').map(Number);
async function flux(payload) {
  const s = await fetch('https://api.bfl.ai/v1/flux-3.1-image', { method: 'POST', headers: H, body: JSON.stringify({ output_format: 'jpeg', ...payload }) });
  const sj = await s.json(); if (!s.ok) throw new Error('submit ' + s.status + JSON.stringify(sj).slice(0, 120));
  let r; for (let i = 0; i < 150; i++) { await new Promise(x => setTimeout(x, 1500)); r = await (await fetch(sj.polling_url, { headers: { 'x-key': KEY } })).json(); if (!['Pending', 'Reasoning', 'Generating'].includes(r.status)) break; }
  if (r.status !== 'Ready') throw new Error(r.status); return await download(r.result.sample);
}
const photos = ['family', 'man', 'selfie', 'manboy'], looks = ['royalfam', 'castle', 'nyroar'];
const jobs = []; for (const p of photos) for (const l of looks) jobs.push({ p, l });
async function run({ p, l }) {
  const f = out + 'in/' + p + '.jpg', img = b64(f), [w, h] = dims(f), r = rec[l];
  const ar = w >= h ? '4:3' : '3:4';
  try { const r1 = await bria('/v2/image/edit', { images: [img], instruction: r.instruction, seed: r.seed }); writeFileSync(`${out}${p}-${l}-bria.jpg`, await download(r1.image_url)); } catch (e) { console.log(p, l, 'bria ERR', String(e.message).slice(0, 100)); }
  try { writeFileSync(`${out}${p}-${l}-flux.jpg`, await flux({ prompt: r.instruction, images: [img], mode: 'quality', resolution: '2k', aspect_ratio: ar })); } catch (e) { console.log(p, l, 'flux ERR', String(e.message).slice(0, 100)); }
  console.log('done', p, l);
}
const Q = [...jobs]; await Promise.all(Array.from({ length: 4 }, async () => { while (Q.length) await run(Q.shift()); }));
let h = '<!doctype html><meta charset=utf-8><style>body{font:14px system-ui;margin:20px}.r{display:flex;gap:10px;margin-bottom:18px}.c{width:300px}img{width:100%;border-radius:6px}</style><h1>Real photos: input / Bria / Flux</h1>';
for (const p of photos) for (const l of looks) h += `<h3>${p} - ${l}</h3><div class=r><div class=c><img src="in/${p}.jpg"></div><div class=c><img src="${p}-${l}-bria.jpg"><small>Bria</small></div><div class=c><img src="${p}-${l}-flux.jpg"><small>Flux quality 2k</small></div></div>`;
writeFileSync(out + 'index.html', h); console.log('all done');
