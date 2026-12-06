#!/usr/bin/env python3
"""Round 3: general-purpose brand, new mark, Studio palette, curated looks, Own-Style pieces. One-shot."""
import re
P='/Users/dorhalevy/Puzzbuzz/v3/index.html'
s=open(P).read()
MARK=open('/Users/dorhalevy/Puzzbuzz/v3/tools/mark.txt').read().strip()
def rep(old,new,n=1):
    global s
    c=s.count(old); assert c==n, f'{c}x (want {n}): '+old[:90]
    s=s.replace(old,new)

# ---------- copy: general-purpose
rep("Turn your pet, family and kids' photos into custom jigsaw puzzles.","Turn any photo, memory or idea into a custom jigsaw puzzle.",n=s.count("Turn your pet, family and kids' photos into custom jigsaw puzzles."))
rep('made from a pet photo','made from a personal photo')
rep("“We made a Santa Paws puzzle of our beagle for Christmas Eve. Grandma cried, then immediately lost three pieces.”","“We turned our favourite holiday photo into a puzzle. Grandma cried, then immediately lost three pieces.”")
rep('Create Pet Puzzle</a>','Create a Puzzle</a>')
rep('Create Family Puzzle</a>','Family &amp; Kids Styles</a>')
rep('Custom jigsaw puzzles made from the photos you love: pets, family and kids.','Custom jigsaw puzzles made from your photos, memories and ideas.')
rep("[['Pet Puzzle','/create'],['Family Puzzle','/create-family'],['My Puzzles','/my-puzzles']]","[['Create a Puzzle','/create'],['Family & Kids','/create-family'],['My Puzzles','/my-puzzles']]")
rep("['Pick a style','Pets, family, kids or Christmas – choose a look you love.']","['Pick a style','Choose a look you love, or start from your own idea.']")
rep("Twenty styles for pets, family, kids and Christmas – hover a box to peek inside.","Twenty styles for every photo and occasion – hover a box to peek inside.")
rep("Choose a style to create your ${fam?'family':'pet'} puzzle","${fam?'Family &amp; kids puzzle styles':'Choose a style for your puzzle'}")
rep("Create personalized puzzles starring your ${st.group==='pets'?'pet':st.group==='kids'?'little one':'loved ones'}. Preview free.","Turn your own photo into a personalized puzzle. Preview free.")
# route meta
rep('"Create a Custom Pet Puzzle | DreamyPuzzles"','"Create a Custom Jigsaw Puzzle | DreamyPuzzles"')
rep('Choose a style and turn your pet photo into a custom jigsaw puzzle, or create your own style with the AI Studio. Preview free.','Choose a style and turn your photo into a custom jigsaw puzzle, or create your own style with the Studio. Preview free.')
rep('Make a custom jigsaw puzzle from your family and kids\' photos.','Make a custom jigsaw puzzle from your family photos and kids\' artwork.') if "Make a custom jigsaw puzzle from your family and kids' photos." in s and False else None

# ---------- hero
rep('<span class="chip mb-6">Christmas edition</span>','<span class="chip mb-6">Custom jigsaw puzzles</span>')
rep('Turn your <span class="hl">favourite faces</span> into <span class="inline-block bg-ink text-gold px-3">puzzles</span>','Turn <span class="hl">any photo</span> into a <span class="inline-block bg-ink text-gold px-3">puzzle</span>')
rep('Pets, family and kids – printed as real jigsaw puzzles from 30 to 1,014 pieces. Preview yours free in seconds.','Your photos, memories or imagination – printed as real jigsaw puzzles from 30 to 1,014 pieces. Preview yours free in seconds.')
rep('data-img="santapaws" data-cols="8" data-rows="10" data-miss="1" data-seed="3"','data-img="story" data-cols="8" data-rows="10" data-miss="1" data-seed="3"')
rep('data-img="royal" data-cols="6" data-rows="8" data-miss="2" data-seed="5"','data-img="fam" data-cols="6" data-rows="8" data-miss="2" data-seed="5"')
rep('Ready to puzzle your favourite photo?','Ready to make yours?') if 'Ready to puzzle your favourite photo?' in s else None
# how-it-works scenes: no pets
rep("['reindeer','santapaws','xfam','tree','fam'].map((id,i)=>`<div class=\"s1-card ${i===2?'pick':''}\">${i===2?'<span class=\"s1-tag\">Cozy Christmas Family</span>'","['fam','story','hero','explore','balloon'].map((id,i)=>`<div class=\"s1-card ${i===2?'pick':''}\">${i===2?'<span class=\"s1-tag\">Superhero Family</span>'")
rep("[['Santa Paws',1],['Royal',0],['Pop-art',0]]","[['Storybook',1],['Heirloom',0],['Watercolor',0]]")
rep("Your photo + template → Santa Paws","Your photo + template → Storybook")
rep("pimg('cozy')","pimg('fam')",n=s.count("pimg('cozy')"))
rep('data-img="cozy" data-cols="6" data-rows="8" data-seed="9"','data-img="story" data-cols="6" data-rows="8" data-seed="9"')
rep("['santapaws','xfam','reindeer','tree'].map((id,i)=>`<div class=\"s3-item\"","['fam','story','explore','balloon'].map((id,i)=>`<div class=\"s3-item\"")

