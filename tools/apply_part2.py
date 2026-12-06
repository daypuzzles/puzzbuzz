#!/usr/bin/env python3
"""Part 2: Create-page panel, AI Studio, legal pages, meta, subtler cut lines, alt text."""
import re
P = '/Users/dorhalevy/Puzzbuzz/v3/index.html'
s = open(P).read()
T = '/Users/dorhalevy/Puzzbuzz/v3/tools/'

def rep(old, new):
    global s
    assert s.count(old) == 1, f'{s.count(old)}x: ' + old[:90]
    s = s.replace(old, new)

# ---- studio + policies + meta (replace the old studio block, keep route() as the last call)
a = s.index('/* ---------- AI Studio (Generate / Restyle / Edit / Upscale) ---------- */')
b = s.rindex('route();\n</script>')
s = s[:a] + open(T + 'studio_new.js').read() + '\n' + open(T + 'policies.js').read() + '\n' + s[b:]

# ---- Create page: h1, blue trust row, "I'll Create My Own Style" panel
old = re.search(r'<h2 class="text-2xl sm:text-3xl font-bold text-center">Choose a style to create your \$\{fam\?\'family\':\'pet\'\} puzzle</h2>\s*<div class="flex justify-center gap-5 mt-3[^\n]*</div>', s)
assert old
PANEL = '''<h1 class="text-2xl sm:text-3xl font-bold text-center">Choose a style to create your ${fam?'family':'pet'} puzzle</h1>
  ${trustRow('justify-center mt-3')}
  <section aria-labelledby="ownStyle" class="mt-8 rounded-md border-[3px] border-ink bg-white p-5 sm:p-8 grid md:grid-cols-[1.1fr_.9fr] gap-6 md:gap-10 items-center">
   <div><p class="text-xs font-black uppercase tracking-widest text-brand mb-2">Something different</p>
    <h2 id="ownStyle" class="font-display font-bold text-2xl sm:text-3xl mb-3">I’ll Create My Own Style</h2>
    <p class="text-[#59524A] leading-relaxed mb-5">Bring your imagination to life. Create something entirely new from a description, or upload your favorite photo and transform it into a unique puzzle using simple text instructions.</p>
    <button type="button" data-st="open" data-style="" class="btn-primary !w-full sm:!w-auto sm:px-10">Open the AI Studio</button></div>
   <div class="grid gap-3"><div class="rounded-md border-2 border-ink/15 p-4"><p class="font-bold">Describe it</p><p class="text-sm text-[#59524A] mt-1">Write what you would like to see and we create a brand-new image for your puzzle.</p></div>
    <div class="rounded-md border-2 border-ink/15 p-4"><p class="font-bold">Upload and transform</p><p class="text-sm text-[#59524A] mt-1">Start with your own photo and tell us what to change, such as “add a red scarf” or “make it a watercolor painting”.</p></div>
    <p class="text-xs text-muted-brown">Want your photo exactly as it is? Choose one of the styles below and upload it.</p></div></section>'''
s = s[:old.start()] + PANEL + s[old.end():]

# ---- Style page: puzzle-piece icon on the Studio button, h1, blue trust row
rx = re.search(r'<button data-st="open" data-style="\$\{st\.id\}"[^\n]*</button>', s); assert rx
s = s[:rx.start()] + '''<button type="button" data-st="open" data-style="${st.id}" class="mt-4 w-full min-h-[3rem] rounded-md border-[2.5px] border-ink bg-white font-bold flex items-center justify-center gap-2 hover:bg-gold/30 transition-colors">${ic('puzzle','w-5 h-5')}AI Studio <span class="text-xs font-semibold text-muted-brown">create or edit with AI</span></button>''' + s[rx.end():]
rep('<h2 class="font-display text-xl sm:text-2xl font-bold">${st.name} Jigsaw Puzzle</h2>', '<h1 class="font-display text-xl sm:text-2xl font-bold">${st.name} Jigsaw Puzzle</h1>')
rx = re.search(r'<div class="flex gap-5 mt-4 text-xs text-cream/70">\$\{\[\'Free preview\',\'No sign up required\'\][^\n]*</div></div></div></div>', s)
assert rx
s = s[:rx.start()] + "${trustRow('mt-4')}<p class=\"text-xs text-muted-brown mt-2\">No sign up required.</p></div></div></div>" + s[rx.end():]

