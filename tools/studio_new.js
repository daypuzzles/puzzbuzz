/* ---------- AI Studio: create from a description, or upload and edit ---------- */
const LOOKS=[['xmas','Christmas'],['royal','Royal portrait'],['astronaut','Astronaut'],['storybook','Storybook'],['watercolor','Watercolor'],['cozy','Cozy home'],['superhero','Superhero'],['explorer','Explorer']];
const EXAMPLES=['A corgi astronaut floating through space','Our family as a watercolor painting','A cozy cabin in snowy woods at sunset'];
const ST={mode:'create',prompt:'',aspect:'3:4',img:null,fromResult:false,look:null,instr:'',res:null,busy:false,err:'',style:null,left:null,wid:undefined,step:0};
const escH=t=>String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const stField='w-full rounded-md border-2 border-ink/30 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 p-3 text-base bg-white';
function studioHTML(){
  const demo=!API.url, create=ST.mode==='create';
  const modeBtn=(m,t,d)=>`<button type="button" data-st="mode" data-mode="${m}" aria-pressed="${ST.mode===m}" class="text-left rounded-md border-2 p-3 sm:p-4 transition-colors min-h-[64px] ${ST.mode===m?'border-brand bg-brand/5':'border-ink/20 bg-white hover:border-ink/50'}"><span class="block font-bold ${ST.mode===m?'text-brand':''}">${t}</span><span class="block text-xs sm:text-sm text-muted-brown mt-0.5">${d}</span></button>`;
  let form='';
  if(create){
    form=`<label for="stPrompt" class="block text-sm font-bold mb-1">Describe your puzzle picture</label>
    <textarea id="stPrompt" maxlength="400" rows="4" placeholder="A corgi astronaut floating through space, bright and cheerful" class="${stField}">${escH(ST.prompt)}</textarea>
    <div class="flex flex-wrap gap-2 mt-2">${EXAMPLES.map(x=>`<button type="button" data-st="example" data-text="${escH(x)}" class="text-xs rounded-full border border-ink/25 px-3 py-2 hover:border-brand hover:text-brand text-left">${escH(x)}</button>`).join('')}</div>
    <fieldset class="mt-4"><legend class="text-sm font-bold mb-1">Orientation</legend><div class="flex gap-2">${[['3:4','Portrait'],['4:3','Landscape']].map(a=>`<label class="flex-1 cursor-pointer"><input type="radio" name="stAsp" value="${a[0]}" class="sr-only peer" ${ST.aspect===a[0]?'checked':''}><span class="block text-center rounded-md border-2 border-ink/20 py-2.5 text-sm font-semibold peer-checked:border-brand peer-checked:text-brand peer-checked:bg-brand/5 peer-focus-visible:ring-2 peer-focus-visible:ring-brand/40">${a[1]}</span></label>`).join('')}</div></fieldset>
    <button type="button" data-st="run" class="btn-primary mt-5" ${ST.busy?'disabled':''}>Create image</button>`;
  }else{
    form=`<p class="text-sm font-bold mb-1">1. Your photo</p>
    ${ST.img?`<div class="flex items-center gap-3 rounded-md border-2 border-ink/20 p-2"><img src="${ST.img}" alt="Your photo" class="w-16 h-16 rounded object-cover"><div class="flex-1 min-w-0"><p class="text-sm font-semibold truncate">${ST.fromResult?'Your generated image':'Photo ready'}</p><label class="text-sm text-brand font-semibold underline cursor-pointer inline-block py-1">Replace<input id="stFile" type="file" accept="image/jpeg,image/png,image/webp" class="sr-only"></label></div></div>`
      :`<label class="flex flex-col items-center justify-center gap-1 rounded-md border-2 border-dashed border-brand/50 bg-brand/5 p-6 cursor-pointer text-center hover:bg-brand/10"><span class="font-bold text-brand">Choose a photo</span><span class="text-xs text-muted-brown">JPG, PNG or WEBP</span><input id="stFile" type="file" accept="image/jpeg,image/png,image/webp" class="sr-only"></label>`}
    <p class="text-sm font-bold mt-4 mb-1">2. Pick a look <span class="font-normal text-muted-brown">(optional)</span></p>
    <div class="grid grid-cols-2 gap-2">${LOOKS.map(l=>`<button type="button" data-st="look" data-look="${l[0]}" aria-pressed="${ST.look===l[0]}" class="rounded-md border-2 px-3 py-2.5 text-sm font-semibold text-left min-h-[44px] ${ST.look===l[0]?'border-brand bg-brand/5 text-brand':'border-ink/20 bg-white hover:border-ink/50'}">${l[1]}</button>`).join('')}</div>
    <label for="stInstr" class="block text-sm font-bold mt-4 mb-1">3. Describe the change <span class="font-normal text-muted-brown">(optional if you picked a look)</span></label>
    <textarea id="stInstr" maxlength="400" rows="3" placeholder="Add a red scarf and make the background a snowy forest" class="${stField}">${escH(ST.instr)}</textarea>
    <button type="button" data-st="run" class="btn-primary mt-5" ${ST.busy?'disabled':''}>Apply changes</button>`;
  }
  const steps=['Sending your request','Creating your image','Adding the finishing details'];
  const r=ST.res;
  let out;
  if(ST.busy)out=`<div class="rounded-md bg-secondary/60 border-2 border-ink/10 flex flex-col items-center justify-center text-center p-6 min-h-[260px] sm:min-h-[340px]" role="status" aria-live="polite"><p class="font-bold" id="stMsg">${steps[ST.step%3]}</p><div class="w-full max-w-[240px] h-2 rounded-full bg-ink/10 mt-4 overflow-hidden"><div id="stBar" class="h-full bg-brand rounded-full" style="width:6%;transition:width 24s cubic-bezier(.1,.6,.3,1)"></div></div><p class="text-xs text-muted-brown mt-3">This usually takes 10 to 30 seconds. Please keep this window open.</p></div>`;
  else if(ST.err)out=`<div class="rounded-md border-2 border-coral/60 bg-coral/5 flex flex-col items-center justify-center text-center p-6 min-h-[260px] sm:min-h-[340px]" role="alert"><p class="font-bold text-[#B33A2B]">That did not work</p><p class="text-sm mt-1">${escH(ST.err)}</p><p class="text-xs text-muted-brown mt-2">Your text and photo are still here.</p><button type="button" data-st="run" class="mt-4 h-11 px-6 rounded-md border-2 border-ink font-bold hover:bg-gold/30">Try again</button></div>`;
  else if(r)out=`<img src="${r.url}" alt="Your generated puzzle image" class="w-full rounded-md border-2 border-ink/20"><div class="mt-3 grid gap-2"><button type="button" data-st="use" class="btn-primary">Continue to customize</button><div class="grid grid-cols-2 gap-2"><button type="button" data-st="again" class="min-h-[44px] rounded-md border-2 border-ink/25 text-sm font-semibold hover:border-brand hover:text-brand">Edit this image</button><button type="button" data-st="up" class="min-h-[44px] rounded-md border-2 border-ink/25 text-sm font-semibold hover:border-brand hover:text-brand">Prepare for print</button></div><p class="text-xs text-muted-brown">Preparing for print increases the resolution for a sharper puzzle. Choose size, box and border in the next step.</p></div>`;
  else out=`<div class="rounded-md border-2 border-dashed border-ink/20 flex flex-col items-center justify-center text-center p-6 min-h-[260px] sm:min-h-[340px] text-sm text-muted-brown"><p class="font-bold text-ink mb-1">${create?'Your image will appear here':'Your edited photo will appear here'}</p><p>${create?'Describe what you want and press Create image.':'Add a photo, choose a look or describe a change, then press Apply changes.'}</p><p class="mt-2">Previewing is free.</p></div>`;
  return `<div role="dialog" aria-modal="true" aria-labelledby="stTitle" data-stwrap class="bg-paper w-full max-w-4xl max-h-[94vh] overflow-auto rounded-t-2xl sm:rounded-lg relative p-4 sm:p-6 border-[3px] border-ink">
   <button type="button" data-act="closemodal" aria-label="Close AI Studio" class="absolute top-2 right-2 w-11 h-11 rounded-full hover:bg-black/5 flex items-center justify-center">${ic('x')}</button>
   <div class="flex items-center gap-2 pr-10"><span class="text-ink">${ic('puzzle','w-6 h-6')}</span><h2 id="stTitle" class="font-display font-bold text-2xl">AI Studio</h2></div>
   <p class="text-sm text-muted-brown mt-1 mb-4">Make a brand-new image from a description, or upload a photo and change it with simple instructions.${demo?' <b class="text-coral">Demo mode: sample results.</b>':(ST.left!=null?' '+ST.left+' left today.':'')}</p>
   <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-5">${modeBtn('create','Create from a description','Make a completely new image from words')}${modeBtn('edit','Upload and edit a photo','Transform your own photo with instructions')}</div>
   <div class="grid md:grid-cols-2 gap-6"><div>${form}<p id="stErr" class="sr-only" aria-live="polite"></p><div id="tsBox" class="mt-2"></div><p class="text-xs text-muted-brown mt-4">Uploaded photos are sent to our image partner to create your result. Results are stored temporarily and deleted automatically. See our <a href="/privacy" class="underline">Privacy Policy</a>.</p></div><div>${out}</div></div></div>`;
}
function stRender(){const w=document.querySelector('[data-stwrap]');if(!w)return;const sc=w.scrollTop;const fl=document.activeElement&&document.activeElement.id;w.parentElement.innerHTML=studioHTML();const n=document.querySelector('[data-stwrap]');if(n)n.scrollTop=sc;if(fl&&document.getElementById(fl))document.getElementById(fl).focus()}
function openStudio(styleId){ST.style=styleId||null;ST.res=null;ST.busy=false;ST.err='';modal(studioHTML(),'z-[85] !items-end sm:!items-center !p-0 sm:!p-4');setTimeout(()=>document.querySelector('[data-stwrap] textarea')?.focus(),50)}
function prepPhoto(file){return new Promise((res,rej)=>{
  if(!/^image\/(jpeg|png|webp)$/.test(file.type))return rej(new Error('Please choose a JPG, PNG or WEBP photo.'));
  const rd=new FileReader();rd.onload=()=>{const im=new Image();im.onload=()=>{const k=Math.min(1,1600/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);c.getContext('2d').drawImage(im,0,0,c.width,c.height);res(c.toDataURL('image/jpeg',.9))};im.onerror=()=>rej(new Error('That image could not be read.'));im.src=rd.result};rd.onerror=()=>rej(new Error('That file could not be read.'));rd.readAsDataURL(file)})}