# ---------- seasonal vs permanent
rep("const promo=(extra='')=>`","const SEASONAL=new Date()<new Date('2026-12-26T00:00:00');\nconst promo=(extra='')=>!SEASONAL?'':`")
rep("  ${sec('occasions','#B42424'","  ${SEASONAL?sec('occasions','#B42424'")
rep("`)}\n  ${sec('',INK,'py-4","`):''}\n  ${sec('',INK,'py-4")
rep("['santapaws','xfam','tree'].map((id,i)=>`<div class=\"absolute bg-white","['tree','xfam'].map((id,i)=>`<div class=\"absolute bg-white")
rep("width:${i===1?52:44}%;left:${[0,26,52][i]}%;top:${[8,0,16][i]}%;transform:rotate(${[-8,3,9][i]}deg);z-index:${i===1?3:1}","width:${[46,52][i]}%;left:${[2,42][i]}%;top:${[10,0][i]}%;transform:rotate(${[-6,4][i]}deg);z-index:${i+1}")
rep("['Santa Paws','Cosy Family','Tree Morning'][i]","['Tree Morning','Cosy Family'][i]")
rep("const filters=[['all','All'],['pets','Pets'],['family','Family'],['kids','Kids'],['xmas','Christmas']];","const filters=[['all','All'],['family','Family'],['kids','Kids'],['pets','Pets'],...(SEASONAL?[['xmas','Christmas']]:[])];")
rep("groups=fam?['family','kids','xmas']:['xmas','pets']","groups=fam?['family','kids',...(SEASONAL?['xmas']:[])]:['family','kids','pets',...(SEASONAL?['xmas']:[])]")
# reorder STYLES: family, kids, pets, xmas
a=s.index('const STYLES = ['); b=s.index('];',a)
body=s[a:b]
lines=body.split('\n')
head=lines[0]; rows=[l for l in lines[1:] if l.strip().startswith('{')]
order=['family','kids','pets','xmas']
names={'family':'Family','kids':'Kids','pets':'Pets','xmas':'Christmas'}
new=[head]
for g in order:
    new.append('  // '+names[g])
    new+= [l for l in rows if f"group:'{g}'" in l.replace(' ','') or f"group:'{g}'" in l]
assert len([l for l in new if l.strip().startswith('{')])==len(rows)
s=s[:a]+'\n'.join(new)+'\n'+s[b:]
rep("xmas:   { title:'Christmas Puzzles', sub:'Festive designs, ready by the holidays.'","xmas:   { title:'Christmas Puzzles', sub:'Festive seasonal designs.'")

# ---------- logo / mark
rep("const logo=()=>`<svg width=\"28\" height=\"28\" viewBox=\"0 0 30 30\" aria-hidden=\"true\"><path d=\"M5 5h8a3 3 0 106 0h6v8a3 3 0 100 6v6H5z\" fill=\"#FFB703\" stroke=\"#1B1B3A\" stroke-width=\"2\" stroke-linejoin=\"round\"/></svg>",
    f"const MARK_D='{MARK}';\nconst markSvg=(sz=28,fill='#FFB703',stroke='#1B1B3A')=>`<svg width=\"${{sz}}\" height=\"${{sz}}\" viewBox=\"0 0 64 64\" aria-hidden=\"true\" class=\"shrink-0\"><path d=\"${{MARK_D}}\" fill=\"${{fill}}\" stroke=\"${{stroke}}\" stroke-width=\"3\" stroke-linejoin=\"round\"/></svg>`;\nconst logo=()=>`${{markSvg(30)}}")
