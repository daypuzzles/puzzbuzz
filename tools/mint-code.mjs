// Mint single-use special codes (the cart total drops to $1.00). Usage: node tools/mint-code.mjs [count]
// Needs the secret created by tools/code-setup.sh (read from the macOS Keychain, never printed).
import { execSync } from 'node:child_process';
const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const secret = execSync('security find-generic-password -a "$USER" -s dreamypuzzles-code-secret -w', { encoding: 'utf8' }).trim();
async function sig(id) { // must match codeSig() in worker/src/index.js
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode('code:' + id)));
  return [...mac.slice(0, 8)].map(b => ALPHA[b % ALPHA.length]).join('');
}
const n = Math.min(50, Math.max(1, Number(process.argv[2]) || 1));
for (let i = 0; i < n; i++) {
  const id = [...crypto.getRandomValues(new Uint8Array(6))].map(b => ALPHA[b % ALPHA.length]).join('');
  console.log(id + '-' + await sig(id));
}