function loadTurnstile(){return window.turnstile?Promise.resolve():new Promise((res,rej)=>{if(document.getElementById('tsjs'))return setTimeout(()=>res(),800);const s=document.createElement('script');s.id='tsjs';s.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';s.onload=()=>res();s.onerror=()=>rej(new Error('Could not load the human check. Please check your connection and try again.'));document.head.appendChild(s)})}
async function stToken(){
  if(!API.siteKey)return 'dev-token-none';
  await loadTurnstile();
  return new Promise((res,rej)=>{
    const opts={sitekey:API.siteKey,appearance:'interaction-only',callback:t=>res(t),'error-callback':c=>{console.warn('Turnstile error',c);rej(new Error('The human check failed (code '+c+'). Please try again.'));return true},'timeout-callback':()=>rej(new Error('The human check expired. Please try again.'))};
    const box=$('#tsBox');if(!box)return rej(new Error('closed'));
    if(ST.wid!==undefined&&box.childElementCount){turnstile.reset(ST.wid)}else{ST.wid=turnstile.render(box,opts)}
  });
}
function demoResult(kind,body){
  const sid=ST.style&&REAL.has(ST.style)?ST.style:'hero';
  let f=`/assets/${sid}-p.webp`;
  if(kind==='edit'&&body.template==='xmas')f='/assets/beaglexmas-p.webp';
  if((kind==='edit'&&body.template==='astronaut')||(kind==='generate'&&/astronaut|space/i.test(body.prompt||'')))f='/assets/corgispace-p.webp';
  if(kind==='generate'&&body.aspect==='4:3')f=`/assets/${sid}-l.webp`;
  return {id:null,url:f,kind,demo:true,remaining:null};
}
async function stCall(kind,body){
  if(!API.url){await new Promise(r=>setTimeout(r,2200));return demoResult(kind,body)}
  const token=await stToken();
  let r;try{r=await fetch(API.url.replace(/\/$/,'')+'/api/'+kind,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({...body,turnstile:token})})}catch(e){throw new Error('We could not reach the server. Please check your connection and try again.')}
  const j=await r.json().catch(()=>({}));
  if(!r.ok)throw new Error(j.message||'Something went wrong. Please try again.');
  return j;
}
function stStartProgress(){
  const bar=document.getElementById('stBar');if(bar)requestAnimationFrame(()=>requestAnimationFrame(()=>{bar.style.width='92%'}));
  clearInterval(ST.pt);ST.pt=setInterval(()=>{ST.step++;const m=document.getElementById('stMsg');if(m)m.textContent=['Sending your request','Creating your image','Adding the finishing details'][Math.min(ST.step,2)]},5000);
}
async function stRun(){
  if(ST.busy)return; ST.err='';
  let kind,body;
  if(ST.mode==='create'){
    ST.prompt=(document.getElementById('stPrompt')?.value??ST.prompt);
    if(ST.prompt.trim().length<3){ST.err='Please describe your picture first.';return stRender()}
    kind='generate';body={prompt:ST.prompt.trim(),aspect:ST.aspect};
  }else{
    ST.instr=(document.getElementById('stInstr')?.value??ST.instr);
    const ins=ST.instr.trim();
    if(!ST.img){ST.err='Choose a photo first.';return stRender()}
    if(!ST.look&&ins.length<3){ST.err='Pick a look or describe the change you want.';return stRender()}
    kind='edit';body=ST.fromResult&&ST.res&&ST.res.id?{imageId:ST.res.id}:{image:ST.img};
    if(ST.look)body.template=ST.look; if(ins)body.instruction=ins;
  }
  ST.busy=true;ST.step=0;stRender();stStartProgress();
  try{const out=await stCall(kind,body);ST.res=out;if(out.remaining!=null)ST.left=out.remaining}
  catch(e){ST.err=e.message==='closed'?'':e.message}
  clearInterval(ST.pt);ST.busy=false;stRender();
}
async function stUpscale(){
  if(ST.busy||!ST.res)return;ST.err='';
  if(!ST.res.id&&API.url){ST.err='Print preparation works on images made in the studio.';return stRender()}
  ST.busy=true;ST.step=0;stRender();stStartProgress();
  try{const out=await stCall('upscale',{imageId:ST.res.id,factor:2});ST.res=out;if(out.remaining!=null)ST.left=out.remaining;toast(API.url?'Print-ready version created':'Demo mode: print preparation needs the live server')}
  catch(e){ST.err=e.message==='closed'?'':e.message}
  clearInterval(ST.pt);ST.busy=false;stRender();
}
document.addEventListener('click',e=>{
  const t=e.target.closest('[data-st]');if(!t)return;const a=t.dataset.st;
  if(a==='open')openStudio(t.dataset.style);
  else if(a==='mode'){ST.mode=t.dataset.mode;ST.err='';stRender()}
  else if(a==='example'){ST.prompt=t.dataset.text;stRender();document.getElementById('stPrompt')?.focus()}
  else if(a==='look'){ST.look=ST.look===t.dataset.look?null:t.dataset.look;stRender()}
  else if(a==='run')stRun();
  else if(a==='up')stUpscale();
  else if(a==='again'&&ST.res){ST.mode='edit';ST.img=ST.res.url;ST.fromResult=true;ST.look=null;ST.instr='';ST.err='';stRender()}
  else if(a==='use'&&ST.res){const sid=ST.style||'hero';clearInterval(ST.pt);document.querySelectorAll('[data-modal]').forEach(m=>m.remove());startGen(sid,ST.res.url)}
});
document.addEventListener('input',e=>{
  if(e.target.id==='stPrompt')ST.prompt=e.target.value;
  if(e.target.id==='stInstr')ST.instr=e.target.value;
});
document.addEventListener('change',async e=>{
  if(e.target.name==='stAsp')ST.aspect=e.target.value;
  if(e.target.id!=='stFile'||!e.target.files[0])return;
  try{ST.img=await prepPhoto(e.target.files[0]);ST.fromResult=false;ST.err='';stRender()}catch(err){ST.err=err.message;stRender()}
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.querySelector('[data-stwrap]')){clearInterval(ST.pt);document.querySelectorAll('[data-modal]').forEach(m=>m.remove())}});
