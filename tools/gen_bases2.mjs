// One-off: neutral model photos for the new solo / couple looks. Output tools/refs/base-{girl,boy,couple}-{p,l}.png (git-ignored)
import { writeFileSync } from 'node:fs';
import { flux } from './flux.mjs';
const B = {
  girl: 'A natural candid photograph of a happy girl about 7 years old, standing alone in plain everyday clothes (a yellow t-shirt and jeans), smiling at the camera in a bright living room, fully visible from head to knees, soft daylight',
  boy: 'A natural candid photograph of a happy boy about 6 years old, standing alone in plain everyday clothes (a blue t-shirt and jeans), smiling at the camera in a bright living room, fully visible from head to knees, soft daylight',
  couple: 'A natural candid photograph of a happy couple in their early thirties, a man and a woman, standing close together with an arm around each other in plain everyday clothes (a casual sweater and jeans), smiling at the camera in a bright living room, both fully visible from head to knees, soft daylight',
};
for (const [k, prompt] of Object.entries(B)) for (const [suf, ar] of [['p', '3:4'], ['l', '4:3']]) {
  const r = await flux({ prompt, mode: 'quality', resolution: '1k', aspect_ratio: ar });
  writeFileSync(new URL(`./refs/base-${k}-${suf}.png`, import.meta.url), r.buf); console.log(k, suf, r.cost);
}
