// Telegram notifications to the shop owner. Messages never contain customer names, addresses or emails.
// Needs secrets TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID; silently does nothing when they are not set.
export async function notify(env, text) {
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return false;
  try {
    const r = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text: String(text).slice(0, 3500), disable_web_page_preview: true }),
      signal: AbortSignal.timeout(5000),
    });
    return r.ok;
  } catch (e) { console.error('notify failed', e && e.message); return false; }
}
