import { readFileSync, writeFileSync } from 'node:fs';
import { bria, download } from './bria.mjs';
const root = new URL('../', import.meta.url).pathname, out = root + 'tools/out/ab6/';
const fx = JSON.parse(readFileSync(root + 'tools/fixes.json', 'utf8')), rec = JSON.parse(readFileSync(root + 'worker/src/style_recipes.json', 'utf8'));
const jobs = [['royalfam','fam-l.jpg'],['nyfire','fam-l.jpg'],['royalkids','kids-l.jpg']];
await Promise.all(jobs.map(async ([id,src])=>{try{writeFileSync(`${out}${id}-L.jpg`,await download((await bria('/v2/image/edit',{images:[readFileSync(out+src).toString('base64')],instruction:fx[id].instruction,seed:rec[id].seed})).image_url));console.log('done',id)}catch(e){console.log(id,'ERR',String(e).slice(0,150))}}));
