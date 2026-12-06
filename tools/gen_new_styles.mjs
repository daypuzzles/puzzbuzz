// Generates the example images (portrait + landscape) for newly added styles. Output: assets/<id>-p.webp / -l.webp
//   node tools/gen_new_styles.mjs golden pirate
import { writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { bria, download } from './bria.mjs';
const P = {
  golden: 'A warm natural photograph of a happy family of four (two parents and two young children) walking and laughing together on a beach at golden hour, soft sunset backlight, gentle lens flare, relaxed candid mood, shallow depth of field',
  pirate: 'A realistic photograph of two cheerful kids dressed as pirates with tricorn hats, bandanas and striped shirts, standing on the deck of a wooden toy pirate ship in a sunny backyard, treasure chest and flags, bright playful mood',
};
mkdirSync(new URL('./out/', import.meta.url), { recursive: true });
for (const id of process.argv.slice(2)) for (const [suf, ar, size] of [['p', '3:4', '864x1152'], ['l', '4:3', '1152x864']]) {
  process.stdout.write(`${id}-${suf} … `);
  try {
    const r = await bria('/v2/image/generate', { prompt: P[id], aspect_ratio: ar });
    const tmp = new URL(`./out/${id}-${suf}.png`, import.meta.url).pathname;
    writeFileSync(tmp, await download(r.image_url));
    execFileSync('python3', ['-c', `from PIL import Image;im=Image.open('${tmp}').convert('RGB').resize((${size.split('x')[0]},${size.split('x')[1]}));im.save('${new URL(`../assets/${id}-${suf}.webp`, import.meta.url).pathname}','WEBP',quality=80)`]);
    console.log('ok');
  } catch (e) { console.log('FAILED', e.message); }
}
