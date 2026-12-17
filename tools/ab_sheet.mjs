// Spreadsheet looks: run every look on its model photo with BOTH Bria edit and FLUX 3.1 edit (quality 2k), portrait.
//   node tools/ab_sheet.mjs [id ...]   -> tools/out/ab4/<id>-{bria,flux}.jpg + index.json
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { bria, download } from './bria.mjs';
import { flux } from './flux.mjs';
const root = new URL('../', import.meta.url).pathname, out = root + 'tools/out/ab4/'; mkdirSync(out, { recursive: true });
const presets = JSON.parse(readFileSync(root + 'tools/presets.json', 'utf8'));
const only = process.argv.slice(2);
const src = (b, suf = 'p') => b === 'fam' ? `${root}assets/fam-${suf}.webp` : `${root}tools/refs/${b}-${suf}.png`;
const asJpeg = f => execFileSync('python3', ['-c', `import sys,io,base64;from PIL import Image;b=io.BytesIO();Image.open(sys.argv[1]).convert('RGB').save(b,'JPEG',quality=92);sys.stdout.write(base64.b64encode(b.getvalue()).decode())`, f], { maxBuffer: 1 << 26 }).toString();
const jobs = presets.filter(p => !only.length || only.includes(p.id)).map(p => ({ id: p.id, name: p.name, base: p.base, instruction: p.instruction }));
// cross-gender checks for the two "open to any child" looks
const P = id => presets.find(p => p.id === id);
if (!only.length) jobs.push({ id: 'magprincess_boy', name: 'Magical Princess on boy', base: 'base-boy', instruction: P('magprincess').instruction }, { id: 'magprince_girl', name: 'Magical Prince on girl', base: 'base-girl', instruction: P('magprince').instruction });
const idx = existsSync(out + 'index.json') ? JSON.parse(readFileSync(out + 'index.json', 'utf8')) : {};
let n = 0;
async function run(j) {
  const img = asJpeg(src(j.base)), row = idx[j.id] = { name: j.name, base: j.base, instruction: j.instruction };
  const seed = 424242;
  await Promise.all([
    (async () => { if (existsSync(out + j.id + '-bria.jpg')) { row.bria = 'ok'; return; } try { const r = await bria('/v2/image/edit', { images: [img], instruction: j.instruction, seed }); writeFileSync(out + j.id + '-bria.jpg', execFileSync('python3', ['-c', 'import sys,io;from PIL import Image;b=io.BytesIO();Image.open(io.BytesIO(sys.stdin.buffer.read())).convert("RGB").save(b,"JPEG",quality=92);sys.stdout.buffer.write(b.getvalue())'], { input: await download(r.image_url), maxBuffer: 1 << 26 })); row.bria = 'ok'; } catch (e) { row.bria = 'ERR ' + String(e.message).slice(0, 140); } })(),
    (async () => { if (existsSync(out + j.id + '-flux.jpg')) { row.flux = 'ok'; return; } try { const r = await flux({ prompt: j.instruction, images: [img], mode: 'quality', resolution: '2k', aspect_ratio: '3:4' }); writeFileSync(out + j.id + '-flux.jpg', r.buf); row.flux = 'ok'; row.fluxCost = r.cost; } catch (e) { row.flux = 'ERR ' + String(e.message).slice(0, 140); } })(),
  ]);
  console.log(++n + '/' + jobs.length, j.id, row.bria, row.flux, row.fluxCost ?? ''); writeFileSync(out + 'index.json', JSON.stringify(idx, null, 1));
}
const Q = [...jobs]; await Promise.all(Array.from({ length: 4 }, async () => { while (Q.length) await run(Q.shift()); }));
console.log('done');
