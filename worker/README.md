# Puzzbuzz API (Cloudflare Worker)

Secure proxy between the static site and Bria. Secrets live only in Cloudflare.

## One-time setup
1. `cd worker && npm install`
2. `npx wrangler login`
3. `npx wrangler r2 bucket create puzzbuzz-images`
4. `npx wrangler r2 bucket lifecycle add puzzbuzz-images expire-30d --expire-days 30`
5. Edit `wrangler.toml` -> `ALLOWED_ORIGINS` (your GitHub Pages origin, e.g. https://USER.github.io)
6. Create a Turnstile widget (Cloudflare dashboard -> Turnstile), hostname = your site host.
   Put the SITE key in `index.html` (`API.siteKey`); the SECRET key goes in step 7.
7. Secrets (you will be prompted to paste each value; nothing is stored in files):
   `npx wrangler secret put BRIA_API_TOKEN`
   `npx wrangler secret put TURNSTILE_SECRET`
   `npx wrangler secret put IP_SALT`   (any long random string)
8. `npx wrangler deploy` -> prints `https://puzzbuzz-api.<you>.workers.dev`
9. In `index.html` set `API.url` to that URL.

## Local test
Copy `.dev.vars.example` to `.dev.vars`, run `npx wrangler dev`, then `npm test`.
