#!/bin/bash
# One-shot: create CODE_SECRET (signs single-use special codes), save it as a Worker secret and in the macOS Keychain.
# The secret is never printed. Run once, then `npx wrangler deploy` is NOT needed (secrets apply immediately).
set -e
cd "$(dirname "$0")/../worker"
T=$(openssl rand -hex 32)
printf %s "$T" | npx wrangler secret put CODE_SECRET >/dev/null
echo "1/2 Worker secret CODE_SECRET saved"
security add-generic-password -U -a "$USER" -s dreamypuzzles-code-secret -w "$T"
echo "2/2 copy kept in macOS Keychain (service: dreamypuzzles-code-secret)"
