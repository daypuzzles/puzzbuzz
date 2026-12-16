#!/usr/bin/env python3
"""Static SEO / GEO guide pages (not linked from the app; listed in sitemap.xml only).

Called from build.py:  guides.build(ROOT, SITE, LAUNCH) -> list of public paths.
Content lives in guides_a.py / guides_b.py / guides_c.py (each exports ARTICLES).
Every page is a standalone, server-rendered HTML file: no JS needed to read it.
"""
import html, json, os, re, shutil

PUBLISHED = '2026-12-12'
DATE_LABEL = '2026–2027'
BRAND = 'DreamyPuzzles'
MARK_D = ("M14 14H26C26 14 24 10 26 7C28 3 36 3 38 7C40 10 38 14 38 14H50V26C50 26 54 24 57 26C61 28 61 36 57 38"
          "C54 40 50 38 50 38V50H38C38 50 40 46 38 43C36 39 28 39 26 43C24 46 26 50 26 50H14V38C14 38 18 40 21 38"
          "C25 36 25 28 21 26C18 24 14 26 14 26Z")
MARK = f'<svg width="30" height="30" viewBox="0 0 64 64" aria-hidden="true"><path d="{MARK_D}" fill="#FFB703" stroke="#1B1B3A" stroke-width="3" stroke-linejoin="round"/></svg>'

# id -> (display name, group). Images: /assets/<id>-l.webp
STYLES = {
    'fam': 'Classic Family Portrait', 'hero': 'Superhero Family', 'story': 'Sunset Picnic Family', 'golden': 'Golden Hour Family',
    'explore': 'Little Explorer', 'balloon': 'Birthday Balloons', 'dino': 'Dino Adventure', 'pirate': 'Pirate Adventure',
    'royal': 'Royal Portrait', 'whisk': 'Pastel Whiskers', 'cozy': 'Cozy Close-Up', 'bathtub': 'Bubble Bath Pup',
    'santapaws': 'Santa Paws', 'xfam': 'Cozy Christmas Family', 'reindeer': 'Reindeer Kitty', 'tree': 'Christmas Morning',
}

# call-to-action presets: key -> (headline, text, button label, href)
CTAS = {
    'create': ('Ready to turn your photo into a puzzle?', 'Upload a photo and see your puzzle designs for free. You only pay if you decide to order.', 'Create my puzzle', '/create'),
    'family': ('Make a puzzle from your family photos', 'Pick a style, preview it free, and order only the puzzle you love.', 'Create a family puzzle', '/create-family'),
    'home': ('See how DreamyPuzzles works', 'Free preview, and a puzzle printed just for you from your own photo.', 'Explore DreamyPuzzles', '/'),
    'kids': ('A puzzle made for small hands', 'Our kids’ chunky puzzle has 30 extra-large, thick pieces and is made for ages 3 and up.', 'Design a kids’ puzzle', '/create'),
    'xmas': ('Christmas puzzles, made from your photos', 'Cozy Christmas styles for families and pets. Preview free, then order the one you love.', 'See Christmas styles', '/create'),
    'pets': ('Turn your pet into a puzzle', 'Upload a photo of your dog, cat or any pet and preview the designs free.', 'Create a pet puzzle', '/create'),
}


def e(s):
    return html.escape(s, quote=True)


