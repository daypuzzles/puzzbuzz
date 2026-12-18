// Test recipe fixes for 3 looks on Bria (old vs new instruction). Output tools/out/ab6/
import { readFileSync, writeFileSync } from 'node:fs';
import { bria, download } from './bria.mjs';
const root = new URL('../', import.meta.url).pathname, out = root + 'tools/out/ab6/';
const rec = JSON.parse(readFileSync(root + 'worker/src/style_recipes.json', 'utf8'));
const fixes = JSON.parse(readFileSync(root + 'tools/fixes.json', 'utf8'));
const jobs = [];
for (const [id, f] of Object.entries(fixes)) for (const seed of [rec[id].seed, 11, 22]) { jobs.push({ id, seed, v: 'new', ins: f.instruction, src: f.src }); if (seed === rec[id].seed) jobs.push({ id, seed, v: 'old', ins: rec[id].instruction, src: f.src }); }
async function run(j) {
  const img = readFileSync(out + j.src).toString('base64');
  try { writeFileSync(`${out}${j.id}-${j.v}-${j.seed}.jpg`, await download((await bria('/v2/image/edit', { images: [img], instruction: j.ins, seed: j.seed })).image_url)); console.log('done', j.id, j.v, j.seed); } catch (e) { console.log(j.id, j.v, 'ERR', String(e).slice(0, 150)); }
}
const Q = [...jobs]; await Promise.all(Array.from({ length: 4 }, async () => { while (Q.length) await run(Q.shift()); }));
