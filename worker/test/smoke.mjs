// Smoke test against a running `wrangler dev` (default http://127.0.0.1:8787)
const B = process.env.API || 'http://127.0.0.1:8787', O = 'http://localhost:8000';
let fail = 0;
const t = async (name, fn) => { try { const r = await fn(); console.log(r ? 'PASS' : 'FAIL', name); if (!r) fail++; } catch (e) { console.log('FAIL', name, e.message); fail++; } };
const post = (p, body, origin = O, extra = {}) => fetch(B + p, { method: 'POST', headers: { 'content-type': 'application/json', ...(origin ? { Origin: origin } : {}), ...extra }, body: JSON.stringify(body) });
const tok = 'x'.repeat(20);
await new Promise(r => setTimeout(r, 61000)); // start from a fresh limiter window
await t('health', async () => (await fetch(B + '/health')).status === 200);
await t('preflight allowed origin', async () => { const r = await fetch(B + '/api/generate', { method: 'OPTIONS', headers: { Origin: O } }); return r.status === 204 && r.headers.get('access-control-allow-origin') === O; });
await t('preflight evil origin rejected', async () => (await fetch(B + '/api/generate', { method: 'OPTIONS', headers: { Origin: 'https://evil.example' } })).status === 403);
await t('evil origin POST rejected', async () => (await post('/api/generate', { prompt: 'a cat', turnstile: tok }, 'https://evil.example')).status === 403);
await t('no origin POST rejected', async () => (await post('/api/generate', { prompt: 'a cat', turnstile: tok }, null)).status === 403);
await t('short prompt 400', async () => (await post('/api/generate', { prompt: 'a', turnstile: tok })).status === 400);
await t('blocked prompt 422', async () => (await post('/api/generate', { prompt: 'a naked person', turnstile: tok })).status === 422);
await t('long prompt 400', async () => (await post('/api/generate', { prompt: 'a'.repeat(500), turnstile: tok })).status === 400);
await t('unknown template 400', async () => (await post('/api/edit', { template: 'nope', image: 'data:image/png;base64,AAAA', turnstile: tok })).status === 400);
await t('non-image upload 400', async () => (await post('/api/edit', { template: 'xmas', image: 'data:image/png;base64,QUJDREVGR0hJSktMTU5PUA==', turnstile: tok })).status === 400);
await t('svg upload rejected', async () => (await post('/api/edit', { template: 'xmas', image: 'data:image/svg+xml;base64,AAAA', turnstile: tok })).status === 400);
console.log('(waiting 61s for the per-minute limiter window to reset)');
await new Promise(r => setTimeout(r, 61000));
await t('burst limiter blocks 7th rapid call', async () => { let c=0; for (let i=0;i<8;i++){ const r=await post('/api/generate',{prompt:'a',turnstile:tok}); if(r.status===429)c++; } return c>=1; });
console.log('(waiting 61s again)');
await new Promise(r => setTimeout(r, 61000));
await t('bad image id 400', async () => (await post('/api/upscale', { imageId: '../etc/passwd', turnstile: tok })).status === 400);
await t('oversize body 413', async () => (await post('/api/generate', { prompt: 'a'.repeat(9e6), turnstile: tok })).status === 413);
await t('unknown img 404', async () => (await fetch(B + '/img/' + 'a'.repeat(32))).status === 404);
await t('bad img id 404', async () => (await fetch(B + '/img/..%2f..%2fsecret')).status === 404);
await t('valid request reaches Bria and fails gracefully (no key leak)', async () => {
  const r = await post('/api/generate', { prompt: 'a happy corgi astronaut', turnstile: tok }); const j = await r.json();
  return [422, 502, 503, 504].includes(r.status) && !JSON.stringify(j).includes('invalid-test-key');
});
console.log(fail ? `\n${fail} FAILED` : '\nALL PASSED'); process.exit(fail ? 1 : 0);