CSS = """
@font-face{font-family:Fredoka;font-weight:500 700;font-display:swap;src:url(/assets/fonts/fredoka-X7n64b87HvSq.woff2) format('woff2')}
@font-face{font-family:Nunito;font-weight:400 900;font-display:swap;src:url(/assets/fonts/nunito-XRXV3I6Li01B.woff2) format('woff2')}
*{box-sizing:border-box}html{scroll-behavior:smooth}
body{margin:0;background:#FFF6E5;color:#1B1B3A;font:17px/1.7 Nunito,ui-rounded,system-ui,sans-serif;-webkit-text-size-adjust:100%}
a{color:#3A3F99;text-underline-offset:3px}a:hover{color:#2A2D73}
h1,h2,h3{font-family:Fredoka,Nunito,ui-rounded,sans-serif;line-height:1.2;margin:0}
.top{position:sticky;top:0;z-index:20;background:#FFF6E5;border-bottom:3px solid #1B1B3A}
.top .in{max-width:1080px;margin:0 auto;padding:10px 20px;display:flex;align-items:center;justify-content:space-between;gap:12px}
.logo{display:flex;align-items:center;gap:8px;font:700 22px Fredoka,sans-serif;color:#1B1B3A;text-decoration:none}
.btn{display:inline-block;background:#FFB703;color:#1B1B3A;font:700 16px Fredoka,Nunito,sans-serif;text-decoration:none;padding:11px 22px;border:3px solid #1B1B3A;border-radius:14px;box-shadow:4px 4px 0 #1B1B3A;transition:transform .12s,box-shadow .12s;text-align:center}
.btn:hover{color:#1B1B3A;transform:translate(2px,2px);box-shadow:2px 2px 0 #1B1B3A}
.btn.sm{padding:8px 16px;font-size:15px;box-shadow:3px 3px 0 #1B1B3A}
.wrap{max-width:1080px;margin:0 auto;padding:0 20px}
.crumbs{font-size:14px;padding:18px 0 0;opacity:.8}.crumbs a{color:inherit}
.hero{padding:14px 0 6px}
.cat{display:inline-block;background:#B8A1FF;border:2px solid #1B1B3A;border-radius:999px;padding:2px 12px;font-size:13px;font-weight:800;text-transform:uppercase;letter-spacing:.06em}
h1{font-size:clamp(30px,5vw,48px);margin:12px 0 10px;font-weight:700}
.meta{font-size:14px;opacity:.75;margin:0 0 16px}
.lead{font-size:19px;margin:0 0 20px;max-width:760px}
.layout{display:grid;grid-template-columns:minmax(0,1fr) 270px;gap:36px;align-items:start;padding-bottom:30px}
@media(max-width:900px){.layout{grid-template-columns:1fr}.side{order:-1}}
.card{background:#fff;border:3px solid #1B1B3A;border-radius:18px;box-shadow:5px 5px 0 #1B1B3A;padding:18px 20px}
.key{background:#FFEFD0;margin:0 0 24px}.key h2{font-size:20px;margin-bottom:8px}.key ul{margin:0;padding-left:20px}.key li{margin:4px 0}
.toc{position:sticky;top:78px;padding:16px 18px}.toc h2{font-size:16px;margin-bottom:8px}.toc ol{margin:0;padding-left:18px;font-size:15px;line-height:1.45}.toc li{margin:5px 0}
.toc .btn{display:block;margin-top:14px}
article h2{font-size:clamp(24px,3.4vw,32px);margin:38px 0 10px;scroll-margin-top:80px}
article h3{font-size:21px;margin:22px 0 6px}
article p{margin:0 0 15px}article ul,article ol{margin:0 0 16px;padding-left:24px}article li{margin:5px 0}
.tablew{overflow-x:auto;margin:0 0 20px}
table{border-collapse:collapse;width:100%;font-size:15.5px;background:#fff;border:3px solid #1B1B3A}
th,td{border:2px solid #1B1B3A;padding:9px 12px;text-align:left;vertical-align:top}th{background:#FFB703;font-family:Fredoka,sans-serif}
.cta{background:#1B1B3A;color:#FFF6E5;border-radius:20px;padding:26px 24px;margin:34px 0;display:flex;gap:18px;align-items:center;justify-content:space-between;flex-wrap:wrap;border:3px solid #1B1B3A;box-shadow:5px 5px 0 #FFB703}
.cta h2,.cta h3{margin:0 0 4px;font-size:24px;color:#FFB703}.cta p{margin:0;max-width:520px}
.gal{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:14px;margin:6px 0 22px}
.gal a{display:block;text-decoration:none;color:#1B1B3A;background:#fff;border:3px solid #1B1B3A;border-radius:14px;overflow:hidden;box-shadow:3px 3px 0 #1B1B3A;font:600 14px/1.3 Fredoka,sans-serif}
.gal img{display:block;width:100%;aspect-ratio:4/3;object-fit:cover;background:#F7EBD3}.gal span{display:block;padding:8px 10px}
.faq details{background:#fff;border:3px solid #1B1B3A;border-radius:14px;padding:0 16px;margin:0 0 12px;box-shadow:3px 3px 0 #1B1B3A}
.faq summary{cursor:pointer;font:600 18px Fredoka,Nunito,sans-serif;padding:14px 0;list-style-position:outside}
.faq details p{margin:0 0 14px}
.rel{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:14px}
.rel a{display:block;text-decoration:none;color:#1B1B3A;background:#fff;border:3px solid #1B1B3A;border-radius:14px;padding:14px 16px;box-shadow:3px 3px 0 #1B1B3A}
.rel a b{display:block;font:600 18px/1.25 Fredoka,sans-serif;margin-bottom:4px}.rel a small{font-size:14px;opacity:.8;line-height:1.4;display:block}
.hub{display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:18px;margin:10px 0 40px}
.hub a{display:block;text-decoration:none;color:#1B1B3A;background:#fff;border:3px solid #1B1B3A;border-radius:18px;padding:18px 20px;box-shadow:5px 5px 0 #1B1B3A}
.hub a:hover{transform:translate(2px,2px);box-shadow:3px 3px 0 #1B1B3A}.hub b{display:block;font:600 21px/1.25 Fredoka,sans-serif;margin:8px 0 6px}.hub small{font-size:15px;line-height:1.5;display:block}
footer{border-top:3px solid #1B1B3A;margin-top:30px;padding:18px 20px;font-size:14px}
footer .in{max-width:1080px;margin:0 auto;display:flex;flex-wrap:wrap;gap:8px 22px;align-items:center;justify-content:space-between}
footer nav{display:flex;flex-wrap:wrap;gap:4px 18px;font-weight:700}footer a{color:#1B1B3A}
.cc{position:fixed;left:0;right:0;bottom:0;z-index:50;margin:12px;max-width:640px;background:#fff;border:3px solid #1B1B3A;border-radius:14px;box-shadow:5px 5px 0 #1B1B3A;padding:14px 16px;font-size:15px;line-height:1.5}.cc p{margin:0 0 10px}.cc button{font:700 15px Fredoka,Nunito,sans-serif;border:3px solid #1B1B3A;border-radius:10px;padding:8px 16px;margin-right:8px;background:#fff;cursor:pointer;color:#1B1B3A}.cc button[data-a="1"]{background:#FFB703}
.note{font-size:14px;opacity:.8;border-top:2px dashed #1B1B3A;padding-top:12px;margin-top:26px}
"""


