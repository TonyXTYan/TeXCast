/* loop.js: the looping add-on of the TeXCast HTML player (steps2html --loop).
   Part of TeXCast. LPPL 1.3c or later (see LICENSE).
   Each slide's steps play over and over by themselves, like a GIF: step 1, 2, .. the last,
   then step 1 again. A slide with one step stays as it is. A button (bottom right) and the L
   key stop and start it for the whole page; the choice is kept for the next visit. Stepping
   by hand (a click or a key) stops the loop on that slide until another slide is shown, so a
   reader can go through a figure at their own pace. With reduced motion asked for in the
   system settings, the loop starts stopped. */
(function(){
  const T=window.TeXCast,d=T&&T.deck;if(!d)return;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let saved=null;try{saved=localStorage.getItem('texcast-loop');}catch(e){}
  let on=saved?saved==='on':!reduced,held=-1,mine=false,timer=0;
  const every=+(T.loopSeconds||2.4)*1000;
  const css=document.createElement('style');
  css.textContent='.tc-loop{position:fixed;right:12px;bottom:12px;z-index:50;font:13px/1 system-ui,sans-serif;'+
    'padding:7px 11px;border-radius:16px;border:1px solid rgba(0,0,0,.25);background:rgba(255,255,255,.88);color:#222;cursor:pointer}'+
    '.tc-loop:focus-visible{outline:2px solid #2A78D6}@media print{.tc-loop{display:none}}';
  document.head.appendChild(css);
  const btn=document.createElement('button');btn.type='button';btn.className='tc-loop';
  function label(){btn.textContent=on?'❚❚ Pause':'▶ Play';btn.setAttribute('aria-pressed',String(on));
    btn.title=on?'Stop the figures looping (L)':'Loop the figures (L)';}
  function tick(){
    if(!on||(T.play&&T.play.busy&&T.play.busy()))return;const p=d.pos;if(p.slide===held)return;
    const n=d.steps(p.slide);if(n<2)return;
    mine=true;try{d.show(p.slide,p.step<n?p.step+1:1);}finally{mine=false;}}
  function set(v,keep){on=v;held=-1;label();clearInterval(timer);timer=setInterval(tick,every);
    if(keep)try{localStorage.setItem('texcast-loop',on?'on':'off');}catch(e){}}
  let last=d.pos.slide;
  addEventListener('texcast:show',e=>{if(mine)return;const i=e.detail.slide;
    if(i===last&&e.detail.from&&e.detail.from.slide===i)held=i;else held=-1;last=i;});
  btn.addEventListener('click',ev=>{ev.stopPropagation();set(!on,true);});
  document.addEventListener('keydown',e=>{if((e.key==='l'||e.key==='L')&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&
    !/^(INPUT|TEXTAREA|SELECT)$/.test((e.target&&e.target.tagName)||'')){e.preventDefault();set(!on,true);}});
  document.body.appendChild(btn);set(on,false);
  T.loop={get on(){return on;},set:v=>set(!!v,true)};
})();
