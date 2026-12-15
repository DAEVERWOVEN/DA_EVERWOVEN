"use strict";
/* DA EVERWOVEN - public website music and download support.
   This website does not authenticate visitors with Google.
   An API key is optional; when supplied it must be browser-referrer restricted
   and API restricted to Google Drive API.
*/
const DA_SITE = {
  fileId: "1C5AY42CF7PQ6Wn52yVNfYnSEj3NTzsGx",
  folderId: "1aBBBQ98PW-Z27yMna14Dv4Wbig6ooo4u",
  driveApiKey: "" // Optional: required only to auto-detect newly uploaded *separate* APKs.
};
const daFileLink = id => `https://drive.google.com/uc?export=download&id=${encodeURIComponent(id)}`;

// When the APK is replaced via Drive > Manage versions > Upload new version,
// the original file ID and public URL remain the same. No API key is needed.
async function detectLatestPublicApk() {
  if (!DA_SITE.driveApiKey) return;
  const q = `'${DA_SITE.folderId}' in parents and trashed = false`;
  const url = new URL('https://www.googleapis.com/drive/v3/files');
  url.searchParams.set('key', DA_SITE.driveApiKey);
  url.searchParams.set('q', q);
  url.searchParams.set('pageSize', '100');
  url.searchParams.set('fields', 'nextPageToken,files(id,name,modifiedTime,size,mimeType,webViewLink)');
  url.searchParams.set('orderBy', 'modifiedTime desc');
  try {
    const result = await fetch(url.toString(), { mode: 'cors', cache: 'no-cache' });
    if (!result.ok) return; // Safe fallback to the known public file URL.
    const data = await result.json();
    const files = (data.files || []).filter(x => /\.apk$/i.test(x.name || '') && x.id);
    if (!files.length) return;
    // The folder might contain backups; pick the most recently modified APK.
    files.sort((a,b) => Date.parse(b.modifiedTime || 0)-Date.parse(a.modifiedTime || 0));
    const latest = files[0];
    document.querySelectorAll('[data-apk-link]').forEach(a => a.href = daFileLink(latest.id));
    const info = document.querySelector('[data-release-meta]');
    if (info) {
      const date = latest.modifiedTime ? new Date(latest.modifiedTime).toLocaleDateString(document.documentElement.lang) : '';
      info.textContent = `${latest.name}${date ? ' · '+date : ''}`;
    }
  } catch (_) { /* Static link remains available. */ }
}
detectLatestPublicApk();

