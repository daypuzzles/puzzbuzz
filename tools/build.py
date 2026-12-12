#!/usr/bin/env python3
"""Static prerender for GitHub Pages.
 - writes one real index.html per public route (200 status, own title/description/canonical)
 - writes 404.html (the same app shell) so deep links such as /editor/<id> still load
 - writes sitemap.xml and robots.txt
Usage: python3 tools/build.py            (pre-launch: everything noindex, robots blocks crawlers)
       python3 tools/build.py --launch   (index public pages, publish sitemap)"""
import json, os, re, sys, shutil
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LAUNCH = '--launch' in sys.argv
SITE = 'https://dreamypuzzles.com'
src = open(os.path.join(ROOT, 'index.html')).read()
meta = json.loads(re.search(r'const ROUTE_META=(\{.*?\});', src).group(1))
styles = re.findall(r"id:'([a-z0-9]+)',\s*group:", src)
if not styles: styles = re.findall(r"\{id:'([a-z0-9]+)'", src.split('const STYLES')[1].split(']')[0])
base = re.sub(r'<meta name="robots" content="[^"]*">', f'<meta name="robots" content="{"index, follow" if LAUNCH else "noindex, nofollow"}">', src)
open(os.path.join(ROOT, 'index.html'), 'w').write(base)

def page(path, title, desc, robots=None):
    h = base
    url = SITE + path
    h = re.sub(r'<title>.*?</title>', f'<title>{title}</title>', h, 1)
    h = re.sub(r'(<meta name="description" content=")[^"]*', r'\g<1>' + desc, h, 1)
    h = re.sub(r'(<link rel="canonical" href=")[^"]*', r'\g<1>' + url, h, 1)
    h = re.sub(r'(<meta property="og:title" content=")[^"]*', r'\g<1>' + title, h, 1)
    h = re.sub(r'(<meta property="og:description" content=")[^"]*', r'\g<1>' + desc, h, 1)
    h = re.sub(r'(<meta property="og:url" content=")[^"]*', r'\g<1>' + url, h, 1)
    h = re.sub(r'(<meta name="twitter:title" content=")[^"]*', r'\g<1>' + title, h, 1)
    h = re.sub(r'(<meta name="twitter:description" content=")[^"]*', r'\g<1>' + desc, h, 1)
    if robots: h = re.sub(r'<meta name="robots" content="[^"]*">', f'<meta name="robots" content="{robots}">', h, 1)
    out = os.path.join(ROOT, path.strip('/'), 'index.html') if path != '/' else os.path.join(ROOT, 'index.html')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    if path != '/': open(out, 'w').write(h)

public = []
for path, m in meta.items():
    if path != '/': page(path, m['t'].replace('&', '&amp;'), m['d'].replace('&', '&amp;'))
    public.append(path)
for sid in styles:
    name = re.search(r"id:'%s',\s*group:'[a-z]+',\s*name:'([^']+)'" % sid, src)
    nm = name.group(1) if name else sid
    page('/style/' + sid, f'{nm} Custom Jigsaw Puzzle | DreamyPuzzles', f'Create a custom {nm} jigsaw puzzle from your photo. Preview it free, then order the puzzle you love.')
    public.append('/style/' + sid)
# standalone SEO/GEO guide pages (not linked from the app; sitemap only)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import guides
guide_paths = guides.build(ROOT, SITE, LAUNCH)
public += guide_paths
# app shell for every other path (private pages, editor ids, unknown URLs) – always noindex
open(os.path.join(ROOT, '404.html'), 'w').write(re.sub(r'<meta name="robots" content="[^"]*">', '<meta name="robots" content="noindex, nofollow">', base, 1))
sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + ''.join(f'  <url><loc>{SITE}{p if p != "/" else "/"}</loc></url>\n' for p in public) + '</urlset>\n'
open(os.path.join(ROOT, 'sitemap.xml'), 'w').write(sitemap)
# search/citation bots (OAI-SearchBot, ChatGPT-User, PerplexityBot, ClaudeBot) are allowed on purpose for GEO; training bots stay blocked
AI_BOTS = ['GPTBot','anthropic-ai','Claude-Web','CCBot','Google-Extended','Bytespider','Amazonbot','Applebot-Extended','FacebookBot','meta-externalagent','cohere-ai','Diffbot','ImagesiftBot','omgili']
ai_block = ''.join(f'User-agent: {b}\nDisallow: /\n\n' for b in AI_BOTS)
robots = (ai_block + f'User-agent: *\nAllow: /\nDisallow: /my-puzzles\nDisallow: /editor/\n\nSitemap: {SITE}/sitemap.xml\n' if LAUNCH else 'User-agent: *\nDisallow: /\n')
open(os.path.join(ROOT, 'robots.txt'), 'w').write(robots)
print(('LAUNCH' if LAUNCH else 'PRELAUNCH'), 'build:', len(public), 'public routes; styles:', len(styles))
