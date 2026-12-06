#!/usr/bin/env python3
"""Part 1: brand, head/SEO, design cleanup, Christmas copy, trust row, router.
Idempotent-ish: every replacement asserts that its target exists, so a second run fails loudly."""
import re, sys
P = '/Users/dorhalevy/Puzzbuzz/v3/index.html'
s = open(P).read()

def rep(old, new, n=1):
    global s
    c = s.count(old)
    assert c >= 1, 'missing: ' + old[:80]
    if n == 1: assert c == 1, f'ambiguous ({c}): ' + old[:80]
    s = s.replace(old, new)

def rx(pat, new, flags=0, n=1):
    global s
    s, c = re.subn(pat, new, s, flags=flags)
    assert c >= 1 and (n != 1 or c == 1), f'regex {c}: ' + pat[:80]

# ------------------------------------------------------------------ HEAD
head_old_start = s.index('<meta name="robots"')
head_old_end = s.index('<link rel="stylesheet" href="/styles.css">') + len('<link rel="stylesheet" href="/styles.css">')
HEAD = '''<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<!-- PRELAUNCH: this site is not public yet. build.py --launch switches robots to index,follow. -->
<meta name="robots" content="noindex, nofollow">
<title>DreamyPuzzles | Custom Photo Jigsaw Puzzles</title>
<meta name="description" content="Turn your pet, family and kids' photos into custom jigsaw puzzles. Preview your design free, then order only the puzzles you love.">
<link rel="canonical" href="https://dreamypuzzles.com/">
<meta name="theme-color" content="#FFF6E5">
<meta property="og:site_name" content="DreamyPuzzles">
<meta property="og:type" content="website">
<meta property="og:title" content="DreamyPuzzles | Custom Photo Jigsaw Puzzles">
<meta property="og:description" content="Turn your pet, family and kids' photos into custom jigsaw puzzles. Preview your design free.">
<meta property="og:url" content="https://dreamypuzzles.com/">
<meta property="og:image" content="https://dreamypuzzles.com/assets/og-image.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="A custom DreamyPuzzles jigsaw puzzle made from a pet photo">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="DreamyPuzzles | Custom Photo Jigsaw Puzzles">
<meta name="twitter:description" content="Turn your pet, family and kids' photos into custom jigsaw puzzles. Preview your design free.">
<meta name="twitter:image" content="https://dreamypuzzles.com/assets/og-image.jpg">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700;800;900&family=Fredoka:wght@500;600;700&display=swap" media="print" onload="this.media='all'">
<noscript><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700;800;900&family=Fredoka:wght@500;600;700&display=swap"></noscript>
<link rel="stylesheet" href="/styles.css">
<script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"Organization","@id":"https://dreamypuzzles.com/#org","name":"DreamyPuzzles","url":"https://dreamypuzzles.com/","logo":"https://dreamypuzzles.com/apple-touch-icon.png","email":"office@dreamypuzzles.com"},{"@type":"WebSite","@id":"https://dreamypuzzles.com/#site","url":"https://dreamypuzzles.com/","name":"DreamyPuzzles","publisher":{"@id":"https://dreamypuzzles.com/#org"}}]}</script>'''
s = s[:head_old_start] + HEAD + s[head_old_end:]
# remove the old charset/viewport duplicates that preceded robots (they were after robots in the original)
s = s.replace('<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n', '', 1) if s.count('<meta charset="utf-8">') > 1 else s
# remove the old title/description/preconnect/fonts that followed (they sat between robots and styles.css, already cut)

# ------------------------------------------------------------------ BRAND
rep("const BRAND = 'Puzzbuzz';", "const BRAND = 'DreamyPuzzles';\nconst CONTACT = 'office@dreamypuzzles.com';")
rep("support@puzzbuzz.example", "${CONTACT}")

