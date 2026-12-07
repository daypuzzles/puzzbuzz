// Dry run: Bria upscaling quality/size check. node tools/test_upscale.mjs <image> <2|3|4> [outName]
import { writeFileSync } from 'node:fs';
import { token, b64, download } from './bria.mjs';
const [, , file, inc = '4', name = 'up'] = process.argv;
const B = 'https://engine.prod.bria-api.com', H = { api_token: token(), 'content-type': 'application/json' };
const t0 = Date.now();
const s = await fetch(B + '/v2/image/upscale/exact', { method: 'POST', headers: H, body: JSON.stringify({ image: b64(file), upscale_factor: Number(inc), output_type: 'jpeg', sync: false }) });
const sj = await s.json(); if (s.status >= 400) throw new Error(JSON.stringify(sj).slice(0, 300));
for (let i = 0; i < 60; i++) {
  await new Promise(r => setTimeout(r, 3000));
  const j = await (await fetch(sj.status_url, { headers: H })).json();
  if (j.result) { const buf = await download(j.result.image_url); writeFileSync(new URL(`./out/${name}.jpg`, import.meta.url), buf); console.log('ok', Math.round((Date.now() - t0) / 1000) + 's', buf.length + ' bytes'); process.exit(0); }
  if (['ERROR', 'FAILED'].includes(String(j.status).toUpperCase())) throw new Error(JSON.stringify(j).slice(0, 300));
  if (i % 5 === 4) console.log('waiting', j.status);
}
throw new Error('timeout');
