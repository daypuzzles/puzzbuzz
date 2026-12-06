// Applies a style recipe to several different photos so you can check consistency and fidelity.
//   node tools/test_style.mjs royal tools/sample.jpg assets/cozy-p.webp assets/explore-p.webp
// Results: tools/out/<style>-<n>.jpg (+ nothing is published).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { bria, b64, download } from './bria.mjs';
const [, , id, ...photos] = process.argv;
const R = JSON.parse(readFileSync(new URL('../worker/src/style_recipes.json', import.meta.url), 'utf8'))[id];
if (!R || !photos.length) { console.error('Usage: node tools/test_style.mjs <styleId> photo1 photo2 ...'); process.exit(1); }
mkdirSync(new URL('./out/', import.meta.url), { recursive: true });
let n = 0;
for (const p of photos) {
  n++; process.stdout.write(`${id} #${n} … `);
  try {
    const r = await bria('/v2/image/edit', { images: [b64(p)], instruction: R.instruction, seed: R.seed });
    writeFileSync(new URL(`./out/${id}-${n}.png`, import.meta.url), await download(r.image_url));
    console.log('ok');
  } catch (e) { console.log('FAILED', e.message); }
}