# logo: puzzle-piece mark + wordmark
i = s.index("const logo=()=>")
j = s.index("\n", i)
s = s[:i] + '''const logo=()=>`<svg width="28" height="28" viewBox="0 0 30 30" aria-hidden="true"><path d="M5 5h8a3 3 0 106 0h6v8a3 3 0 100 6v6H5z" fill="#FFB703" stroke="#1B1B3A" stroke-width="2" stroke-linejoin="round"/></svg><span class="font-display font-bold text-[1.35rem] sm:text-2xl tracking-tight leading-none">${BRAND}</span>`;''' + s[j:]

# ------------------------------------------------------------------ DECORATION REMOVAL
# snow
rep("const snowfall=()=>", "const snowfall=()=>'';\nconst _snowOld=()=>")
# promo bar: plain, no delivery promise
i = s.index("const promo=(extra='')=>"); j = s.index("\n", i)
s = s[:i] + '''const promo=(extra='')=>`<div class="w-full bg-[#9E1F24] text-white ${extra}"><div class="flex items-center justify-center gap-2 py-2 px-3 text-xs sm:text-sm text-center"><span class="uppercase tracking-[0.12em] font-semibold">Christmas Sale</span><span class="text-white/40" aria-hidden="true">|</span><span><span class="font-bold">20% off</span> custom puzzles</span></div></div>`;''' + s[j:]

# trust row (shared): blue
i = s.index("const trustRow=(c='')=>"); j = s.index("\n", i)
s = s[:i] + '''const TRUST=[['eye','Free preview'],['truck','Free shipping'],['shield','30-day guarantee']];
const trustRow=(c='')=>`<ul class="flex flex-wrap gap-x-5 sm:gap-x-8 gap-y-2 text-brand ${c}">${TRUST.map(t=>`<li class="flex items-center gap-1.5 text-xs sm:text-sm font-bold whitespace-nowrap">${ic(t[0],'w-4 h-4')}${t[1]}</li>`).join('')}</ul>`;''' + s[j:]

# hero
rep('''<span class="chip mb-6">🎄 Christmas edition · order by Dec 14</span>''', '''<span class="chip mb-6">Christmas edition</span>''')
rep("""${bit('#FF6B57',46,'left-[46%] bottom-[6%]',-14)}${bit('#2EC4B6',34,'hidden sm:block left-[44%] top-[16%]',20,1)}${bit('#B8A1FF',52,'hidden sm:block right-[3%] top-[22%]',12,2)}${bit('#FFB703',30,'left-[8%] bottom-[10%]',30,.5)}""", "")
rep('''<div class="mt-8 flex flex-wrap gap-4 justify-center lg:justify-start items-center">${pzBtn('Create Your Puzzle →','#/create','one')}<a href="#how-it-works" data-scroll class="h-14 px-6 inline-flex items-center border-[3px] border-ink font-extrabold bg-white hover:bg-gold/30 shadow-[4px_4px_0_#1B1B3A]">See how it works ↓</a></div>''',
    '''<div class="mt-10 flex flex-col sm:flex-row flex-wrap gap-5 sm:gap-8 justify-center lg:justify-start items-stretch sm:items-center">${pzBtn('Create Your Puzzle','/create','one')}<a href="#how-it-works" data-scroll class="h-14 px-7 inline-flex items-center justify-center border-[3px] border-ink font-bold bg-white hover:bg-gold/30 transition-colors">See how it works</a></div>''')
rep('''<div class="mt-8 flex flex-wrap gap-3 justify-center lg:justify-start">${[['eye','Free preview'],['truck','Free shipping'],['shield','30-day guarantee']].map(t=>`<span class="chip">${ic(t[0],'w-4 h-4 text-coral')}${t[1]}</span>`).join('')}</div>''',
    '''${trustRow('mt-8 justify-center lg:justify-start')}''')
rep('''        <span class="chip absolute -left-6 top-10 -rotate-6 !bg-coral !text-white">1,014 pieces</span>
        <span class="chip absolute -right-5 top-1/3 rotate-3">Hover to finish it ✦</span>
''', '')
rx(r'\n\s*<svg class="absolute -right-8 -bottom-10 w-28 h-28 spin-slow".*?</svg>', '', re.S)