// Keep a single audio element alive across every internal page and language switch.
(() => {
 const audio=document.getElementById('da-theme-audio');
 const script=document.querySelector('script[src*="site.js"]');
 if(!audio||!script)return;
 const root=new URL('../',script.src), assetRoot=new URL('assets/',root);
 const parts={"2":["audio/theme-2-00.bin","audio/theme-2-01.bin","audio/theme-2-02.bin","audio/theme-2-03.bin","audio/theme-2-04.bin","audio/theme-2-05.bin","audio/theme-2-06.bin","audio/theme-2-07.bin","audio/theme-2-08.bin"],"3":["audio/theme-3-00.bin","audio/theme-3-01.bin","audio/theme-3-02.bin","audio/theme-3-03.bin","audio/theme-3-04.bin","audio/theme-3-05.bin","audio/theme-3-06.bin","audio/theme-3-07.bin","audio/theme-3-08.bin"]}; const tracks=[new URL('da-universe-theme.mp3',assetRoot).href,null,null];
 async function getTrack(i){if(tracks[i])return tracks[i];const files=parts[String(i+1)];const buffers=await Promise.all(files.map(async p=>{const r=await fetch(new URL(p,assetRoot));if(!r.ok)throw Error('Audio part unavailable');return r.arrayBuffer();}));return tracks[i]=URL.createObjectURL(new Blob(buffers,{type:'audio/mpeg'}));}
 let wanted=true,playing=false,idx=0,seq=0,pending=null,blocked=false,changing=false;
 // Music defaults to enabled on a fresh visit. An explicit mute lasts for this document,
 // including all soft-navigation routes. Do not restore stale mute flags from old builds.
 const toggle=()=>document.querySelector('[data-audio-toggle]');
 function reflect(){const b=toggle();if(!b)return;const l=b.querySelector('[data-audio-state]');const audible=playing&&!audio.paused&&!audio.ended;b.setAttribute('aria-pressed',String(audible));b.classList.toggle('audio-toggle--on',audible);b.dataset.playback=audible?'on':'off';if(l)l.textContent=audible?b.dataset.textOn:b.dataset.textOff;b.title=b.getAttribute('aria-label');}
 audio.volume=.5;audio.muted=false;audio.loop=false;audio.preload='auto';audio.autoplay=wanted;
 if(audio.src!==tracks[0])audio.src=tracks[0];
 // The playing event or successful play() promise confirms actual playback.
 playing=false;
 function started(){if(!wanted){audio.pause();return;}const first=!playing;playing=true;blocked=false;reflect();if(first)getTrack((idx+1)%tracks.length).catch(()=>{});}
 audio.addEventListener('playing',started);
 async function start(){if(!wanted||playing||changing)return;const attempt=++seq;try{await audio.play();if(!wanted){audio.pause();return;}started();}catch(err){if(attempt===seq&&wanted&&!playing){blocked=err?.name==='NotAllowedError';if(blocked){audio.autoplay=false;}reflect();}}}
 function stop(){wanted=false;++seq;audio.autoplay=false;audio.pause();playing=false;blocked=false;reflect();}
 audio.addEventListener('ended',async()=>{playing=false;reflect();changing=true;idx=(idx+1)%tracks.length;try{audio.src=await getTrack(idx);changing=false;if(wanted)start();}catch(_){changing=false;reflect();}});
 audio.addEventListener('error',()=>{playing=false;blocked=false;reflect();});
 audio.addEventListener('pause',()=>{if(!audio.ended){playing=false;reflect();}});
 // Retry only on a genuine user activation; respect an explicit mute.
 function retryAutoplay(e){if(!e.isTrusted||!wanted||playing||changing)return;if(e.target instanceof Element&&e.target.closest('[data-audio-toggle]'))return;start();}
 document.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse')retryAutoplay(e);},true);
 document.addEventListener('pointerup',e=>{if(e.pointerType!=='mouse')retryAutoplay(e);},true);
 document.addEventListener('click',retryAutoplay,true);
 document.addEventListener('keydown',retryAutoplay,true);
 addEventListener('pageshow',()=>{if(wanted&&!playing&&!changing)start();});
 function prepareCaps(scope=document){scope.querySelectorAll('.dropcap img').forEach(img=>{const cap=img.closest('.dropcap');const show=()=>{if(img.naturalWidth>0)cap.classList.add('cap-ready');};if(img.complete)show();else img.addEventListener('load',show,{once:true});img.addEventListener('error',()=>cap.classList.remove('cap-ready'),{once:true});});}
 prepareCaps();
 reflect();start();
 // Only the page shell is swapped. The audio element never leaves the document.
 async function navigate(destination,addHistory){const url=new URL(destination,location.href);if(pending)pending.abort();const ctl=new AbortController();pending=ctl;try{
 const response=await fetch(url.href,{signal:ctl.signal});if(!response.ok)throw Error('Navigation failed');
 const doc=new DOMParser().parseFromString(await response.text(),'text/html'),next=doc.querySelector('.page-shell'),current=document.querySelector('.page-shell');if(!next||!current||ctl.signal.aborted)throw Error('Invalid page');
 if(addHistory)history.pushState({daUniverse:true},'',url.href);
 current.replaceWith(next);document.title=doc.title;document.documentElement.lang=doc.documentElement.lang;
 const sel='link[rel="canonical"],link[hreflang],meta[name="description"],meta[property^="og:"],meta[name^="twitter:"],script[type="application/ld+json"]';document.head.querySelectorAll(sel).forEach(e=>e.remove());doc.head.querySelectorAll(sel).forEach(e=>document.head.append(document.importNode(e,true)));
 prepareCaps(next);if(url.hash){let target;try{target=document.getElementById(decodeURIComponent(url.hash.slice(1)));}catch(_){}if(target)target.scrollIntoView({behavior:'instant',block:'start'});else window.scrollTo(0,0);}else window.scrollTo(0,0);reflect();detectLatestPublicApk();
 }catch(e){if(e.name!=='AbortError')location.assign(url.href);}finally{if(pending===ctl)pending=null;}}
 history.scrollRestoration='manual';
 document.addEventListener('click',e=>{const b=e.target.closest('[data-audio-toggle]');if(b){e.preventDefault();if(playing&&!audio.paused&&!audio.ended)stop();else{wanted=true;audio.autoplay=true;start();reflect();}return;}
 const l=e.target.closest('a[href]');if(!l||e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey||l.hasAttribute('download')||(l.target&&l.target!=='_self'))return;
 const u=new URL(l.href,location.href);if(u.origin!==location.origin||!u.pathname.startsWith(root.pathname)||!(u.pathname.endsWith('.html')||u.pathname===root.pathname||u.pathname===root.pathname+'en/'))return;
 if(u.href===location.href)return;e.preventDefault();navigate(u,true);});
 window.addEventListener('popstate',()=>navigate(location.href,false));
})();



