// Generates the example images and the edit recipes for the ready-made looks in tools/presets.json.
//   node tools/gen_presets.mjs [id ...]      (no ids = all)
// For each look the model photo (Family: assets/fam-p|l.webp, Kids/Pets: tools/refs/base-*) is run through Bria
// image EDIT with the look's instruction, exactly what customers get. Results: assets/<id>-p.webp and -l.webp, and
// worker/src/style_recipes.json gets { name, seed, instruction }.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { bria, download } from './bria.mjs';
const root = new URL('../', import.meta.url).pathname;
const presets = JSON.parse(readFileSync(root + 'tools/presets.json', 'utf8'));
const recFile = root + 'worker/src/style_recipes.json';
const rec = JSON.parse(readFileSync(recFile, 'utf8'));
const only = process.argv.slice(2);
const src = (base, suf) => base === 'fam' ? `${root}assets/fam-${suf}.webp` : `${root}tools/refs/${base}-${suf}.png`;
const asJpeg = f => execFileSync('python3', ['-c', `import sys,io,base64;from PIL import Image;b=io.BytesIO();Image.open(sys.argv[1]).convert('RGB').save(b,'JPEG',quality=92);sys.stdout.write(base64.b64encode(b.getvalue()).decode())`, f], { maxBuffer: 1 << 26 }).toString();
for (const [n, p] of presets.entries()) {
  if (only.length && !only.includes(p.id)) continue;
  const seed = rec[p.id]?.seed ?? (100000000 + n * 7919317 % 900000000);
  for (const suf of ['p', 'l']) {
    process.stdout.write(`${p.id}-${suf} … `);
    try {
      const r = await bria('/v2/image/edit', { images: [asJpeg(src(p.base, suf))], instruction: p.instruction, seed });
      const tmp = `${root}tools/out/${p.id}-${suf}.png`;
      writeFileSync(tmp, await download(r.image_url));
      const [w, h] = suf === 'p' ? [864, 1152] : [1152, 864];
      execFileSync('python3', ['-c', `from PIL import Image,ImageOps;im=Image.open('${tmp}').convert('RGB');im=ImageOps.fit(im,(${w},${h}),Image.LANCZOS);im.save('${root}assets/${p.id}-${suf}.webp','WEBP',quality=80)`]);
      console.log('ok');
    } catch (e) { console.log('FAILED', e.message); }
  }
  rec[p.id] = { name: p.name, seed, instruction: p.instruction };
  writeFileSync(recFile, JSON.stringify(rec, null, 2) + '\n');
}