# ticker
rep("""const tick=['FREE PREVIEW','FREE SHIPPING','30-DAY GUARANTEE','30 – 1014 PIECES','CHRISTMAS DELIVERY','PRINTED TO ORDER'].map(t=>`<span class="mx-6 font-display font-semibold text-lg tracking-widest">${t}</span><span class="text-gold">✦</span>`).join('');""",
    """const tick=['FREE PREVIEW','FREE SHIPPING','30-DAY GUARANTEE','30 – 1014 PIECES','PRINTED TO ORDER'].map(t=>`<span class="mx-6 font-display font-semibold text-base tracking-widest">${t}</span><span class="inline-block w-1.5 h-1.5 rounded-full bg-gold" aria-hidden="true"></span>`).join('');""")

# christmas section: no delivery promise, countdown to Christmas Day
rep('''<span class="chip !text-ink mb-5">🎁 Christmas delivery</span><h2 class="font-bold text-4xl sm:text-5xl lg:text-6xl leading-[1] mb-4">Give a puzzle they’ll never put down</h2><p class="text-lg font-semibold opacity-90 mb-8 max-w-lg">Order by <b class="text-gold">December 14</b> and it arrives before the 25th.</p>''',
    '''<span class="chip !text-ink mb-5">Christmas gifts</span><h2 class="font-bold text-4xl sm:text-5xl lg:text-6xl leading-[1] mb-4">Give a puzzle they’ll never put down</h2><p class="text-lg font-semibold opacity-90 mb-6 max-w-lg">A personalized jigsaw made from a photo they love, printed to order.</p>
   <p class="text-xs font-bold uppercase tracking-widest opacity-80 mb-2">Until Christmas Day</p>''')
rep('''<a href="#/create" class="btn-primary !w-auto px-8 inline-flex">Make a Christmas puzzle →</a>''', '''<a href="/create" class="btn-primary !w-auto px-8 inline-flex">Make a Christmas puzzle</a>''')
rep("new Date('2026-12-14T23:59:59')", "new Date('2026-12-25T00:00:00')")

# challenge / cta arrows
rep('Make this puzzle →', 'Make this puzzle')
rx(r"pzBtn\('Create Your Puzzle →','#/create','one','pointer-events-auto w-full !h-12 !text-base'\)", "pzBtn('Create Your Puzzle','/create','one','pointer-events-auto w-full !h-12 !text-base')")

# How it works scene decorations
rep('''${i===2?'<span class="s1-tag">Cozy Christmas Family ✓</span>':''}''', '''${i===2?'<span class="s1-tag">Cozy Christmas Family</span>':''}''')
rep("""['📷 Upload a photo','🎨 Use a template','✍️ Describe it']""", """['Upload a photo','Use a template','Describe it']""")
rep('''<span class="hat">🎅</span>''', '')
rep("""[['🎅 Santa Paws',1],['👑 Royal',0],['🎨 Pop-art',0]]""", """[['Santa Paws',1],['Royal',0],['Pop-art',0]]""")
rep('<div class="gen">Generate ✦</div>', '<div class="gen">Generate</div>')
rx(r'\n\s*<span class="s2-spark"[^\n]*</span><span class="s2-spark"[^\n]*</span>', '')
rep('<div class="s3-btn">Order Now →</div>', '<div class="s3-btn">Order now</div>')

# products
rep('''${p.best?'<span class="chip absolute top-3 left-3 !bg-coral !text-white">★ Bestseller</span>':''}''', '''${p.best?'<span class="chip absolute top-3 left-3 !bg-coral !text-white">Bestseller</span>':''}''')
rep('''${p.best?' · <span class="text-gold">★</span>':''}''', '''${p.best?' · Bestseller':''}''')
rep('class="mx-auto w-[62%] tilt" style="transform:rotate(${i%2?3:-3}deg)"', 'class="mx-auto w-[62%]"')
rep('btn-primary !w-auto !h-10 px-5">Create</a>', 'btn-primary !w-auto !h-11 px-5">Create</a>')

