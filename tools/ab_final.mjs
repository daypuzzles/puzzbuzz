// Edit test v2: Bria (current recipe) vs FLUX (recipe + framing fix) on 4 real photos x 4 looks, plus pet looks. Output tools/out/ab5/
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { bria, download } from './bria.mjs';
import { flux } from './flux.mjs';
const root = new URL('../', import.meta.url).pathname, out = root + 'tools/out/ab5/'; mkdirSync(out, { recursive: true });
const rec = JSON.parse(readFileSync(root + 'worker/src/style_recipes.json', 'utf8'));
const FIX = ' Keep the same framing and closeness as the original photo: the people stay as large in the frame as in the original, faces large and clear. Add no frame, border or painting frame around the picture. Add no person or animal that is not in the original photo; do not remove anyone. Everyone wears shoes or boots, nobody is barefoot.';
const b64 = f => readFileSync(f).toString('base64');
const toJpeg = f => execFileSync('python3', ['-c', `import sys,io,base64;from PIL import Image;b=io.BytesIO();Image.open(sys.argv[1]).convert('RGB').save(b,'JPEG',quality=92);sys.stdout.write(base64.b64encode(b.getvalue()).decode())`, f], { maxBuffer: 1 << 26 }).toString();
const dims = f => execFileSync('python3', ['-c', 'import sys;from PIL import Image;print(*Image.open(sys.argv[1]).size)', f]).toString().trim().split(' ').map(Number);
const jobs = [];
for (const p of ['family', 'man', 'selfie', 'manboy']) for (const l of ['castle', 'royalfam', 'nysquare', 'nyfire']) jobs.push({ id: `${p}-${l}`, f: root + `tools/out/ab3/in/${p}.jpg`, l });
for (const l of ['coastal', 'cozy', 'royal']) jobs.push({ id: `dog-${l}`, f: root + 'tools/refs/base-pets-p.png', l });
async function run(j) {
  const img = toJpeg(j.f), [w, h] = dims(j.f), r = rec[j.l], ar = w >= h ? '4:3' : '3:4', row = { id: j.id };
  try { writeFileSync(`${out}${j.id}-bria.jpg`, await download((await bria('/v2/image/edit', { images: [img], instruction: r.instruction, seed: r.seed })).image_url)); } catch (e) { console.log(j.id, 'bria ERR', String(e.message).slice(0, 100)); }
  try { writeFileSync(`${out}${j.id}-flux.jpg`, (await flux({ prompt: r.instruction + FIX, images: [img], mode: 'quality', resolution: '2k', aspect_ratio: ar })).buf); } catch (e) { console.log(j.id, 'flux ERR', String(e.message).slice(0, 100)); }
  console.log('done', j.id);
}
const Q = [...jobs]; await Promise.all(Array.from({ length: 4 }, async () => { while (Q.length) await run(Q.shift()); }));
console.log('all done');