rep("--INK","--INK") if False else None

# ---------- Own-style section as interlocking pieces
m=re.search(r'<section aria-labelledby="ownStyle".*?</section>',s,re.S); assert m
PIECE=lambda mode,fill,icon,title,pos: f'''<button type="button" data-st="open" data-style="" data-mode="{mode}" class="own-piece {pos}" aria-label="{title}"><svg viewBox="0 0 64 64" class="absolute inset-0 w-full h-full overflow-visible" aria-hidden="true"><path d="${{MARK_D}}" fill="{fill}" stroke="#1B1B3A" stroke-width="1.6" stroke-linejoin="round"/></svg><span class="own-in">{icon}<span class="font-display font-bold text-lg sm:text-xl leading-tight">{title}</span></span></button>'''
IC_TXT='<svg viewBox="0 0 24 24" class="w-7 h-7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h9"/></svg>'
IC_UP='<svg viewBox="0 0 24 24" class="w-7 h-7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 16V9m0 0-3 3m3-3 3 3"/></svg>'
NEW=f'''<section aria-labelledby="ownStyle" class="mt-8 rounded-md border-[3px] border-ink bg-ink text-paper p-6 sm:p-10 grid md:grid-cols-[1fr_1.1fr] gap-8 md:gap-10 items-center overflow-hidden dots-light">
   <div><p class="text-xs font-black uppercase tracking-widest text-gold mb-2">Your own style</p>
    <h2 id="ownStyle" class="font-display font-bold text-3xl sm:text-4xl leading-tight mb-3">I’ll Create My Own Style</h2>
    <p class="text-paper/80 text-lg max-w-sm mb-6">Describe an idea, or upload a photo and tell us what to change.</p>
    <button type="button" data-st="open" data-style="" data-mode="create" class="btn-primary !w-full sm:!w-auto sm:px-10">Open the Studio</button></div>
   <div class="own-pieces">{PIECE('create','#FFB703',IC_TXT,'Describe it','own-a')}{PIECE('edit','#B8A1FF',IC_UP,'Upload &amp; edit','own-b')}</div></section>'''
s=s[:m.start()]+NEW+s[m.end():]
rep("if(a==='open')openStudio(t.dataset.style);","if(a==='open')openStudio(t.dataset.style,t.dataset.mode);")
rep("function openStudio(styleId){ST.style=styleId||null;","function openStudio(styleId,mode){if(mode==='create'||mode==='edit')ST.mode=mode;ST.style=styleId||null;")
rep('AI Studio <span class="text-xs font-semibold text-muted-brown">create or edit with AI</span>','Studio <span class="text-xs font-semibold text-muted-brown">create or edit with AI</span>')
css=""".dots-light{background-image:radial-gradient(rgba(255,246,229,.09) 1.3px,transparent 1.4px);background-size:22px 22px}
.own-pieces{position:relative;width:100%;max-width:520px;margin-inline:auto;aspect-ratio:100/64}
.own-piece{position:absolute;top:0;width:64%;aspect-ratio:1;color:#1B1B3A;transition:transform .2s ease,filter .2s ease;-webkit-tap-highlight-color:transparent}
.own-a{left:0}.own-b{left:36%}
.own-piece:hover,.own-piece:focus-visible{transform:translateY(-6px);filter:drop-shadow(0 8px 0 rgba(0,0,0,.25))}
.own-piece:focus-visible{outline:none}
.own-in{position:absolute;left:24%;right:24%;top:24%;bottom:24%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.35rem;text-align:center}
"""
rep("section[id]{scroll-margin-top:4.5rem}",css+"section[id]{scroll-margin-top:4.5rem}")
rep(":focus-visible{outline:3px solid #2F5FE0;outline-offset:2px}",":focus-visible{outline:3px solid #3A3F99;outline-offset:2px}")