def head(title, desc, path, site, robots, extra_ld, og_img='/assets/og-image.jpg', og_type='article'):
    url = site + path
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="{robots}">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<link rel="canonical" href="{url}">
<meta name="theme-color" content="#FFF6E5">
<meta property="og:site_name" content="{BRAND}">
<meta property="og:type" content="{og_type}">
<meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{site}{og_img}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{e(title)}">
<meta name="twitter:description" content="{e(desc)}">
<meta name="twitter:image" content="{site}{og_img}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preload" href="/assets/fonts/nunito-XRXV3I6Li01B.woff2" as="font" type="font/woff2" crossorigin>
<script type="application/ld+json">{json.dumps(extra_ld, ensure_ascii=False, separators=(',', ':'))}</script>
<style>{CSS}</style>
</head>
<body>
<header class="top"><div class="in"><a class="logo" href="/">{MARK}<span>{BRAND}</span></a><a class="btn sm" href="/create">Create my puzzle</a></div></header>
"""


CONSENT_JS = r'''<script>
(function(){var K='pz_consent',st=null;try{var r=JSON.parse(localStorage.getItem(K)||'null');if(r&&r.v===1&&Date.now()-r.t<180*864e5)st=r}catch(e){}
if(!st&&navigator.globalPrivacyControl){st={v:1,t:Date.now(),analytics:false,marketing:false,gpc:true};try{localStorage.setItem(K,JSON.stringify(st))}catch(e){}}
function clarity(){(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src='https://www.clarity.ms/tag/'+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y)})(window,document,'clarity','script','zs0wdp9il9');window.clarity('consentv2',{ad_Storage:'denied',analytics_Storage:'granted'})}
function pixel(){!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','1133455666189413');fbq('track','PageView')}
function apply(c){if(c.analytics)clarity();if(c.marketing)pixel()}
var BANNER=false;
if(st){apply(st);return}
if(!BANNER){apply({analytics:true,marketing:true});return}
var b=document.createElement('div');b.setAttribute('role','dialog');b.setAttribute('aria-label','Privacy choices');b.className='cc';
b.innerHTML='<p><b>Your privacy choices.</b> We would like to use analytics (Microsoft Clarity) to see how this site is used and advertising measurement (Meta Pixel) to improve our ads. Both stay off unless you accept. <a href="/cookies">Cookie Policy</a></p><div><button type="button" data-a="0">Reject all</button><button type="button" data-a="1">Accept all</button></div>';
b.addEventListener('click',function(e){var a=e.target.getAttribute&&e.target.getAttribute('data-a');if(a===null)return;var on=a==='1';try{localStorage.setItem(K,JSON.stringify({v:1,t:Date.now(),analytics:on,marketing:on}))}catch(x){}b.remove();if(on)apply({analytics:true,marketing:true})});
document.body.appendChild(b)})();
</script>
'''

FOOT = f"""<footer><div class="in"><span><a href="/" style="font-weight:800">{BRAND}</a> · Custom photo jigsaw puzzles · <a href="mailto:office@dreamypuzzles.com">office@dreamypuzzles.com</a></span>
<nav aria-label="Footer"><a href="/create">Create a puzzle</a><a href="/create-family">Family puzzles</a><a href="/support">Support</a><a href="/terms">Terms</a><a href="/privacy">Privacy</a></nav></div></footer>
""" + CONSENT_JS + "</body></html>\n"


def cta_html(key, h=3):
    t, p, b, href = CTAS[key]
    return f'<aside class="cta"><div><h{h}>{e(t)}</h{h}><p>{e(p)}</p></div><a class="btn" href="{href}">{e(b)}</a></aside>'


def styles_html(ids):
    out = ''.join(f'<a href="/style/{i}"><img src="/assets/{i}-l.webp" alt="{e(STYLES[i])} custom jigsaw puzzle style" width="400" height="300" loading="lazy"><span>{e(STYLES[i])}</span></a>' for i in ids)
    return f'<div class="gal">{out}</div>'


def slugify(s):
    return re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')


def render_article(a, site, robots, by_slug):
    path = f"/guides/{a['slug']}/"
    secs = []   # (id, title)
    body = []
    n_h2 = 0
    for item in a['body']:
        kind = item[0]
        if kind == 'h2':
            n_h2 += 1
            sid = slugify(item[1])
            secs.append((sid, item[1]))
            body.append(f'<h2 id="{sid}">{item[1]}</h2>{item[2]}')
        elif kind == 'cta':
            body.append(cta_html(item[1]))
        elif kind == 'styles':
            body.append(styles_html(item[1]))
    faqs = a.get('faq', [])
    faq_html = ''
    if faqs:
        secs.append(('faq', 'Frequently asked questions'))
        faq_html = '<h2 id="faq">Frequently asked questions</h2><div class="faq">' + ''.join(
            f'<details><summary>{q}</summary><p>{ans}</p></details>' for q, ans in faqs) + '</div>'
    rel = [by_slug[s] for s in a.get('related', []) if s in by_slug]
    rel_html = ''
    if rel:
        rel_html = '<h2 id="more">More puzzle guides</h2><div class="rel">' + ''.join(
            f'<a href="/guides/{r["slug"]}/"><b>{e(r["h1"])}</b><small>{e(r["desc"])}</small></a>' for r in rel) + '</div>'
    key = ''.join(f'<li>{k}</li>' for k in a['key'])
    toc = ''.join(f'<li><a href="#{i}">{t}</a></li>' for i, t in secs)
    plain = lambda s: re.sub(r'<[^>]+>', '', s)
    ld = {'@context': 'https://schema.org', '@graph': [
        {'@type': 'Article', 'headline': a['h1'], 'description': a['desc'], 'datePublished': PUBLISHED, 'dateModified': PUBLISHED,
         'mainEntityOfPage': site + path, 'image': site + '/assets/og-image.jpg', 'inLanguage': 'en-US',
         'author': {'@type': 'Organization', 'name': BRAND, 'url': site + '/'},
         'publisher': {'@type': 'Organization', 'name': BRAND, 'url': site + '/', 'logo': {'@type': 'ImageObject', 'url': site + '/apple-touch-icon.png'}}},
        {'@type': 'BreadcrumbList', 'itemListElement': [
            {'@type': 'ListItem', 'position': 1, 'name': BRAND, 'item': site + '/'},
            {'@type': 'ListItem', 'position': 2, 'name': 'Puzzle guides', 'item': site + '/guides/'},
            {'@type': 'ListItem', 'position': 3, 'name': a['h1'], 'item': site + path}]}]}
    if faqs:
        ld['@graph'].append({'@type': 'FAQPage', 'mainEntity': [
            {'@type': 'Question', 'name': plain(q), 'acceptedAnswer': {'@type': 'Answer', 'text': plain(ans)}} for q, ans in faqs]})
    words = len(plain(' '.join(i[2] if i[0] == 'h2' else '' for i in a['body'])).split())
    mins = max(3, round(words / 220))
    h = head(a['title'], a['desc'], path, site, robots, ld)
    h += f"""<main class="wrap">
