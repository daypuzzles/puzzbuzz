// Reverse-engineers every predefined style into a detailed, subject-free "style recipe" with Bria VGL.
//   node tools/vgl_styles.mjs [styleId ...]      (no ids = all styles)
// For each style: reference image -> POST /v2/structured_prompt/generate (VGL JSON) -> recipe text.
// Styles without a reference image get one generated first from SEED (kept in tools/refs/, not published).
// Output: worker/src/style_recipes.json  { id: { instruction, seed, name } }  and tools/vgl/<id>.json (raw VGL).
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { bria, b64, download } from './bria.mjs';
const root = new URL('../', import.meta.url);
const html = readFileSync(new URL('index.html', root), 'utf8');
const styles = [...html.matchAll(/\{ id:'(\w+)',\s*group:'(\w+)',\s*name:'([^']+)'/g)].map(m => ({ id: m[1], group: m[2], name: m[3] }));
const SEED = {
  popart: 'A vibrant pop-art portrait of a happy dog, bold black comic outlines, halftone dots, flat saturated pink, yellow and cyan colors',
  sketch: 'A delicate pencil sketch portrait of a cat on cream paper, fine graphite hatching, soft shading, hand-drawn look',
  cartoon: 'A cheerful cartoon illustration of a family of four, thick clean outlines, bright flat colors, friendly expressions',
  rainbow: 'A dreamy illustration of a happy child under a big pastel rainbow, soft clouds, gentle storybook colors',
  snowkid: 'Two happy kids building a snowman in a snowy yard, winter clothes, soft snowfall, cozy festive colors',
  ugly: 'A cheerful dog wearing a knitted ugly Christmas sweater with reindeer pattern, festive background, warm lighting',
};
const args = process.argv.slice(2), offline = args.includes('--offline'), only = args.filter(a => !a.startsWith('--'));
// Only these styles are defined by wardrobe/props; for the others the subject's own clothes must stay untouched.
const COSTUME = new Set(['royal', 'santapaws', 'reindeer', 'ugly', 'hero', 'explore', 'xfam', 'snowkid', 'dino', 'pirate']);
const outFile = new URL('worker/src/style_recipes.json', root);
const out = existsSync(outFile) ? JSON.parse(readFileSync(outFile, 'utf8')) : {};
mkdirSync(new URL('tools/vgl/', root), { recursive: true }); mkdirSync(new URL('tools/refs/', root), { recursive: true });

const flat = v => v == null ? '' : typeof v === 'object' ? Object.values(v).map(flat).filter(Boolean).join(', ') : String(v);
const hex = rgb => '#' + rgb.map(n => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0')).join('');
function recipe(id, name, v) {
  const P = [];
  if (v.style_medium) P.push(`Medium: ${v.style_medium}.`);
  if (v.artistic_style) P.push(`Art style: ${v.artistic_style}.`);
  if (v.photographic_characteristics) P.push(`Camera and rendering: ${flat(v.photographic_characteristics)}.`);
  if (v.lighting) P.push(`Lighting: ${flat(v.lighting)}.`);
  const a = v.aesthetics || {};
  if (a.mood_atmosphere) P.push(`Mood: ${flat(a.mood_atmosphere)}.`);
  if (Array.isArray(a.color_palette) && a.color_palette.length) P.push(`Color palette: ${a.color_palette.slice(0, 6).map(c => Array.isArray(c) ? hex(c) : c).join(', ')}.`);
  if (v.background_setting) P.push(`Setting and background: ${flat(v.background_setting)}.`);
  if (v.context) P.push(`Context: ${flat(v.context)}.`);
  // Costume / props of the main subject (appearance only, never the identity).
  const o = (v.objects || [])[0];
  const props = o ? [o.clothing, o.appearance_details && !/fur|hair|face|eyes/i.test(flat(o.appearance_details)) ? o.appearance_details : ''].map(flat).filter(Boolean).join('; ') : '';
  if (props && COSTUME.has(id)) P.push(`Costume and props to give the subjects: ${props}.`);
  const clean = t => t.replace(/\b(the |a |an )?(dog|puppy|cat|kitten|pet|animal|corgi|beagle|child|kid|baby)('s)?\b/gi, 'the subject').replace(/the subject the subject/g, 'the subject').replace(/\.\./g, '.').replace(/\s+/g, ' ');
  return clean(`Restyle this photo as "${name}". Keep every person or animal exactly as in the photo: same faces, identity, age, hair, pose and expression. Only change the look, wardrobe, background and rendering as described. ` + P.join(' '));
}
for (const st of styles) {
  if (only.length && !only.includes(st.id)) continue;
  process.stdout.write(`${st.id} (${st.name}) … `);
  try {
    let ref = new URL(`assets/${st.id}-p.webp`, root).pathname;
    let vgl, seed;
    const raw = new URL(`tools/vgl/${st.id}.json`, root);
    if (offline && existsSync(raw) && out[st.id]) { vgl = readFileSync(raw, 'utf8'); seed = out[st.id].seed; }
    else if (existsSync(ref)) {
      const r = await bria('/v2/structured_prompt/generate', { images: [b64(ref)], prompt: 'Describe the visual style, medium, lighting, color palette, wardrobe and setting of this image precisely.' });
      vgl = r.structured_prompt; seed = r.seed;
    } else {
      if (!SEED[st.id]) { console.log('no reference and no seed prompt, skipped'); continue; }
      const r = await bria('/v2/image/generate', { prompt: SEED[st.id], aspect_ratio: '3:4' });
      writeFileSync(new URL(`tools/refs/${st.id}.png`, root), await download(r.image_url));
      vgl = r.structured_prompt; seed = r.seed;
    }
    writeFileSync(new URL(`tools/vgl/${st.id}.json`, root), JSON.stringify(JSON.parse(vgl), null, 2));
    out[st.id] = { name: st.name, seed, instruction: recipe(st.id, st.name, JSON.parse(vgl)) };
    console.log('ok');
  } catch (e) { console.log('FAILED', e.message); }
}
writeFileSync(outFile, JSON.stringify(out, null, 2));
console.log('wrote', Object.keys(out).length, 'recipes');
