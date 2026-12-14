// One-off: neutral "model" photos for the Kids and Pets presets (Family uses assets/fam-p / fam-l).
// Output: tools/refs/base-kids-{p,l}.png, tools/refs/base-pets-{p,l}.png (git-ignored)
import { writeFileSync, mkdirSync } from 'node:fs';
import { bria, download } from './bria.mjs';
const B = {
  kids: 'A natural candid photograph of two happy siblings, an older girl about 8 and a younger boy about 5, standing close together in plain everyday clothes (a yellow t-shirt and jeans), smiling at the camera in a bright living room, both fully visible from head to knees, soft daylight',
  pets: 'A natural photograph of a friendly golden retriever dog sitting upright and looking at the camera with a happy open-mouth smile, full body visible, in a bright plain living room, soft daylight, no collar clutter',
};
mkdirSync(new URL('./refs/', import.meta.url), { recursive: true });
for (const [k, prompt] of Object.entries(B)) for (const [suf, ar] of [['p', '3:4'], ['l', '4:3']]) {
  process.stdout.write(`${k}-${suf} … `);
  const r = await bria('/v2/image/generate', { prompt, aspect_ratio: ar });
  writeFileSync(new URL(`./refs/base-${k}-${suf}.png`, import.meta.url), await download(r.image_url));
  console.log('ok');
}