<nav class="crumbs" aria-label="Breadcrumb"><a href="/">{BRAND}</a> › <a href="/guides/">Puzzle guides</a> › {e(a['cat'])}</nav>
<div class="hero"><span class="cat">{e(a['cat'])}</span><h1>{e(a['h1'])}</h1>
<p class="meta">By the {BRAND} team · Updated for {DATE_LABEL} · {mins} min read</p>
<p class="lead">{a['lead']}</p></div>
<div class="layout"><article>
<section class="card key" aria-label="Key takeaways"><h2>Quick answer</h2><ul>{key}</ul></section>
{''.join(body)}
{cta_html(a.get('cta', 'create'), 2)}
{faq_html}
{rel_html}
<p class="note">Questions? Email <a href="mailto:office@dreamypuzzles.com">office@dreamypuzzles.com</a>.</p>
</article>
<aside class="side"><div class="card toc"><h2>In this guide</h2><ol>{toc}</ol><a class="btn sm" href="/create">Create my puzzle</a></div></aside></div>
</main>
""" + FOOT
    return path, h


def render_hub(arts, site, robots):
    path = '/guides/'
    title = 'Jigsaw Puzzle Guides, Gift Ideas and Tips | DreamyPuzzles'
    desc = 'Practical guides about custom photo jigsaw puzzles: gift ideas, photo tips, piece-count sizing, kids’ puzzles, solving tips and more.'
    ld = {'@context': 'https://schema.org', '@graph': [
        {'@type': 'CollectionPage', 'name': 'Puzzle guides', 'url': site + path, 'description': desc, 'isPartOf': {'@id': site + '/#site'}},
        {'@type': 'ItemList', 'itemListElement': [{'@type': 'ListItem', 'position': i + 1, 'url': f"{site}/guides/{a['slug']}/", 'name': a['h1']} for i, a in enumerate(arts)]}]}
    cats = []
    for a in arts:
        if a['cat'] not in cats:
            cats.append(a['cat'])
    sections = ''
    for c in cats:
        sections += f'<h2 style="font-size:28px;margin:30px 0 12px">{e(c)}</h2><div class="hub">' + ''.join(
            f'<a href="/guides/{a["slug"]}/"><span class="cat">{e(a["cat"])}</span><b>{e(a["h1"])}</b><small>{e(a["desc"])}</small></a>' for a in arts if a['cat'] == c) + '</div>'
    h = head(title, desc, path, site, robots, ld, og_type='website')
    h += f"""<main class="wrap">
