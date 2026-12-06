// Generates REAL preview thumbnails for the Studio "Pick a look" grid, using your Bria token.
// Run locally (token never goes in the repo):
//   BRIA_API_TOKEN=xxxx node tools/gen_looks.mjs path/to/sample-photo.jpg
// Output: assets/looks/<id>.webp. The Studio shows them automatically; gradients are the fallback.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const [, , photo] = process.argv;
if (!process.env.BRIA_API_TOKEN || !photo) { console.error('Usage: BRIA_API_TOKEN=... node tools/gen_looks.mjs photo.jpg'); process.exit(1); }
const src = readFileSync(new URL('../worker/src/index.js', import.meta.url), 'utf8');
const KEEP = /const KEEP = '([^']*)'/.exec(src)[1];
const block = /const TEMPLATES = \{([\s\S]*?)\n\};/.exec(src)[1];
const looks = [...block.matchAll(/^\s*(\w+): KEEP \+ '((?:[^'\\]|\\.)*)'/gm)].map(m => [m[1], KEEP + m[2].replace(/\\'/g, "'")]);
const image = readFileSync(photo).toString('base64');
mkdirSync(new URL('../assets/looks/', import.meta.url), { recursive: true });
const H = { 'content-type': 'application/json', api_token: process.env.BRIA_API_TOKEN };
for (const [id, instruction] of looks) {
  process.stdout.write(id + ' … ');
  let r = await (await fetch('https://engine.prod.bria-api.com/v2/image/edit', { method: 'POST', headers: H, body: JSON.stringify({ images: [image], instruction, sync: true }) })).json();
  for (let i = 0; i < 40 && !r.result?.image_url && r.status_url; i++) { await new Promise(s => setTimeout(s, 2500)); r = await (await fetch(r.status_url, { headers: H })).json(); }
  const url = r.result?.image_url; if (!url) { console.log('failed', JSON.stringify(r).slice(0, 120)); continue; }
  const out = new URL(`../assets/looks/${id}.png`, import.meta.url).pathname;
  writeFileSync(out, Buffer.from(await (await fetch(url)).arrayBuffer()));
  execFileSync('cwebp', ['-q', '80', '-resize', '480', '0', out, '-o', out.replace('.png', '.webp')], { stdio: 'ignore' });
  console.log('ok');
}
