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
 try{wanted=localStorage.getItem('daeverwoven.music')!=='off';}catch(_){}
 function rememberMusic(on){try{localStorage.setItem('daeverwoven.music',on?'on':'off');}catch(_){}}
 const toggle=()=>document.querySelector('[data-audio-toggle]');
 function reflect(){const b=toggle();if(!b)return;const l=b.querySelector('[data-audio-state]');const audible=playing&&!audio.paused&&!audio.ended;b.setAttribute('aria-pressed',String(audible));b.classList.toggle('audio-toggle--on',audible);b.dataset.playback=audible?'on':'off';if(l)l.textContent=audible?b.dataset.textOn:b.dataset.textOff;b.title=b.getAttribute('aria-label');}
 audio.volume=.5;audio.loop=false;audio.preload='auto';audio.autoplay=wanted;
 if(audio.src!==tracks[0])audio.src=tracks[0];
 // The playing event or successful play() promise confirms actual playback.
 playing=false;
 function started(){if(!wanted){audio.pause();return;}const first=!playing;playing=true;blocked=false;reflect();if(first)getTrack((idx+1)%tracks.length).catch(()=>{});}
 audio.addEventListener('playing',started);
 async function start(){if(!wanted||playing||changing)return;const attempt=++seq;try{await audio.play();if(!wanted){audio.pause();return;}started();}catch(err){if(attempt===seq&&wanted&&!playing){blocked=err?.name==='NotAllowedError';if(blocked){audio.autoplay=false;}reflect();}}}
 function stop(){wanted=false;rememberMusic(false);++seq;audio.autoplay=false;audio.pause();playing=false;blocked=false;reflect();}
 audio.addEventListener('ended',async()=>{playing=false;reflect();changing=true;idx=(idx+1)%tracks.length;try{audio.src=await getTrack(idx);changing=false;if(wanted)start();}catch(_){changing=false;reflect();}});
 audio.addEventListener('error',()=>{playing=false;reflect();});
 audio.addEventListener('pause',()=>{if(!audio.ended){playing=false;reflect();}});
 // Retry only on a genuine user activation; respect an explicit mute.
 function retryAutoplay(e){if(!e.isTrusted||!wanted||playing||changing)return;if(e.target instanceof Element&&e.target.closest('[data-audio-toggle]'))return;start();}
 document.addEventListener('click',retryAutoplay,true);
 document.addEventListener('keydown',retryAutoplay,true);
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
 document.addEventListener('click',e=>{const b=e.target.closest('[data-audio-toggle]');if(b){e.preventDefault();if(playing&&!audio.paused&&!audio.ended)stop();else{wanted=true;rememberMusic(true);audio.autoplay=true;start();reflect();}return;}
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
 style.textContent='.ew-local-glint{position:fixed!important;display:block!important;z-index:1100;pointer-events:none!important;margin:0!important;padding:0!important;border:0!important;transform:translate(-50%,-50%);border-radius:50%;background:radial-gradient(ellipse at center,#fff 0%,#fff8df 8%,var(--ew-glint-tint) 22%,transparent 70%);opacity:0}.ew-local-glint:after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,transparent,#fff 50%,transparent) center/100% 5% no-repeat,linear-gradient(0deg,transparent,#fff 50%,transparent) center/5% 100% no-repeat}';
 document.head.append(style);
 const groups=[
 // Banner glints deferred until the new approved banner and its effect coordinates are reviewed.
 ['.brand .brand-wordmark',[[7.2,32],[50,72],[93,32]],[[22,26],[39,27],[64,26],[80,27]]],
 ['.ornate-btn,.header-end>.audio-toggle,.header-end>.lang,.header-end>.mobile-menu>summary',[[2,50],[98,50]],[[19,2],[48,2],[77,2],[21,98],[70,98]]],
 ['.feature-card,.status-inline,.highlight-panel',[[3,5],[97,5],[3,95],[97,95]],[[25,2],[75,2],[25,98],[75,98]]],
 ['.hero .ruby-subtitle',[[12,50],[30,50],[48,50],[67,50],[86,50]],[[14,37],[33,37],[52,37],[72,37],[88,37]]],
 ['.ornament img,.ew928-divider',[[45.67,50],[50,50],[54.33,50]],[[8,50],[19,50],[32,50],[68,50],[81,50],[92,50]]]];
 const last=[null,null];
 function prepareDividers(){document.querySelectorAll('.statement,.section,.interior-hero').forEach(el=>{if(el.querySelector(':scope > .ew928-divider'))return;const im=document.createElement('img');im.className='ew928-divider';im.alt='';im.setAttribute('aria-hidden','true');im.src='/DA_EVERWOVEN/assets/divider-928.svg';if(el.matches('.interior-hero'))el.append(im);else el.prepend(im);});}
 prepareDividers();new MutationObserver(prepareDividers).observe(document.body,{childList:true,subtree:true});
 function flash(kind){
  if(document.hidden||motion.matches)return;
  const candidates=[];
  for(const [sel,ruby,gold,large] of groups)document.querySelectorAll(sel).forEach((el,j)=>{
   const b=el.getBoundingClientRect();if(b.width<8||b.height<8||b.bottom<=0||b.top>=innerHeight||getComputedStyle(el).visibility==='hidden')return;
   (kind===0?ruby:gold).forEach(([px,py],i)=>{const x=b.left+b.width*px/100,y=b.top+b.height*py/100,key=sel+'|'+j+'|'+i;
    if(key===last[kind]||x<0||x>innerWidth||y<0||y>innerHeight)return;
    const hit=document.elementFromPoint(x,y);if(hit&&hit!==el&&!el.contains(hit)&&!hit.contains(el))return;
    candidates.push({x,y,key,large});
   });
  });
  if(!candidates.length)return;
  const preferred=candidates.filter(c=>/ornament img|ew928-divider|brand-wordmark/.test(c.key));const pool=preferred.length&&Math.random()<.55?preferred:candidates;
  const c=pool[Math.floor(Math.random()*pool.length)];last[kind]=c.key;
  const s=document.createElement('span');s.className='ew-local-glint';s.setAttribute('aria-hidden','true');
  const size=c.large?rand(10,23):rand(5,11);
  Object.assign(s.style,{left:c.x+'px',top:c.y+'px',width:size+'px',height:size+'px'});
  s.style.setProperty('--ew-glint-tint',kind===0?'#ff88b4aa':'#ffd57baa');
  document.body.append(s);
  const a=s.animate([{opacity:0,transform:'translate(-50%,-50%) scale(.4)'},{opacity:rand(.65,1),transform:'translate(-50%,-50%) scale(1)',offset:.32},{opacity:0,transform:'translate(-50%,-50%) scale(.65)'}],{duration:rand(350,850),easing:'ease-in-out'});
  a.onfinish=()=>s.remove();a.oncancel=()=>s.remove();
 }
 function loop(kind){flash(kind);setTimeout(()=>loop(kind),kind===0?rand(420,1400):rand(700,2100));}
 const clear=()=>document.querySelectorAll('.ew-local-glint').forEach(el=>el.remove());
 addEventListener('scroll',clear,{passive:true});addEventListener('resize',clear,{passive:true});
 if(typeof Element.prototype.animate==='function'){setTimeout(()=>loop(0),500);setTimeout(()=>loop(1),900);}
})();