<nav class="crumbs" aria-label="Breadcrumb"><a href="/">{BRAND}</a> › Puzzle guides</nav>
<div class="hero"><h1>Jigsaw puzzle guides</h1><p class="lead">Gift ideas, photo tips, size guides and solving advice for custom photo jigsaw puzzles, written by the {BRAND} team.</p></div>
{sections}
{cta_html('create', 2)}
</main>
""" + FOOT
    return path, h


def build(root, site, launch):
    import importlib, sys
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    arts = []
    for m in ('guides_a', 'guides_b', 'guides_c'):
        try:
            arts += importlib.import_module(m).ARTICLES
        except ModuleNotFoundError:
            pass
    robots = 'index, follow, max-image-preview:large' if launch else 'noindex, nofollow'
    by_slug = {a['slug']: a for a in arts}
    seen = set()
    for a in arts:
        assert a['slug'] not in seen, a['slug']
        seen.add(a['slug'])
        for r in a.get('related', []):
            assert r in by_slug, f"{a['slug']} -> unknown related {r}"
    gdir = os.path.join(root, 'guides')
    if os.path.isdir(gdir):
        shutil.rmtree(gdir)
    paths = []
    for p, h in [render_hub(arts, site, robots)] + [render_article(a, site, robots, by_slug) for a in arts]:
        out = os.path.join(root, p.strip('/'), 'index.html')
        os.makedirs(os.path.dirname(out), exist_ok=True)
        open(out, 'w').write(h)
        paths.append(p)
    return paths
