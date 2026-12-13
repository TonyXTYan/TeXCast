/* TeXCast player. LPPL 1.3c or later (see LICENSE).
   Keys: right, space, page down = next step; left, page up = back; home, end.
   The URL hash #<slide>.<step> is kept up to date, so a link opens on that step.
   Live embeds (data-embeds) are loaded when their step shows and removed when the slide
   is left, so a page that animates never runs in the background. Keys typed inside an
   embed go to it; click outside it to step on.
   Tweens (data-tweens): stepping forward or back by one step moves every tweened value
   smoothly to its value at the new step (tween.js); jumps and slide changes are instant.
   Moving objects are layer images; components are drawn by their scripts, live. A component
   marked behind is put under the slide's pages, which are see-through on such a slide (tc-clear).
   Links (.tc-link, from the PDF's links) show only on the steps whose pages carry them.
   Add-ons (window.TeXCast.addons, set by steps2html before this script) build on
   TeXCast.deck below; with the "present" add-on, it handles keys, clicks and the hash. */
(function(){
  const slides=[...document.querySelectorAll('.slide')];
  const TeXCast=window.TeXCast=window.TeXCast||{};TeXCast.scripts=TeXCast.scripts||{};
  TeXCast.components=TeXCast.components||{};
  const Tween=window.TeXCastTween;
  const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const addons=TeXCast.addons||[];
  const root=document.documentElement;
  let s=0,k=0;
  const stepsOf=i=>slides[i].querySelectorAll('.step').length;
  // instant: no fade for this move (the add-ons' modifier keys and jumps)
  function show(ns,nk,push,instant){
    ns=Math.max(0,Math.min(slides.length-1,ns));
    const steps=slides[ns].querySelectorAll('.step');
    nk=Math.max(0,Math.min(steps.length-1,nk));
    if(instant){root.classList.add('tc-instant');requestAnimationFrame(()=>requestAnimationFrame(()=>root.classList.remove('tc-instant')));}
    slides.forEach((el,i)=>el.classList.toggle('on',i===ns));
    // a step is the whole page at that step: show it over the ones before, so a fade never shows a gap.
    // A slide with a backdrop (tc-clear) has see-through pages, so only its current step shows.
    const clear=slides[ns].classList.contains('tc-clear');
    steps.forEach((el,i)=>el.classList.toggle('on',clear?i===nk:i<=nk));
    // tc-static: the present add-on's "no fades" mode also stops tween glides
    const glide=!instant&&!root.classList.contains('tc-static')&&ns===s&&Math.abs(nk-k)===1;
    if(ns!==s){embeds(slides[s],-1);tweens(slides[s],null);}
    const was={slide:s,step:k+1};
    s=ns;k=nk;embeds(slides[ns],k+1);tweens(slides[ns],k+1,glide);
    const anims=JSON.parse(slides[ns].dataset.anims||'[]');
    anims.forEach(a=>{if(a.script&&TeXCast.scripts[a.script])TeXCast.scripts[a.script](slides[ns],k+1,a);});
    slides[ns].querySelectorAll('.tc-link').forEach(a=>{a.hidden=!(' '+a.dataset.steps+' ').includes(' '+(k+1)+' ');});
    if(push)history.replaceState(null,'','#'+slides[ns].id+'.'+(k+1));
    dispatchEvent(new CustomEvent('texcast:show',{detail:{slide:s,step:k+1,from:was,instant:!!instant}}));
  }
  function place(node,e){ // a box given in canvas millimetres (origin bottom left)
    const W=(e.canvas||[160,90])[0],H=(e.canvas||[160,90])[1];
    Object.assign(node.style,{left:100*e.x/W+'%',top:100*(H-e.y-e.h)/H+'%',width:100*e.w/W+'%',height:100*e.h/H+'%'});
  }
  function embeds(el,step){
    const list=JSON.parse(el.dataset.embeds||'[]');
    list.forEach(e=>{
      let f=el.querySelector('iframe[data-embed="'+CSS.escape(e.embed)+'"]');
      if(step<e.from){if(f)f.remove();return;}
      if(f)return;
      f=document.createElement('iframe');f.dataset.embed=e.embed;f.title=e.title||'Live figure';
      f.src=e.url;f.setAttribute('allow','fullscreen');f.setAttribute('referrerpolicy','no-referrer');
      place(f,e);el.appendChild(f);});
  }
  // ---------------------------------------------------------------- tweens
  // Each slide keeps its position p (in steps: 2.5 is halfway from step 2 to step 3).
  function drop(x){try{x.inst&&x.inst.destroy&&x.inst.destroy();}catch(e){console.error(e);}x.node.remove();}
  function tweens(el,step,glide){
    if(!el.dataset.tweens||!Tween)return;
    const st=el._tc||(el._tc={list:JSON.parse(el.dataset.tweens),p:1,live:{},raf:0});
    if(step===null){ // leaving the slide: stop, and remove what is drawn live
      cancelAnimationFrame(st.raf);st.raf=0;Object.values(st.live).forEach(drop);st.live={};return;
    }
    st.D=st.D||Tween.durations(st.list.flatMap(t=>Object.values(t.tracks||{})));
    st.target=step;
    if(!glide||still){cancelAnimationFrame(st.raf);st.raf=0;st.p=step;draw(el,st);return;}
    if(!st.raf){let last=performance.now();
      const tick=now=>{const dt=Math.max(0,(now-last)/1000);last=now;
        const up=st.target>st.p, seg=up?Math.floor(st.p+1e-9)+1:Math.ceil(st.p-1e-9);
        const d=st.D[seg]||0, move=d>0?dt/d:1;
        st.p=up?Math.min(st.target,seg,st.p+move):Math.max(st.target,seg-1,st.p-move);
        draw(el,st);
        st.raf=Math.abs(st.p-st.target)>1e-9?requestAnimationFrame(tick):0;};
      st.raf=requestAnimationFrame(tick);}
  }
  function shown(t,step){return step>=(t.from||1)&&(t.until==null||step<=t.until);}
  function draw(el,st){
    const step=st.target;
    st.list.forEach(t=>{
      const v=Tween.values(t.tracks||{},st.p,st.D);
      if(t.kind==='move'){
        const img=el.querySelector('img.layer[data-layer="'+CSS.escape(t.tween)+'"]');if(!img)return;
        const W=t.canvas[0],H=t.canvas[1];
        img.style.transformOrigin=100*t.anchor[0]/W+'% '+100*(H-t.anchor[1])/H+'%';
        img.style.transform='translate('+100*(v.x||0)/W+'%,'+(-100*(v.y||0)/H)+'%) rotate('+(-(v.rotate||0))+'deg) scale('+(v.scale==null?1:v.scale)+')';
        img.style.opacity=shown(t,step)?(v.opacity==null?1:v.opacity):0;
      }else if(t.kind==='component'){
        let x=st.live[t.tween];
        if(!shown(t,step)){if(x){drop(x);delete st.live[t.tween];}return;}
        const c=TeXCast.components[t.component];if(!c)return;
        const box={width:t.w,height:t.h},key=JSON.stringify(v);
        if(!x){const node=document.createElement('div');node.className='component'+(t.behind?' behind':'');node.dataset.component=t.tween;
          place(node,t);if(t.behind)el.insertBefore(node,el.firstChild);else el.appendChild(node);x=st.live[t.tween]={node};
          try{if(c.mount){x.inst=c.mount(node,v,box);x.key=key;}}catch(e){console.error(e);}}
        if(x.key===key)return;x.key=key;
        try{if(x.inst&&x.inst.update)x.inst.update(v);else if(c.svg)x.node.innerHTML=c.svg(v,box);}catch(e){console.error(e);}
      }});
  }
  function next(instant){const n=stepsOf(s);if(k<n-1)show(s,k+1,1,instant);else if(s<slides.length-1)show(s+1,0,1,instant);}
  function prev(instant){if(k>0)show(s,k-1,1,instant);else if(s>0)show(s-1,stepsOf(s-1)-1,1,instant);}
  // for add-ons: slide i counts from 0, step from 1
  TeXCast.deck={slides,get pos(){return{slide:s,step:k+1};},steps:stepsOf,
    show:(i,step,instant)=>show(i,step-1,1,instant),next,prev,
    find:id=>slides.findIndex(x=>x.id===id)};
  if(!addons.includes('present')){
    document.addEventListener('keydown',e=>{
      if(['ArrowRight',' ','PageDown'].includes(e.key)){e.preventDefault();next();}
      else if(['ArrowLeft','PageUp'].includes(e.key)){e.preventDefault();prev();}
      else if(e.key==='Home')show(0,0,1);
      else if(e.key==='End')show(slides.length-1,0,1);});
    document.addEventListener('click',e=>{if(e.target.closest('a,iframe,.component'))return;(e.clientX<innerWidth/3?prev:next)();});
    addEventListener('hashchange',()=>{const i=fromHash();if(i)show(i[0],i[1],0);});
  }
  function fromHash(){const m=location.hash.slice(1).match(/^(.*)\.(\d+)$/);
    const i=m?slides.findIndex(x=>x.id===m[1]):-1;return i>=0?[i,+m[2]-1]:null;}
  const h=fromHash();
  if(h)show(h[0],h[1],0);else show(0,0,0);
})();
