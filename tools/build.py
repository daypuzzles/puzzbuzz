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
SSR = re.compile(r'<!--ssr-->.*?<!--/ssr-->', re.S)
EMPTY = '<!--ssr--><!--/ssr-->'
base = SSR.sub(EMPTY, base, 1)   # base = shell without prerendered content

def ssr_block(inner):
    # crawlable fallback content: the app replaces #app's contents as soon as the script runs
    return '<!--ssr--><div id="ssr" style="max-width:760px;margin:0 auto;padding:88px 20px 40px;font-family:Nunito,system-ui,sans-serif;color:#1B1B3A;line-height:1.6">' + inner + '</div><!--/ssr-->'
def slash(p): return p if p.endswith('/') else p + '/'   # GitHub Pages serves every route as a folder, so the real URL ends with /
def e_(t): return t.replace('&', '&amp;').replace('<', '&lt;')

def page(path, title, desc, robots=None, body=''):
    h = SSR.sub(lambda m: ssr_block(body) if body else EMPTY, base, 1)
    url = SITE + slash(path)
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

style_names = {}
for sid in styles:
    nm_ = re.search(r"id:'%s',\s*group:'[a-z]+',\s*name:'([^']+)'" % sid, src)
    style_names[sid] = nm_.group(1) if nm_ else sid
style_links = '<ul>' + ''.join(f'<li><a href="/style/{i}">{e_(n)} jigsaw puzzle</a></li>' for i, n in style_names.items()) + '</ul>'
HOME_BODY = '''<h1>Custom Photo Jigsaw Puzzles Made From Your Photos</h1>
<p>DreamyPuzzles turns any photo, memory or idea into a real jigsaw puzzle. Upload a photo (or describe an idea), preview your puzzle designs for free, and order only the puzzles you love. Every puzzle is printed just for you.</p>
<h2>How it works</h2>
<ol><li>Upload a photo, or describe your idea.</li><li>Pick a style and preview your puzzle design for free.</li><li>Choose a size and order the puzzle you love.</li></ol>
<h2>Puzzle sizes</h2>
<p>Choose from a 30-piece kids&#39; chunky puzzle (ages 3 and up), classic 120 and 500-piece puzzles, and a premium range from 110 to 1,014 pieces. Some sizes are also available in a collectible tin, and every style can be made in portrait or landscape.</p>
<h2>Popular styles</h2>''' + style_links + '''
<p><a href="/create">Create your puzzle</a> · <a href="/create-family">Family puzzles</a> · <a href="/guides/">Puzzle guides</a> · <a href="/support">Support</a></p>
<h2>Frequently asked questions</h2>
<h3>Is the preview really free?</h3><p>Yes. Upload a photo and see your puzzle designs for free. You only pay if you order.</p>
<h3>How do I choose which puzzle gets printed?</h3><p>Open any preview, pick a size, and add it to your cart. Nothing is printed until you check out.</p>
<h3>Are all sizes available for every style?</h3><p>Yes. Every style can be made in each piece count and in portrait or landscape.</p>'''
def generic_body(m, extra=''):
    t = re.sub(r'\s*\|\s*DreamyPuzzles\s*$', '', m['t'])
    return f'<h1>{t}</h1><p>{m["d"]}</p>{extra}<p><a href="/">DreamyPuzzles home</a> · <a href="/create">Create your puzzle</a></p>'
HOME_BLOCK = ssr_block(HOME_BODY)
open(os.path.join(ROOT, 'index.html'), 'w').write(SSR.sub(lambda m: HOME_BLOCK, base, 1))
public = []
for path, m in meta.items():
    if path != '/':
        extra = style_links if path in ('/create', '/create-family') else ''
        page(path, m['t'].replace('&', '&amp;'), m['d'].replace('&', '&amp;'), body=generic_body(m, extra))
    public.append(path)
for sid in styles:
    name = re.search(r"id:'%s',\s*group:'[a-z]+',\s*name:'([^']+)'" % sid, src)
    nm = name.group(1) if name else sid
    page('/style/' + sid, f'{nm} Custom Jigsaw Puzzle | DreamyPuzzles', f'Create a custom {nm} jigsaw puzzle from your photo. Preview it free, then order the puzzle you love.', body=f'<h1>{e_(nm)} Custom Jigsaw Puzzle</h1><p>Create a custom {e_(nm)} jigsaw puzzle from your photo. Preview it free, then order the puzzle you love.</p><p><a href="/create">Create your puzzle</a> · <a href="/">DreamyPuzzles home</a></p>')
    public.append('/style/' + sid)
# standalone SEO/GEO guide pages (not linked from the app; sitemap only)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import guides
guide_paths = guides.build(ROOT, SITE, LAUNCH)
public += guide_paths
# app shell for every other path (private pages, editor ids, unknown URLs) – always noindex
open(os.path.join(ROOT, '404.html'), 'w').write(re.sub(r'<meta name="robots" content="[^"]*">', '<meta name="robots" content="noindex, nofollow">', base, 1))
sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + ''.join(f'  <url><loc>{SITE}{slash(p)}</loc></url>\n' for p in public) + '</urlset>\n'
open(os.path.join(ROOT, 'sitemap.xml'), 'w').write(sitemap)
# search/citation bots (OAI-SearchBot, ChatGPT-User, PerplexityBot, ClaudeBot) are allowed on purpose for GEO; training bots stay blocked
AI_BOTS = ['GPTBot','anthropic-ai','Claude-Web','CCBot','Google-Extended','Bytespider','Amazonbot','Applebot-Extended','FacebookBot','meta-externalagent','cohere-ai','Diffbot','ImagesiftBot','omgili']
ai_block = ''.join(f'User-agent: {b}\nDisallow: /\n\n' for b in AI_BOTS)
robots = (ai_block + f'User-agent: *\nAllow: /\nDisallow: /my-puzzles\nDisallow: /editor/\n\nSitemap: {SITE}/sitemap.xml\n' if LAUNCH else 'User-agent: *\nDisallow: /\n')
open(os.path.join(ROOT, 'robots.txt'), 'w').write(robots)
print(('LAUNCH' if LAUNCH else 'PRELAUNCH'), 'build:', len(public), 'public routes; styles:', len(styles))
