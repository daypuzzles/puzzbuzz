// Writes the site example images for the spreadsheet looks using the better provider per look (tools/sheet_picks.json).
// Portrait comes from the A/B run (tools/out/ab4); landscape is generated here with the same provider.
//   node tools/gen_sheet_final.mjs [id ...]
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { bria, download } from './bria.mjs';
import { flux } from './flux.mjs';
const root = new URL('../', import.meta.url).pathname, ab = root + 'tools/out/ab4/', lout = root + 'tools/out/ab4l/'; mkdirSync(lout, { recursive: true });
const presets = JSON.parse(readFileSync(root + 'tools/presets.json', 'utf8')), picks = JSON.parse(readFileSync(root + 'tools/sheet_picks.json', 'utf8'));
const only = process.argv.slice(2);
const src = (b, suf) => b === 'fam' ? `${root}assets/fam-${suf}.webp` : `${root}tools/refs/${b}-${suf}.png`;
const asJpeg = f => execFileSync('python3', ['-c', `import sys,io,base64;from PIL import Image;b=io.BytesIO();Image.open(sys.argv[1]).convert('RGB').save(b,'JPEG',quality=92);sys.stdout.write(base64.b64encode(b.getvalue()).decode())`, f], { maxBuffer: 1 << 26 }).toString();
const toWebp = (inp, outp, w, h) => execFileSync('python3', ['-c', `import sys;from PIL import Image,ImageOps;im=Image.open(sys.argv[1]).convert('RGB');ImageOps.fit(im,(${w},${h}),Image.LANCZOS).save(sys.argv[2],'WEBP',quality=80)`, inp, outp]);
async function run(p) {
  const prov = picks[p.id];
  toWebp(`${ab}${p.id}-${prov}.jpg`, `${root}assets/${p.id}-p.webp`, 864, 1152);
  const lf = `${lout}${p.id}-${prov}.jpg`;
  if (!existsSync(lf)) {
    const img = asJpeg(src(p.base, 'l'));
    if (prov === 'flux') writeFileSync(lf, (await flux({ prompt: p.instruction, images: [img], mode: 'quality', resolution: '2k', aspect_ratio: '4:3' })).buf);
    else writeFileSync(lf, execFileSync('python3', ['-c', 'import sys,io;from PIL import Image;b=io.BytesIO();Image.open(io.BytesIO(sys.stdin.buffer.read())).convert("RGB").save(b,"JPEG",quality=92);sys.stdout.buffer.write(b.getvalue())'], { input: await download((await bria('/v2/image/edit', { images: [img], instruction: p.instruction, seed: 424242 })).image_url), maxBuffer: 1 << 26 }));
  }
  toWebp(lf, `${root}assets/${p.id}-l.webp`, 1152, 864);
  console.log(p.id, prov, 'ok');
}
const Q = presets.filter(p => !only.length || only.includes(p.id));
await Promise.all(Array.from({ length: 4 }, async () => { while (Q.length) { const p = Q.shift(); try { await run(p); } catch (e) { console.log(p.id, 'FAILED', String(e.message).slice(0, 150)); } } }));
console.log('done');
