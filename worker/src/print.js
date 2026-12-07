// Print-artwork pipeline: crop to the exact print aspect, upscale (Bria, max x4),
// resize to the exact print-area pixels, store in R2. Runs AFTER payment only.
import PRINT from './print_map.json';

const JPEG_Q = 92;
const MAX_INTERP = 1.25; // up to x1.25 plain resampling is not visible in print; above that use Bria

// Smallest Bria factor (2, 3 or 4) that leaves at most MAX_INTERP of plain resampling; fewer megapixels = lower cost.
export function pickFactor(needed) {
  for (const f of [2, 3, 4]) if (needed / f <= MAX_INTERP) return f;
  return 4;
}

export function printSpec(opt, orient) {
  const s = PRINT[opt];
  if (!s) return null;
  const o = s.px[orient] ? orient : Object.keys(s.px)[0];
  return { ...s, orient: o, W: s.px[o][0], H: s.px[o][1], vid: s.vid[o] };
}

const stream = bytes => new Response(bytes).body;

async function transform(env, bytes, opts, q = JPEG_Q) {
  const out = await env.TX.input(stream(bytes)).transform(opts).output({ format: 'image/jpeg', quality: q });
  return await out.response().arrayBuffer();
}

/**
 * @param deps { bria(path,payload,opts)->url, store(bytes,kind)->id, publicUrl(id)->string }
 * @returns { id, W, H, srcW, srcH, cropW, cropH, factor, orient, vid, ms }
 */
export async function makePrintArtwork(env, deps, { bytes, opt, orient }) {
  const t0 = Date.now();
  const spec = printSpec(opt, orient);
  if (!spec) throw new Error('unknown option');
  const { W, H } = spec;

  const info = await env.TX.info(stream(bytes));
  const sw = info.width, sh = info.height;
  if (!sw || !sh) throw new Error('unreadable image');

  // Largest region of the source with the print aspect ratio.
  let cw, ch;
  if (sw / sh > W / H) { ch = sh; cw = Math.round(sh * W / H); } else { cw = sw; ch = Math.round(sw * H / W); }

  // Crop only (no resampling): cover to the crop size, centred on the subject.
  let cur = await transform(env, bytes, { width: cw, height: ch, fit: 'cover', gravity: 'auto' }, 95);

  // Upscale with Bria only as much as needed, never more than x4.
  const needed = W / cw;
  let factor = 1;
  if (needed > MAX_INTERP) {
    factor = pickFactor(needed);
    const tmp = await deps.store(cur, 'print-src');
    const url = await deps.bria('/v2/image/upscale/exact', { image: deps.publicUrl(tmp), upscale_factor: factor, output_type: 'jpeg' }, { sync: false, timeoutMs: 170000 });
    const r = await fetch(url, { signal: AbortSignal.timeout(60000) });
    if (!r.ok) throw new Error('upscale fetch failed');
    cur = await r.arrayBuffer();
  }

  // Final exact-size render (small interpolation if x4 was not enough, or a downscale).
  const fin = await transform(env, cur, { width: W, height: H, fit: 'cover' }, JPEG_Q);
  const id = await deps.store(fin, 'print');
  return { id, W, H, srcW: sw, srcH: sh, cropW: cw, cropH: ch, factor, interp: Math.max(1, +(W / (cw * factor)).toFixed(2)), orient: spec.orient, vid: spec.vid, bp: spec.bp, prov: spec.prov, bytes: fin.byteLength, ms: Date.now() - t0 };
}
