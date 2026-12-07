#!/bin/zsh
# Checks a Telegram bot token and prints the chat id(s). The token is typed hidden and never printed or saved.
read -s "T?Paste bot token and press Enter: "
echo
curl -s "https://api.telegram.org/bot$T/getMe" | python3 -c "import sys,json; d=json.load(sys.stdin); print('bot ok:', d['result']['username']) if d.get('ok') else print('TOKEN INVALID:', d.get('error_code'), d.get('description'))"
curl -s "https://api.telegram.org/bot$T/getUpdates" | python3 -c "import sys,json; d=json.load(sys.stdin); ids={u['message']['chat']['id'] for u in d.get('result',[]) if 'message' in u}; print('chat ids:', ids or 'none yet: open your bot in Telegram, press Start, send hi, then run again')"
curl -s "https://api.telegram.org/bot$T/getWebhookInfo" | python3 -c "import sys,json; r=json.load(sys.stdin).get('result',{}); print('webhook url:', r.get('url') or 'none', '| pending updates:', r.get('pending_update_count'))"
unset T