# FAQ: no delivery-time promise, guarantee scope points to the policy
rep("""['How long does shipping take?','Puzzles are printed to order and typically arrive in 7–9 business days. Order by Dec 14 for Christmas.']""",
    """['How long does shipping take?','Every puzzle is printed to order, so timing depends on the product and where it ships. See our <a href="/shipping" class="underline font-bold">Shipping Policy</a> for details. We do not promise a specific delivery date.']""")
rep("""['What if I don’t love it?','Our 30-day satisfaction guarantee has you covered. Contact support and we’ll make it right.']""",
    """['What if I don’t love it?','Read our <a href="/guarantee" class="underline font-bold">30-day Guarantee</a> to see what is covered, including damaged or defective puzzles. Questions? Email '+CONTACT+'.']""")
rep('''<div class="w-24 mt-6 floaty" style="--r:-8deg"><svg viewBox="0 0 30 30"><path d="M5 5h8a3 3 0 106 0h6v8a3 3 0 100 6v6H5z" fill="#FF6B57" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/></svg></div>''', '')
rep('<p class="mt-4 text-sm font-bold opacity-70">No sign-up required · Free shipping · 30-day guarantee</p>', '<p class="mt-4 text-sm font-bold opacity-80">No sign-up required · Free shipping · 30-day guarantee</p>')
rep('<span class="inline-block -rotate-2 bg-ink text-gold px-3">puzzles</span>', '<span class="inline-block bg-ink text-gold px-3">puzzles</span>')

# reviews: component driven by REVIEWS, shown only when real or in local development
i = s.index("  const notes=["); j = s.index("\n", i)
s = s[:i] + "  const notes=REVIEWS.filter(r=>r.verified||DEV);" + s[j:]
i = s.index("  ${sec('reviews'"); j = s.index("\n", s.index("Sample reviews"))
s = s[:i] + '''  ${SHOW_REVIEWS?sec('reviews',PAPER,'py-20 sm:py-28 px-5',`<div class="max-w-6xl mx-auto"><div class="text-center mb-12"><p class="text-xs sm:text-sm font-black uppercase tracking-widest opacity-60 mb-2">Reviews</p><h2 class="font-bold text-4xl sm:text-5xl lg:text-6xl">What customers say</h2></div>
   <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">${notes.map(n=>`<figure class="card3 p-6" style="background:${n.bg||'#fff'}">${n.rating?`<div class="flex gap-0.5 text-gold mb-3" role="img" aria-label="${n.rating} out of 5">${ic('star','w-4 h-4').repeat(n.rating)}</div>`:''}<blockquote class="font-semibold text-lg leading-snug mb-5">${n.text}</blockquote><figcaption class="font-black">${n.name} <span class="font-semibold opacity-60">· ${n.place}</span>${n.verified?'':' <span class="text-xs font-bold text-coral">(preview)</span>'}</figcaption></figure>`).join('')}</div></div>`):''}''' + s[j:]
# REVIEWS config + DEV flag (placed before BRAND)
rep("const BRAND = 'DreamyPuzzles';", '''/* Reviews: add real, verified customer reviews here ({text,name,place,rating?,verified:true}).
   Until at least one is verified the section is hidden on the live site and only shows on localhost as a layout preview. */
const DEV = /^(localhost|127\\.0\\.0\\.1)$/.test(location.hostname);
const REVIEWS = [
  {text:'“We made a Santa Paws puzzle of our beagle for Christmas Eve. Grandma cried, then immediately lost three pieces.”',name:'Sample customer',place:'Layout preview',bg:'#FFE9A8',verified:false},
  {text:'“Our twins finished the 30-piece in ten minutes and demanded another.”',name:'Sample customer',place:'Layout preview',bg:'#CFF3EE',verified:false},
  {text:'“The 1014-piece family portrait kept us busy all of Boxing Day.”',name:'Sample customer',place:'Layout preview',bg:'#E4DBFF',verified:false},
];
const SHOW_REVIEWS = DEV || REVIEWS.some(r=>r.verified);
const BRAND = 'DreamyPuzzles';''')