# ---------- Studio: palette, header, looks
a=s.index('/* ---------- AI Studio: create from a description'); b=s.index('function prepPhoto')
st=s[a:b]
for o,n in [('focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20','focus:border-ink focus:outline-none focus:ring-2 focus:ring-gold/70'),
 ("border-brand bg-brand/5'","border-ink bg-gold/25'"),("text-brand':''","text-ink':''"),
 ('hover:border-brand hover:text-brand','hover:border-ink hover:bg-gold/20'),
 ('peer-checked:border-brand peer-checked:text-brand peer-checked:bg-brand/5 peer-focus-visible:ring-2 peer-focus-visible:ring-brand/40','peer-checked:border-ink peer-checked:bg-gold/30 peer-focus-visible:ring-2 peer-focus-visible:ring-gold'),
 ('text-sm text-brand font-semibold underline','text-sm text-ink font-semibold underline'),
 ('border-brand/50 bg-brand/5 p-6 cursor-pointer text-center hover:bg-brand/10','border-ink/40 bg-gold/10 p-6 cursor-pointer text-center hover:bg-gold/25'),
 ('<span class="font-bold text-brand">Choose a photo','<span class="font-bold">Choose a photo'),
 ('h-full bg-brand rounded-full','h-full bg-gold rounded-full')]:
    assert o in st, o[:60]; st=st.replace(o,n)
# looks data + grid
oldL=re.search(r"const LOOKS=\[.*?\];\n",st,re.S).group(0)
LOOKS='''const LOOKS=[
 {id:'film',name:'Film Nostalgia',c:['#E8C49A','#8A5A2B']},
 {id:'dream',name:'Soft Dream',c:['#F6DFEB','#B8A1FF']},
 {id:'studio',name:'Studio Portrait',c:['#D9D4CC','#1B1B3A']},
 {id:'heirloom',name:'Heirloom Portrait',c:['#6B4A8F','#3B2A55']},
 {id:'watercolor',name:'Watercolor',c:['#CFE9F1','#F6DFEB']},
 {id:'storybook',name:'Storybook',c:['#C7E8D0','#FBE7C6']},
 {id:'cartoon3d',name:'3D Cartoon',c:['#7DD3FC','#FDE68A']},
 ...(SEASONAL?[{id:'holiday',name:'Holiday Glow',c:['#B42424','#14532D'],tag:'Seasonal'}]:[])
];
'''
st=st.replace(oldL,LOOKS)
oldG=re.search(r'<div class="grid grid-cols-2 gap-2">\$\{LOOKS\.map.*?</div>\n',st,re.S).group(0)
newG='''<div class="grid grid-cols-3 sm:grid-cols-4 gap-2" role="group" aria-label="Looks">${LOOKS.map(l=>`<button type="button" data-st="look" data-look="${l.id}" aria-pressed="${ST.look===l.id}" class="group relative rounded-md border-2 overflow-hidden text-left min-h-[44px] ${ST.look===l.id?'border-ink ring-2 ring-gold':'border-ink/20 hover:border-ink/60'}"><span class="block aspect-[4/3] relative" style="background:linear-gradient(135deg,${l.c[0]},${l.c[1]})"><img src="/assets/looks/${l.id}.webp" alt="" loading="lazy" decoding="async" onerror="this.remove()" class="absolute inset-0 w-full h-full object-cover"></span><span class="block px-1.5 py-1.5 text-[11px] sm:text-xs font-bold leading-tight bg-white">${l.name}${l.tag?'<span class="block font-semibold text-muted-brown">'+l.tag+'</span>':''}</span></button>`).join('')}</div>
'''
st=st.replace(oldG,newG)
# header
oldH=re.search(r'<div class="flex items-center gap-2 pr-10"><span class="text-ink">.*?</h2></div>',st,re.S).group(0)
st=st.replace(oldH,'<div class="flex items-center gap-2.5 pr-10">${markSvg(30)}<h2 id="stTitle" class="font-display font-bold text-2xl leading-none">DreamyPuzzles <span class="text-muted-brown">Studio</span></h2></div>')
st=st.replace('aria-label="Close AI Studio"','aria-label="Close Studio"')
s=s[:a]+st+s[b:]
# studio text: "Pick a look" count/ label unchanged

open(P,'w').write(s)
print('ok')
