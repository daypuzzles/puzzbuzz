// Print-artwork pipeline: crop to the exact print aspect, upscale (Bria, max x4),
// resize to the exact print-area pixels, store in R2. Runs AFTER payment only.
import PRINT from './print_map.json';

const JPEG_Q = 92;
const MAX_INTERP = 1.25; // up to x1.25 plain resampling is not visible in print; above that use Bria

// Smallest factor from `list` that leaves at most MAX_INTERP of plain resampling; fewer megapixels = lower cost.
export function pickFactor(needed, list = [2, 3, 4]) {
  for (const f of list) if (needed / f <= MAX_INTERP) return f;
  return list[list.length - 1];
}

// Which Bria model. Photoreal AI results -> Increase Resolution (x2/x4, $0.032, sharper, may invent fine detail).
// Drawings/cartoon/pop-art and anything the customer uploaded themselves -> Upscale Exact (x2/x3/x4, $0.064,
// faithful: no invented faces/teeth, clean line art). Tested on 51 samples, see tools/out/upscaler-compare2.
export const DRAWING_STYLES = new Set(['cartoon', 'popart', 'rainbow', 'sketch', 'snowkid']);
export function modelFor(kind) { return kind === 'photo' ? 'increase' : 'exact'; }
const INC_MAX_AREA = 8192 * 8192;

export function printSpec(opt, orient) {
  const s = PRINT[opt];
  if (!s) return null;
  const o = s.px[orient] ? orient : Object.keys(s.px)[0];
  return { ...s, orient: o, W: s.px[o][0], H: s.px[o][1], vid: s.vid[o] };
}

const stream = bytes => new Response(bytes).body;

// The Images binding sometimes drops its connection (IMAGES_TRANSFORM_ERROR 9502 / "Network connection lost"). Retry those with a short
// back-off and log what failed, so one flaky call does not fail a paid order.
const TX_RETRY = /IMAGES_TRANSFORM_ERROR|Network connection lost|binding|connection/i;
export async function txRetry(label, bytes, fn, { tries = 4, wait = ms => new Promise(r => setTimeout(r, ms)) } = {}) {
  let last;
  for (let i = 1; i <= tries; i++) {
    try { return await fn(); }
    catch (e) {
      last = e;
      console.log(JSON.stringify({ evt: 'tx_fail', label, attempt: i, tries, bytes: bytes && bytes.byteLength, msg: String(e && e.message).slice(0, 160) }));
      if (!TX_RETRY.test(String(e && e.message)) || i === tries) throw e;
      await wait(800 * 2 ** (i - 1));
    }
  }
  throw last;
}

async function transform(env, bytes, opts, q = JPEG_Q, label = 'transform') {
  return txRetry(label, bytes, async () => {
    const out = await env.TX.input(stream(bytes)).transform(opts).output({ format: 'image/jpeg', quality: q });
    return await out.response().arrayBuffer();
  });
}

/**
 * @param deps { bria(path,payload,opts)->url, store(bytes,kind)->id, publicUrl(id)->string }
 * @returns { id, W, H, srcW, srcH, cropW, cropH, factor, orient, vid, ms }
 */
export async function makePrintArtwork(env, deps, { bytes, opt, orient, kind = 'upload', pos }) {
  const t0 = Date.now();
  const spec = printSpec(opt, orient);
  if (!spec) throw new Error('unknown option');
  const { W, H } = spec;

  const info = await txRetry('info', bytes, () => env.TX.info(stream(bytes)));
  const sw = info.width, sh = info.height;
  if (!sw || !sh) throw new Error('unreadable image');

  // Largest region of the source with the print aspect ratio.
  let cw, ch;
  if (sw / sh > W / H) { ch = sh; cw = Math.round(sh * W / H); } else { cw = sw; ch = Math.round(sw * H / W); }

  // Crop only (no resampling). With a position from the editor (fx/fy 0-1 inside the spare area, z = zoom) cut exactly that
  // region, as the customer saw it; without one, cover centred on the subject.
  let cur;
  const okPos = pos && [pos.fx, pos.fy, pos.z].every(Number.isFinite);
  if (okPos) {
    const z = Math.min(2, Math.max(1, pos.z)), cw0 = cw, ch0 = ch;
    cw = Math.min(sw, Math.max(1, Math.round(cw / z))); ch = Math.min(sh, Math.max(1, Math.round(ch / z)));
    const left = Math.round((sw - cw) * Math.min(1, Math.max(0, pos.fx))), top = Math.round((sh - ch) * Math.min(1, Math.max(0, pos.fy)));
    try { cur = await transform(env, bytes, { trim: { left, top, right: sw - cw - left, bottom: sh - ch - top } }, 95, 'trim'); }
    catch (e) { console.log(JSON.stringify({ evt: 'trim_fail', msg: String(e && e.message).slice(0, 100) })); cur = null; cw = cw0; ch = ch0; }
  }
  if (!cur) cur = await transform(env, bytes, { width: cw, height: ch, fit: 'cover', gravity: 'auto' }, 95, 'crop');

  // Upscale with Bria only as much as needed, never more than x4.
  const needed = W / cw;
  let factor = 1;
  let model = 'none';
  if (needed > MAX_INTERP) {
    model = modelFor(kind);
    if (model === 'increase') {
      factor = pickFactor(needed, [2, 4]);
      if (cw * factor * ch * factor > INC_MAX_AREA) model = 'exact'; // beyond Increase Resolution's size limit
    }
    if (model === 'exact') factor = pickFactor(needed);
    const tmp = await deps.store(cur, 'print-src');
    const image = deps.publicUrl(tmp);
    const run = m => m === 'increase'
      ? deps.bria('/v2/image/edit/increase_resolution', { image, desired_increase: factor }, { sync: false, timeoutMs: 170000 })
      : deps.bria('/v2/image/upscale/exact', { image, upscale_factor: factor, output_type: 'jpeg' }, { sync: false, timeoutMs: 170000 });
    let url;
    try { url = await run(model); }
    catch (e) { if (model !== 'increase') throw e; model = 'exact'; factor = pickFactor(needed); url = await run('exact'); } // fall back
    const r = await fetch(url, { signal: AbortSignal.timeout(60000) });
    if (!r.ok) throw new Error('upscale fetch failed');
    cur = await r.arrayBuffer();
  }

  // Final exact-size render (small interpolation if x4 was not enough, or a downscale).
  const fin = await transform(env, cur, { width: W, height: H, fit: 'cover' }, JPEG_Q, 'final');
  const id = await deps.store(fin, 'print');
  return { id, model, kind, W, H, srcW: sw, srcH: sh, cropW: cw, cropH: ch, factor, interp: Math.max(1, +(W / (cw * factor)).toFixed(2)), orient: spec.orient, vid: spec.vid, bp: spec.bp, prov: spec.prov, bytes: fin.byteLength, ms: Date.now() - t0 };
}