# nav: Reviews link only when shown; no fake sign-in
rep("const links=[['Styles','#styles'],['Pricing','#products'],['How it Works','#how-it-works'],['Reviews','#reviews'],['FAQ','#faq']];",
    "const links=[['Styles','#styles'],['Pricing','#products'],['How it Works','#how-it-works'],...(SHOW_REVIEWS?[['Reviews','#reviews']]:[]),['FAQ','#faq']];")
rep('''      <a href="#/login" class="hidden sm:flex items-center h-10 px-3 rounded-full font-semibold text-sm hover:bg-secondary">Sign In</a>\n''', '')
rep('''<a href="#/login" data-close class="h-11 rounded-full border border-border/60 flex items-center justify-center text-sm font-semibold">Sign In</a>''', '')
rep("[['Home','#/'],['Styles','#/create'],['Pricing','#/#products'],['How it Works','#/#how-it-works'],['Reviews','#/#reviews'],['FAQ','#/#faq'],['Support','#/support']]",
    "[['Home','/'],['Styles','/create'],['Pricing','/#products'],['How it Works','/#how-it-works'],...(SHOW_REVIEWS?[['Reviews','/#reviews']]:[]),['FAQ','/#faq'],['Support','/support']]")

# footer
i = s.index("function footer(){"); j = s.index("\nconst TRUST=")
s = s[:i] + '''function footer(){
  const col=(h,items)=>`<div><h4 class="text-xs font-semibold uppercase tracking-wider text-gold mb-4">${h}</h4><ul class="space-y-2.5">${items.map(i=>`<li><a href="${i[1]}" class="text-sm text-paper/75 hover:text-gold inline-block py-0.5">${i[0]}</a></li>`).join('')}</ul></div>`;
  return `<footer class="bg-ink text-paper px-5 pt-14 pb-8"><div class="max-w-6xl mx-auto"><div class="grid grid-cols-2 md:grid-cols-5 gap-y-10 gap-x-6">
  <div class="col-span-2"><a href="/" class="inline-flex items-center gap-2 text-paper">${logo()}</a><p class="text-sm text-paper/75 max-w-xs mt-3">Custom jigsaw puzzles made from the photos you love: pets, family and kids.</p><p class="text-sm text-paper/75 mt-3">Questions? <a href="mailto:${CONTACT}" class="underline hover:text-gold">${CONTACT}</a></p></div>
  ${col('Create',[['Pet Puzzle','/create'],['Family Puzzle','/create-family'],['My Puzzles','/my-puzzles']])}
  ${col('Help',[['Support','/support'],['Shipping','/shipping'],['Returns','/returns'],['30-Day Guarantee','/guarantee']])}
  ${col('Legal',[['Terms & Conditions','/terms'],['Privacy Policy','/privacy'],['Cookie Policy','/cookies']])}
  </div><div class="mt-12 pt-6 border-t border-paper/20 flex flex-col sm:flex-row justify-between gap-2 text-xs text-paper/70"><span>© ${new Date().getFullYear()} ${BRAND}. All rights reserved.</span><span>Custom photo jigsaw puzzles</span></div></div></footer>`;
}''' + s[j:]

