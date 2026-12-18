import { readFileSync, writeFileSync } from 'node:fs';
import { bria, download } from './bria.mjs';
const root = new URL('../', import.meta.url).pathname, out = root + 'tools/out/ab6/';
const rec = JSON.parse(readFileSync(root + 'worker/src/style_recipes.json', 'utf8')), fx = JSON.parse(readFileSync(root + 'tools/fixes.json', 'utf8'));
const jobs = [['royalkids','kids.jpg','rk2',fx.royalkids.instruction,11],['royalkids','kids.jpg','rk2',fx.royalkids.instruction,22],
 ['royalfam','fam2.jpg','fam2-old',rec.royalfam.instruction,rec.royalfam.seed],['royalfam','fam2.jpg','fam2-new',fx.royalfam.instruction,rec.royalfam.seed],
 ['royalfam','manboy.jpg','mb-old',rec.royalfam.instruction,rec.royalfam.seed],['royalfam','manboy.jpg','mb-new',fx.royalfam.instruction,rec.royalfam.seed]];
await Promise.all(jobs.map(async ([id,src,tag,ins,seed])=>{try{const img=readFileSync(out+src).toString('base64');writeFileSync(`${out}${tag}-${seed}.jpg`,await download((await bria('/v2/image/edit',{images:[img],instruction:ins,seed})).image_url));console.log('done',tag,seed)}catch(e){console.log(tag,'ERR',String(e).slice(0,120))}}));