# ---- subtler cut lines (puzzle preview stays the star)
rep('transform="translate(1.4 1.8)" stroke="rgba(0,0,0,.3)" stroke-width="2"', 'transform="translate(1.1 1.4)" stroke="rgba(0,0,0,.2)" stroke-width="1.5"')
rep('transform="translate(-.4 -.5)" stroke="rgba(255,255,255,.6)" stroke-width="1"', 'transform="translate(-.3 -.4)" stroke="rgba(255,255,255,.42)" stroke-width=".7"')
rep('stroke="rgba(0,0,0,.14)" stroke-width=".6"', 'stroke="rgba(0,0,0,.1)" stroke-width=".45"')
rep('rgba(255,255,255,.2),rgba(255,255,255,0) 42%,rgba(0,0,0,.1)', 'rgba(255,255,255,.14),rgba(255,255,255,0) 42%,rgba(0,0,0,.07)')
rep('transform="translate(.5 .7)" stroke="rgba(0,0,0,.2)" stroke-width=".9"', 'transform="translate(.4 .5)" stroke="rgba(0,0,0,.13)" stroke-width=".6"')
rep('stroke="rgba(255,255,255,.4)" stroke-width=".8" fill="none"/></svg>`;\n}', 'stroke="rgba(255,255,255,.3)" stroke-width=".55" fill="none"/></svg>`;\n}')

# ---- consistent primary button height (44px+ tap target)
rep('.btn-primary{border:2.5px solid #1B1B3A;box-shadow:4px 4px 0 #1B1B3A!important;border-radius:6px!important;position:relative;display:flex;height:2.75rem;', '.btn-primary{border:2.5px solid #1B1B3A;box-shadow:3px 3px 0 #1B1B3A!important;border-radius:4px!important;position:relative;display:flex;min-height:3rem;height:3rem;')
rep("html{background:#FFF6E5;overflow-x:hidden;scroll-behavior:smooth}", "html{background:#FFF6E5;overflow-x:hidden;scroll-behavior:smooth}\nsection[id]{scroll-margin-top:4.5rem}\n.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}\n:focus-visible{outline:3px solid #2F5FE0;outline-offset:2px}\n@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important;scroll-behavior:auto!important}}")

# ---- alt text for the example images
rep('''const pimg=(id,cls='')=>`<img src="assets/${id}-p.jpg" alt="" loading="lazy" class="block w-full h-full object-cover ${cls}">`;''',
    '''const pimg=(id,cls='')=>`<img src="/assets/${id}-p.webp" alt="${escH((STYLES.find(x=>x.id===id)||{name:'Custom'}).name)} custom jigsaw puzzle design" width="864" height="1152" loading="lazy" decoding="async" class="block w-full h-full object-cover ${cls}">`;''')
s = s.replace('<img src="assets/${id}-l.jpg" alt="" loading="lazy"', '<img src="/assets/${id}-l.webp" alt="" width="1152" height="864" loading="lazy" decoding="async"')
# asset path references -> absolute + webp
s = re.sub(r"assets/(\$\{[^}]+\}|[a-z0-9]+)-(p|l)\.jpg", r"/assets/\1-\2.webp", s)
s = s.replace("'assets/", "'/assets/") if "'assets/" in s else s
s = s.replace('"assets/', '"/assets/')
s = s.replace('//assets/', '/assets/')

open(P, 'w').write(s)
print('part2 ok; remaining ".jpg" refs:', len(re.findall(r'\.jpg', s)))