# editor trust strip + support copy
rep("[['truck','Free delivery'],['check','Easy storage box'],['shield','30-day returns']]", "[['truck','Free shipping'],['check','Easy storage box'],['shield','30-day guarantee']]")
rep("<h2 class=\"text-xl font-bold\">Hi there! 🧩</h2>", "<h2 class=\"text-xl font-bold\">How can we help?</h2>")
rep("We usually reply instantly · For complex cases: email us", "Quick answers below · For anything else, email ${CONTACT}")
rep('''<a href="#" class="bg-[#25D366] text-white rounded-full px-4 h-9 flex items-center text-sm font-semibold">WhatsApp</a>''', '''<a href="mailto:${CONTACT}" class="rounded-full border-2 border-ink px-4 h-9 flex items-center text-sm font-semibold hover:bg-gold/30">Email us</a>''')
rep("'shipping':'Puzzles are printed to order and arrive in 7–9 business days with free shipping. Order by Dec 14 for Christmas.'", "'shipping':'Every puzzle is printed to order, so timing depends on the product and where it ships. See the Shipping page for details. We do not promise a specific delivery date.'")
rep("'return':'You have 30 days. Contact us and we’ll arrange a replacement or refund.'", "'return':'Please see our Returns page and 30-Day Guarantee for what is covered, or email '+CONTACT+'.'")
rep("Thanks! A teammate will follow up by email shortly. (Demo reply)", "Thanks for asking. For anything not covered here, please email '+CONTACT+' and we will get back to you.")
rep("setTimeout(popup,15000)", "0")  # discount e-mail popup disabled: no backend and no discount code exist yet

# ------------------------------------------------------------------ ROUTER (History API)
s = s.replace('href="#/', 'href="/').replace("href=\"#/${", "href=\"/${")
s = s.replace("'#/#", "'/#").replace('"#/#', '"/#')
s = s.replace("location.hash='#/editor/'+p.id", "go('/editor/'+p.id)")
s = s.replace("if(!p){location.hash='#/my-puzzles';return ''}", "if(!p){setTimeout(()=>go('/my-puzzles'),0);return ''}")
i = s.index("function route(){"); j = s.index("window.addEventListener('hashchange',route);") + len("window.addEventListener('hashchange',route);")
ROUTER = '''const curPath=()=>(location.pathname.replace(/\\/index\\.html$/,'').replace(/\\/+$/,'')||'/');
function go(url,replace){history[replace?'replaceState':'pushState']({},'',url);route()}
function route(){
  const r=curPath(), anchor=location.hash.slice(1); const changed=S.route!==r; S.route=r;
  const app=$('#app'), parts=r.split('/');
  let html='';
  clearTimeout(popTimer);
  if(r==='/')html=viewHome(); else if(r==='/create')html=viewCreate(); else if(r==='/create-family')html=viewCreate('family');
  else if(parts[1]==='style'&&STYLES.some(x=>x.id===parts[2]))html=viewStyle(parts[2]); else if(r==='/my-puzzles')html=viewPortraits();
  else if(parts[1]==='editor')html=viewEditor(parts[2]); else if(r==='/support')html=viewSupport(); else if(POLICIES[parts[1]]&&parts.length===2)html=viewPolicy(parts[1]);
  else html=viewNotFound();
  if(changed||!anchor){app.innerHTML=html; S.sheet=null; window.scrollTo(0,0)}
  if(anchor)setTimeout(()=>document.getElementById(anchor)?.scrollIntoView({behavior:'smooth'}),30);
  applyMeta(r);
  if(parts[1]==='editor'){drawCanvas()}
  initCarousels();initPz();initFan();initAsm();initHow();initCountdown();
}
window.addEventListener('popstate',route);
/* Same-origin links navigate without a reload; modified clicks, new tabs and downloads keep native behaviour. */
document.addEventListener('click',e=>{
  if(e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
  const a=e.target.closest('a[href]'); if(!a||a.target||a.hasAttribute('download'))return;
  const u=new URL(a.href,location.href); if(u.origin!==location.origin||/^(mailto|tel):/.test(a.getAttribute('href')))return;
  if(u.pathname===location.pathname&&u.search===location.search&&u.hash)return;
  e.preventDefault(); go(u.pathname+u.search+u.hash);
});'''
s = s[:i] + ROUTER + s[j:]

s = s.replace("'#/", "'/").replace('"#/', '"/')
open(P, 'w').write(s)
print('part1 ok')