/* Independent local gold and ruby glints; no geometry mutations. */
(()=>{
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 const rand=(a,b)=>a+Math.random()*(b-a);
 const style=document.createElement('style');
 style.textContent='.ew-local-glint{position:fixed!important;display:block!important;z-index:1100;pointer-events:none!important;margin:0!important;padding:0!important;border:0!important;transform:translate(-50%,-50%);border-radius:50%;background:radial-gradient(ellipse at center,#fffdf0dd 0%,var(--ew-glint-tint) 18%,var(--ew-glint-soft) 38%,transparent 72%);opacity:0;mix-blend-mode:screen}.ew-local-glint:after{content:"";position:absolute;inset:12%;border-radius:50%;background:radial-gradient(ellipse 50% 8% at center,#fff9eab0,transparent),radial-gradient(ellipse 8% 50% at center,#fff9eab0,transparent)}';
 document.head.append(style);
 // Geometry is mapped from the actual 928 divider and the original 9-slice frame textures.
 // No glints on wordmarks, subtitle lettering or other text. Re-enable their decorative
 // gems only after the replacement art has been approved and its gem coordinates measured.
 const groups=[
 {selector:'.ornate-btn',type:'frame',pseudo:'::after',source:[1864,558],slice:[120,160],ruby:[[69,286],[1793,284]],gold:[[466,18],[932,18],[1398,18],[466,528],[932,528],[1398,528]]},
 {selector:'.header-end>.audio-toggle,.header-end>.lang',type:'frame',pseudo:'::after',source:[1864,558],slice:[120,160],ruby:[[69,286],[1793,284]],gold:[[466,18],[932,18],[1398,18],[466,528],[932,528],[1398,528]]},
 {selector:'.feature-card,.status-inline,.highlight-panel',type:'frame',pseudo:'::before',source:[1420,662],slice:[90,90],ruby:[[76,38],[1344,38],[76,624],[1343,624]],gold:[[355,27],[710,27],[1065,27],[355,628],[710,628],[1065,628]]}
 ];
 function sliceMap(p,src,cut,dst,edgeA,edgeB){
  if(p<=cut)return p/cut*edgeA;
  if(p>=src-cut)return dst-(src-p)/cut*edgeB;
  return edgeA+(p-cut)/(src-2*cut)*(dst-edgeA-edgeB);
 }
 function locate(el,g,px,py){
  const b=el.getBoundingClientRect();
  if(g.type==='divider'){
   // object-fit:contain can letterbox the SVG; map its intrinsic 1200 x 88 viewBox.
   const scale=Math.min(b.width/1200,b.height/88);
   return [b.left+(b.width-1200*scale)/2+px*scale,b.top+(b.height-88*scale)/2+py*scale];
  }
  const s=getComputedStyle(el,g.pseudo);
  if(s.display==='none'||s.content==='none'||s.borderImageSource==='none')return null;
  const [top,right,bottom,left]=['top','right','bottom','left'].map(k=>parseFloat(s[k])||0);
  const [bt,br,bb,bl]=['Top','Right','Bottom','Left'].map(k=>parseFloat(s['border'+k+'Width'])||0);
  const w=b.width-left-right,h=b.height-top-bottom;
  if(w<=bl+br||h<=bt+bb)return null;
  return [b.left+left+sliceMap(px,g.source[0],g.slice[1],w,bl,br),b.top+top+sliceMap(py,g.source[1],g.slice[0],h,bt,bb)];
 }
 // Sample the actual displayed artwork, including the responsive portrait source.
 // Restrict the banner to its ornamental perimeter and lower wordmark zone.
 const artCache=new WeakMap();
 function artPoints(im,kind){
  if(!im.complete||!im.naturalWidth)return [];
  let cache=artCache.get(im);
  if(!cache||cache.src!==im.currentSrc){
   const w=Math.min(480,im.naturalWidth),h=Math.max(1,Math.round(im.naturalHeight*w/im.naturalWidth));
   const c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d',{willReadFrequently:true});
   if(!ctx)return [];
   let d;try{ctx.drawImage(im,0,0,w,h);d=ctx.getImageData(0,0,w,h).data;}catch(_){return [];}
   const points=[[],[]],banner=!!im.closest('.hero-art-approved'),brand=!!im.closest('.brand-wordmark');
   for(let y=2;y<h-2;y+=2)for(let x=2;x<w-2;x+=2){
    const u=x/w,v=y/h,i=(y*w+x)*4,r=d[i],g=d[i+1],b=d[i+2];
    if(d[i+3]<225)continue;
    if(banner&&u>.065&&u<.935&&v>.09&&v<.70)continue;
    const gold=r>185&&g>105&&g>r*.55&&b<g*.85&&r>b*1.25;
    const ruby=r>115&&g<r*.43&&b<r*.48&&g>8&&(!brand||(Math.abs(u-.5)<.038&&(Math.abs(v-.29)<.075||Math.abs(v-.73)<.075)));
    if(!gold&&!ruby)continue;
    // Keep red reflections on gem-like highlights close to bright gold or white facets,
    // not on the general red leather or cloth.
    if(ruby){
     let nearby=false;for(let dy=-2;dy<=2;dy+=2)for(let dx=-2;dx<=2;dx+=2){const j=((y+dy)*w+x+dx)*4;if(d[j]>205&&d[j+1]>125&&d[j+2]<d[j+1]*.95)nearby=true;}
     if(!nearby&&!brand)continue;
     if(banner&&u>.13&&u<.87&&v>.12&&v<.83)continue;
    }
    if(gold)points[1].push([u,v]);else points[0].push([u,v]);
   }
   cache={src:im.currentSrc,points};artCache.set(im,cache);
  }
  return cache.points[kind];
 }
 const last=[null,null];
 function prepareDividers(){
  document.querySelectorAll('.statement,.section,.interior-hero').forEach(el=>{
   if(el.querySelector(':scope > .ew928-divider'))return;
   const legal=/(privacy|terms)\.html$/i.test(location.pathname);
   const variant=el.matches('.section')?'heavy':el.matches('.statement')?'fine':legal?'fine':/download\.html$/i.test(location.pathname)?'long':'crown';
   const im=document.createElement('img');im.className='ew928-divider ew928-divider--'+variant;im.alt='';im.setAttribute('aria-hidden','true');im.src='/DA_EVERWOVEN/assets/divider-dwarven-'+variant+'.webp?v=434-approved';
   if(el.matches('.interior-hero'))el.append(im);else el.prepend(im);
  });
 }
 prepareDividers();
 new MutationObserver(records=>{if(records.some(r=>Array.from(r.addedNodes).some(n=>n.nodeType===1&&(n.matches('.page-shell,.section,.statement,.interior-hero')||n.querySelector('.section,.statement,.interior-hero')))))prepareDividers();}).observe(document.body,{childList:true,subtree:true});
 function flash(kind,brandOnly=false){
  if(document.hidden||motion.matches)return;
  const candidates=[];
  if(!brandOnly)for(const g of groups)document.querySelectorAll(g.selector).forEach((el,j)=>{
   const b=el.getBoundingClientRect();if(b.width<8||b.height<8||b.bottom<=0||b.top>=innerHeight||getComputedStyle(el).visibility==='hidden')return;
   (kind===0?g.ruby:g.gold).forEach(([px,py],i)=>{
    const p=locate(el,g,px,py);if(!p)return;
    const [x,y]=p,key=g.selector+'|'+j+'|'+i;
    if(key===last[kind]||x<0||x>=innerWidth||y<0||y>=innerHeight)return;
    const hit=document.elementFromPoint(x,y);if(!hit||(!el.contains(hit)&&!hit.contains(el)))return;
    candidates.push({x,y,key,large:false});
   });
  });
  document.querySelectorAll(brandOnly?'.site-header .brand-wordmark img':'.ew-unused-glint-target').forEach((im,j)=>{
   const b=im.getBoundingClientRect();if(b.width<8||b.height<5||b.bottom<=0||b.top>=innerHeight)return;
   const pts=artPoints(im,kind);if(!pts.length)return;
   const scale=Math.min(b.width/im.naturalWidth,b.height/im.naturalHeight),w=im.naturalWidth*scale,h=im.naturalHeight*scale;
   for(let n=0;n<Math.min(36,pts.length);n++){const k=Math.floor(Math.random()*pts.length),[u,v]=pts[k],x=b.left+(b.width-w)/2+u*w,y=b.top+(b.height-h)/2+v*h,key='art|'+j+'|'+k;if(key===last[kind]||x<0||x>=innerWidth||y<0||y>=innerHeight)continue;const hit=document.elementFromPoint(x,y);if(!hit||!hit.contains(im)&&!im.contains(hit))continue;candidates.push({x,y,key,large:!im.closest('.brand-wordmark'),art:true});}
  });
  if(!candidates.length)return;
  const art=candidates.filter(c=>c.art),frames=candidates.filter(c=>!c.art);
  const pool=art.length&&frames.length?(Math.random()<.50?art:frames):candidates;
  const c=pool[Math.floor(Math.random()*pool.length)];last[kind]=c.key;
  const s=document.createElement('span');s.className='ew-local-glint';s.setAttribute('aria-hidden','true');
  const size=brandOnly?rand(8,14):c.large?rand(13,25):rand(7,15);
  Object.assign(s.style,{left:c.x+'px',top:c.y+'px',width:size+'px',height:size+'px'});
  s.style.setProperty('--ew-glint-tint',kind===0?'#ff3a12b0':'#ffe5a2b0');
  s.style.setProperty('--ew-glint-soft',kind===0?'#f51b0038':'#ffd56845');
  document.body.append(s);
  const a=s.animate([{opacity:0,transform:'translate(-50%,-50%) scale(.4)'},{opacity:brandOnly?rand(.72,.95):rand(.48,.83),transform:'translate(-50%,-50%) scale(1)',offset:.32},{opacity:0,transform:'translate(-50%,-50%) scale(.65)'}],{duration:rand(1000,1800),easing:'ease-in-out'});
  a.onfinish=()=>s.remove();a.oncancel=()=>s.remove();
 }
 function loop(kind){flash(kind);setTimeout(()=>loop(kind),kind===0?rand(470,950):rand(260,620));}
 const clear=()=>document.querySelectorAll('.ew-local-glint').forEach(el=>el.remove());
 addEventListener('scroll',clear,{passive:true});addEventListener('resize',clear,{passive:true});
 // Dedicated brand lighting, composited strictly within the approved art's alpha.
 // No continuous bands, no global brightness oscillation, no permanent highlight.
 let brandState=null;
 function brandFrame(now){
  requestAnimationFrame(brandFrame);
  const im=document.querySelector('.site-header .brand-wordmark img');
  if(!im||!im.complete||!im.naturalWidth)return;
  if(!brandState||brandState.im!==im||brandState.src!==im.currentSrc){
   const host=im.closest('.brand-wordmark');host.querySelectorAll('.ew-brand-light').forEach(n=>n.remove());
   const c=document.createElement('canvas');c.className='ew-brand-light';c.setAttribute('aria-hidden','true');
   c.width=im.naturalWidth*2;c.height=im.naturalHeight*2;host.append(c);
   const gold=artPoints(im,1), ruby=artPoints(im,0);
   brandState={im,src:im.currentSrc,c,ctx:c.getContext('2d'),gold,ruby,active:[],nextGold:now,nextRuby:[now+220,now+800]};
  }
  const s=brandState,ctx=s.ctx;if(!ctx)return;
  const w=s.c.width,h=s.c.height;ctx.clearRect(0,0,w,h);
  if(document.hidden||motion.matches||!im.getBoundingClientRect().width){s.active=[];return;}
  s.active=s.active.filter(p=>now-p.start<p.life);
  function add(kind,zone){
   let pts=kind===1?s.gold:s.ruby.filter(p=>zone===0?p[1]<.5:p[1]>.5);
   if(kind===0&&!pts.length)pts=[[.5,zone===0?.285:.73]];
   if(!pts.length)return;
   let p=pts[Math.floor(Math.random()*pts.length)];
   // Independent position, radius, intensity and lifetime.
   s.active.push({x:p[0]*w,y:p[1]*h,start:now,life:rand(1050,1850),radius:h*(kind===1?rand(.11,.20):rand(.10,.16)),strength:kind===1?rand(.65,.94):rand(.6,.88),kind});
  }
  if(now>=s.nextGold){add(1);s.nextGold=now+rand(210,380);}
  for(let zone=0;zone<2;zone++){if(now>=s.nextRuby[zone]){add(0,zone);s.nextRuby[zone]=now+rand(1250,2400);}}
  ctx.globalCompositeOperation='source-over';
  for(const p of s.active){
   const t=(now-p.start)/p.life,alpha=Math.pow(Math.sin(Math.PI*t),1.55)*p.strength;
   if(alpha<=0)continue;
   ctx.save();ctx.translate(p.x,p.y);ctx.scale(1.55,1);
   const g=ctx.createRadialGradient(0,0,0,0,0,p.radius);
   g.addColorStop(0,p.kind===1?'rgba(255,252,225,1)':'rgba(255,235,192,1)');
   g.addColorStop(.18,p.kind===1?'rgba(255,224,141,.78)':'rgba(255,54,18,.88)');
   g.addColorStop(.55,p.kind===1?'rgba(255,193,60,.23)':'rgba(222,15,0,.32)');
   g.addColorStop(1,'rgba(255,140,0,0)');
   ctx.globalAlpha=alpha;ctx.fillStyle=g;ctx.fillRect(-p.radius,-p.radius,p.radius*2,p.radius*2);ctx.restore();
  }
  ctx.globalAlpha=1;ctx.globalCompositeOperation='destination-in';ctx.drawImage(im,0,0,w,h);ctx.globalCompositeOperation='source-over';
 }
 if(typeof Element.prototype.animate==='function'){setTimeout(()=>loop(0),500);setTimeout(()=>loop(1),900);}
 if(typeof requestAnimationFrame==='function')requestAnimationFrame(brandFrame);
 // Banner and book title have their own independent, material-masked light channels.
 const materialStates=new Map();
 const heroSelectors=['.hero-art-approved picture img','.hero .ruby-subtitle img','.hero .ornament img','.ew928-divider'];
 const bannerGems=[[.024,.060,.016,.035],[.5,.061,.020,.045],[.975,.060,.016,.035],[.024,.922,.016,.038],[.5,.885,.024,.059],[.975,.922,.016,.038]];
 function makeMaterialState(im,banner){
  const divider=im.matches('.ew928-divider,.ornament img');
  const host=banner?im.closest('.hero-art-approved'):divider?im.parentElement:im.closest('.ruby-subtitle');
  const c=document.createElement('canvas');c.className='ew-material-light';c.setAttribute('aria-hidden','true');
  const w=Math.min(divider?650:1200,im.naturalWidth),h=Math.round(w*im.naturalHeight/im.naturalWidth);
  c.width=w;c.height=h;
  const source=document.createElement('canvas');source.width=w;source.height=h;
  const sc=source.getContext('2d',{willReadFrequently:true});if(!sc)return null;
  let data;try{sc.drawImage(im,0,0,w,h);data=sc.getImageData(0,0,w,h).data;}catch(e){return null;}
  const goldMask=document.createElement('canvas'),rubyMask=document.createElement('canvas');
  goldMask.width=rubyMask.width=w;goldMask.height=rubyMask.height=h;
  const gc=goldMask.getContext('2d'),rc=rubyMask.getContext('2d'),gd=gc.createImageData(w,h),rd=rc.createImageData(w,h);
  const pts={frame:[],word:[]};
  const dv=im.getAttribute('src')?.match(/divider-dwarven-(long|heavy|fine|crown|seal)/)?.[1];
  const gemY={long:.545,heavy:.50,fine:.524,crown:.69,seal:.553};
  const gems=banner?bannerGems:divider?[[.5,gemY[dv]||.53,.026,.24]]:[[.028,.51,.027,.32],[.974,.51,.027,.32]];
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const i=(y*w+x)*4,u=x/w,v=y/h,R=data[i],G=data[i+1],B=data[i+2],A=data[i+3];
   if(A<100)continue;
   const frame=banner&&(u<.034||u>.966||v<.059||v>.929||(Math.abs(u-.5)<.11&&v<.12));
   const word=banner?((u>.24&&u<.76&&v>.615&&v<.865)||(u>.19&&u<.81&&v>.738&&v<.917)):true;
   const gem=gems.find(g=>Math.abs(u-g[0])/g[2]+Math.abs(v-g[1])/g[3]<1);
   if((frame||word)&&!gem&&R>155&&G>84&&G/R>.52&&B/G<.79){
    const a=Math.min(255,Math.max(0,(G/R-.49)*1000))*A/255;
    gd.data[i]=gd.data[i+1]=gd.data[i+2]=255;gd.data[i+3]=a;
    if(x%3===0&&y%3===0&&a>145)(frame?pts.frame:pts.word).push([u,v]);
   }
   if(gem&&R>80&&G<R*.58){rd.data[i]=rd.data[i+1]=rd.data[i+2]=255;rd.data[i+3]=A;}
  }
  gc.putImageData(gd,0,0);rc.putImageData(rd,0,0);
  host.querySelectorAll(':scope > .ew-material-light').forEach(n=>n.remove());host.append(c);
  const temp=document.createElement('canvas');temp.width=w;temp.height=h;
  return {im,src:im.currentSrc,c,ctx:c.getContext('2d'),temp,tctx:temp.getContext('2d'),goldMask,rubyMask,pts,gems,active:[],nextFrame:0,nextWord:0,nextGem:gems.map((_,i)=>i*250),last:0,banner,divider};
 }
 function materialFrame(now){
  requestAnimationFrame(materialFrame);
  for(const [im,s] of materialStates)if(!im.isConnected||im.currentSrc!==s.src){s.c.remove();materialStates.delete(im);}
  if(document.hidden)return;
  for(const im of document.querySelectorAll(heroSelectors.join(','))){
   if(!im.complete||!im.naturalWidth)continue;
   let s=materialStates.get(im);if(!s){s=makeMaterialState(im,im.matches('.hero-art-approved picture img'));if(!s)continue;materialStates.set(im,s);}
   if(now-s.last<33)continue;s.last=now;
   const b=im.getBoundingClientRect(),hb=s.c.parentElement.getBoundingClientRect();
   Object.assign(s.c.style,{left:(b.left-hb.left)+'px',top:(b.top-hb.top)+'px',width:b.width+'px',height:b.height+'px'});
   const {ctx,tctx,temp,goldMask,rubyMask}=s,w=s.c.width,h=s.c.height;
   ctx.clearRect(0,0,w,h);
   if(motion.matches||b.bottom<0||b.top>innerHeight){s.active=[];continue;}
   s.active=s.active.filter(p=>now-p.start<p.life);
   function add(kind,point,radius){s.active.push({kind,x:point[0]*w,y:point[1]*h,radius,start:now,life:rand(1350,2350),power:rand(.82,1)});}
   function pick(list){return list[Math.floor(Math.random()*list.length)];}
   if(now>=s.nextFrame&&s.pts.frame.length){add(1,pick(s.pts.frame),w*rand(.018,.037));s.nextFrame=now+rand(170,330);}
   if(now>=s.nextWord&&s.pts.word.length){add(1,pick(s.pts.word),w*rand(.022,.043));s.nextWord=now+(s.divider?rand(270,550):rand(170,320));}
   for(let i=0;i<s.gems.length;i++)if(now>=s.nextGem[i]){
    const g=s.gems[i];add(0,[g[0]+rand(-.22,.22)*g[2],g[1]+rand(-.22,.22)*g[3]],w*g[2]*1.6);s.nextGem[i]=now+rand(1250,2600);
   }
   for(const kind of [0,1]){
    tctx.clearRect(0,0,w,h);tctx.globalCompositeOperation='source-over';
    for(const p of s.active)if(p.kind===kind){
     const a=Math.sin(Math.PI*(now-p.start)/p.life)*p.power;if(a<=0)continue;
     tctx.save();tctx.translate(p.x,p.y);tctx.scale(kind===1?1.65:1,1);
     const g=tctx.createRadialGradient(0,0,0,0,0,p.radius);
     g.addColorStop(0,kind===1?'rgba(255,255,235,1)':'rgba(255,210,157,1)');
     g.addColorStop(.22,kind===1?'rgba(255,229,133,.88)':'rgba(255,54,20,.92)');
     g.addColorStop(.60,kind===1?'rgba(255,198,50,.35)':'rgba(255,12,0,.35)');
     g.addColorStop(1,'rgba(255,150,0,0)');
     tctx.globalAlpha=a;tctx.fillStyle=g;tctx.fillRect(-p.radius,-p.radius,p.radius*2,p.radius*2);tctx.restore();
    }
    tctx.globalAlpha=1;tctx.globalCompositeOperation='destination-in';tctx.drawImage(kind===1?goldMask:rubyMask,0,0);tctx.globalCompositeOperation='source-over';ctx.drawImage(temp,0,0);
   }
  }
 }
 if(typeof requestAnimationFrame==='function')requestAnimationFrame(materialFrame);
 // Independent alpha-masked highlights for the three approved menu rubies.
 if(typeof Element.prototype.animate==='function')document.querySelectorAll('.menu-ruby-stack').forEach(stack=>{
  stack.querySelectorAll('.menu-ruby-light').forEach((light,index)=>{
   function sparkle(){
    if(!document.hidden&&!motion.matches&&stack.getBoundingClientRect().width>0){
     light.animate([{opacity:0},{opacity:rand(.75,1),offset:.38},{opacity:.28,offset:.73},{opacity:0}],{duration:rand(950,1650),easing:'ease-in-out'});
    }
    setTimeout(sparkle,rand(1750,2550));
   }
   setTimeout(sparkle,100+index*340);
  });
 });


})();

/* Native details keeps keyboard accessibility; delegated closing survives soft navigation. */
(()=>{
 document.addEventListener('click',e=>{
  if(!(e.target instanceof Element))return;
  for(const menu of document.querySelectorAll('.site-header .mobile-menu[open]')){
   if(!menu.contains(e.target)||e.target.closest('.mobile-dropdown a'))menu.open=false;
  }
 },true);
 document.addEventListener('keydown',e=>{
  if(e.key!=='Escape')return;
  const menu=document.querySelector('.site-header .mobile-menu[open]');
  if(!menu)return;
  menu.open=false;menu.querySelector('summary')?.focus();e.preventDefault();
 });
})();
