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
   Morphs (data-morphs): each name has versions, each a layer image shown on its own steps;
   stepping by one glides the old step's version into the new one's place and size while
   the two cross-fade, and fades in or out a version with no partner.
   Slide changes: the new slide moves in by its transition (data-transition: fade, the
   default, push, zoom or none; going back plays the left slide's, reversed). The old
   slide's live things keep running until it has gone.
   Carrying: a component on the old slide and one of the same kind on the new slide with
   the same carry name (data-tweens "carry"; backdrops of the same kind need none) are one:
   the running one is handed over, moves to its new box, and its values glide to the new
   slide's over carrytime seconds (default 1.2); the slides' pages cross-fade over it.
   A component's mount() may return, besides update and destroy:
     drag({phase, dx, dy})  phase start | move | end; dx, dy: the move since the last call,
                            as fractions of the component's width and height. A drag on it
                            (also under a backdrop's pages) goes to it and does not step on.
     tilt({alpha, beta, gamma, screen} | null)  the device's orientation in degrees (and the
                            screen's rotation); null when it is turned off. On touch screens a
                            Motion button shows on its slide; a tap asks the browser (iOS asks
                            the user) and turns the readings on or off.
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
  const quiet=()=>still||root.classList.contains('tc-static');
  // ---------------------------------------------------------------- slide transitions
  const TRANS={fade:.6,push:.7,zoom:.7};
  let leaving=null;
  function release(el){embeds(el,-1);tweens(el,null);}
  // the old slide has gone (or another move came first): stop it, unless it is shown again
  function finishLeave(keep){
    if(!leaving)return;const L=leaving;leaving=null;clearTimeout(L.timer);
    L.anims.forEach(a=>{try{a.cancel();}catch(e){}});
    L.el.classList.remove('tc-leaving');L.el.style.background=L.bg;
    if(L.el!==keep)release(L.el);
  }
  function leave(out,inn,dir,carried){
    let kind=(dir>0?inn:out).dataset.transition||'fade';
    if(carried)kind='fade';   // carried things stay put: only the pages cross-fade
    const d=TRANS[kind];
    if(!d){release(out);return;}
    out.classList.add('tc-leaving');
    const bg=out.style.background;if(carried)out.style.background='transparent';
    const o={duration:d*1000,easing:'cubic-bezier(.45,0,.2,1)',fill:'both'};
    const K={fade:[[{opacity:1},{opacity:0}]],
      push:[[{transform:'translateX(0)'},{transform:'translateX('+(-dir*100)+'%)'}],[{transform:'translateX('+(dir*100)+'%)'},{transform:'translateX(0)'}]],
      zoom:[[{opacity:1,transform:'scale(1)'},{opacity:0,transform:'scale('+(dir>0?1.12:.9)+')'}],
            [{opacity:0,transform:'scale('+(dir>0?.9:1.12)+')'},{opacity:1,transform:'scale(1)'}]]}[kind];
    const anims=[out.animate(K[0],o)];if(K[1])anims.push(inn.animate(K[1],o));
    leaving={el:out,bg,anims,timer:setTimeout(()=>finishLeave(),d*1000+60)};
  }
  // instant: no fade for this move (the add-ons' modifier keys and jumps)
  function show(ns,nk,push,instant){
    ns=Math.max(0,Math.min(slides.length-1,ns));
    const steps=slides[ns].querySelectorAll('.step');
    nk=Math.max(0,Math.min(steps.length-1,nk));
    if(instant){root.classList.add('tc-instant');requestAnimationFrame(()=>requestAnimationFrame(()=>root.classList.remove('tc-instant')));}
    const moving=ns!==s,old=slides[s],animate=moving&&!instant&&!quiet();
    finishLeave(slides[ns]);
    const hand=animate?handoff(old,slides[ns],nk+1):null,carried=!!(hand&&hand.n);
    slides.forEach((el,i)=>el.classList.toggle('on',i===ns));
    // a step is the whole page at that step: show it over the ones before, so a fade never shows a gap.
    // A slide with a backdrop (tc-clear) has see-through pages, so only its current step shows.
    const clear=slides[ns].classList.contains('tc-clear');
    steps.forEach((el,i)=>el.classList.toggle('on',clear?i===nk:i<=nk));
    if(carried){const st=steps[nk];st.classList.remove('on');void st.offsetWidth;st.classList.add('on');}
    // tc-static: the present add-on's "no fades" mode also stops tween glides
    const glide=!instant&&!root.classList.contains('tc-static')&&ns===s&&Math.abs(nk-k)===1;
    if(moving){if(animate)leave(old,slides[ns],ns>s?1:-1,carried);else release(old);}
    const was={slide:s,step:k+1};
    s=ns;k=nk;embeds(slides[ns],k+1);tweens(slides[ns],k+1,glide,hand);morphs(slides[ns],k+1,glide?was.step:null);
    interactive();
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
  function tweens(el,step,glide,hand){
    if(!el.dataset.tweens||!Tween){if(hand)Object.values(hand.map).forEach(drop);return;}
    const st=el._tc||(el._tc={list:JSON.parse(el.dataset.tweens),p:1,live:{},raf:0});
    if(step===null){ // leaving the slide: stop, and remove what is drawn live
      cancelAnimationFrame(st.raf);st.raf=0;cancelAnimationFrame(st.graf);st.graf=0;st.glide={};
      Object.values(st.live).forEach(drop);st.live={};return;
    }
    if(hand){st.hand=hand;}
    st.D=st.D||Tween.durations(st.list.flatMap(t=>Object.values(t.tracks||{})));
    st.target=step;
    if(!glide||still){cancelAnimationFrame(st.raf);st.raf=0;st.p=step;draw(el,st);settle(el,st);return;}
    if(!st.raf){let last=performance.now();
      const tick=now=>{const dt=Math.max(0,(now-last)/1000);last=now;
        const up=st.target>st.p, seg=up?Math.floor(st.p+1e-9)+1:Math.ceil(st.p-1e-9);
        const d=st.D[seg]||0, move=d>0?dt/d:1;
        st.p=up?Math.min(st.target,seg,st.p+move):Math.max(st.target,seg-1,st.p-move);
        draw(el,st);
        st.raf=Math.abs(st.p-st.target)>1e-9?requestAnimationFrame(tick):0;};
      st.raf=requestAnimationFrame(tick);}
    settle(el,st);
  }
  // after a hand-over: drop what was not taken, and keep drawing while carried values glide
  function settle(el,st){
    if(st.hand){Object.values(st.hand.map).forEach(drop);st.hand=null;}
    if(st.graf||!st.glide||!Object.keys(st.glide).length)return;
    const f=()=>{st.graf=0;if(!Object.keys(st.glide).length)return;draw(el,st);if(Object.keys(st.glide).length)st.graf=requestAnimationFrame(f);};
    st.graf=requestAnimationFrame(f);
  }
  // which carried component a tween is: its carry name, or a backdrop's kind
  function carryKey(t){
    if(t.kind!=='component'||t.carry==='none')return null;
    return t.carry?'c:'+t.carry+':'+t.component:t.behind?'b:'+t.component:null;
  }
  // what the old slide hands to the new one: {map: {key: {node, inst, v, time}}, n}
  function handoff(out,inn,step){
    const so=out._tc;if(!so||!so.live||!inn.dataset.tweens||!Tween)return null;
    const want={};
    JSON.parse(inn.dataset.tweens).forEach(t=>{const key=carryKey(t);if(key&&!want[key]&&shown(t,step))want[key]=t;});
    const h={map:{},n:0};
    so.list.forEach(t=>{const key=carryKey(t),x=so.live[t.tween];
      if(!key||!x||!x.inst||!want[key]||h.map[key])return;
      h.map[key]={node:x.node,inst:x.inst,v:x.v||{},time:want[key].carrytime==null?1.2:+want[key].carrytime};
      delete so.live[t.tween];h.n++;});
    return h;
  }
  // values part of the way from a (the old slide's) to b (the new one's), by each track's type
  function mix(t,a,b,u){
    const out={};
    for(const n in b){const ty=(t.tracks&&t.tracks[n]&&t.tracks[n].type)||'number',x=a[n],y=b[n];
      if(x==null||ty==='discrete'||(ty!=='color'&&(typeof x!=='number'||typeof y!=='number'))){out[n]=y;continue;}
      try{out[n]=ty==='color'?Tween.interp('color',String(x).replace(/^#/,''),String(y).replace(/^#/,''),u):Tween.interp(ty,x,y,u);}
      catch(e){out[n]=y;}}
    return out;
  }
  function shown(t,step){return step>=(t.from||1)&&(t.until==null||step<=t.until);}
  function draw(el,st){
    const step=st.target;
    st.list.forEach(t=>{
      let v=Tween.values(t.tracks||{},st.p,st.D);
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
        const ck=!x&&st.hand&&carryKey(t),got=ck&&st.hand.map[ck];
        if(got){ // carried over from the slide before: move it into place and glide its values
          delete st.hand.map[ck];const node=got.node,d=Math.max(0,got.time);
          node.className='component'+(t.behind?' behind':'');node.dataset.component=t.tween;
          node.style.transition=['left','top','width','height'].map(p=>p+' '+d+'s cubic-bezier(.45,0,.2,1)').join(',');
          if(t.behind)el.insertBefore(node,el.firstChild);else el.appendChild(node);place(node,t);
          x=st.live[t.tween]={node,inst:got.inst,v:got.v};
          if(d>0){st.glide=st.glide||{};st.glide[t.tween]={from:got.v,t0:performance.now(),d};}
        }
        const g=st.glide&&st.glide[t.tween];
        if(g){const u=Math.min(1,(performance.now()-g.t0)/(1000*g.d));
          v=mix(t,g.from,v,Tween.ease('ease-in-out',u));if(u>=1)delete st.glide[t.tween];}
        const box={width:t.w,height:t.h},key=JSON.stringify(v);
        if(!x){const node=document.createElement('div');node.className='component'+(t.behind?' behind':'');node.dataset.component=t.tween;
          place(node,t);if(t.behind)el.insertBefore(node,el.firstChild);else el.appendChild(node);x=st.live[t.tween]={node};
          try{if(c.mount){x.inst=c.mount(node,v,box);x.key=key;}}catch(e){console.error(e);}}
        x.v=v;if(x.key===key)return;x.key=key;
        try{if(x.inst&&x.inst.update)x.inst.update(v);else if(c.svg)x.node.innerHTML=c.svg(v,box);}catch(e){console.error(e);}
      }});
  }
  // ---------------------------------------------------------------- morphs
  const ease=p=>p<.5?4*p*p*p:1-Math.pow(2-2*p,3)/2;
  function vbox(v){const W=(v.canvas||[160,90])[0],H=(v.canvas||[160,90])[1]; // fractions of the slide
    return {cx:(v.x+v.w/2)/W,cy:(H-v.y-v.h/2)/H,a:(v.w/W)*(v.h/H)};}
  function morphAt(list,step){ // name -> the version shown on this step (the last one given, if several)
    const on={};list.forEach(v=>{if(step>=(v.from||1)&&(v.until==null||step<=v.until))on[v.morph]=v;});return on;}
  // the transform that makes version p's image cover version q's box, f of the way there
  function toward(p,q,f){const P=vbox(p),Q=vbox(q),sc=P.a>0&&Q.a>0?Math.sqrt(Q.a/P.a):1;
    return {o:100*P.cx+'% '+100*P.cy+'%',t:'translate('+100*(Q.cx-P.cx)*f+'%,'+100*(Q.cy-P.cy)*f+'%) scale('+(1+(sc-1)*f)+')'};}
  function morphs(el,step,from){
    if(!el.dataset.morphs)return;
    const m=el._tcm||(el._tcm={list:JSON.parse(el.dataset.morphs),raf:0});
    cancelAnimationFrame(m.raf);m.raf=0;
    const img=v=>v&&el.querySelector('img.layer[data-layer="'+CSS.escape(v.version)+'"]');
    const set=(i,t,o)=>{if(!i)return;i.style.transformOrigin=t?t.o:'';i.style.transform=t?t.t:'';i.style.opacity=o;};
    const now=morphAt(m.list,step);
    const rest=()=>m.list.forEach(v=>set(img(v),null,now[v.morph]===v?1:0));
    rest();
    if(from==null||still)return;
    const was=morphAt(m.list,from),names=new Set([...Object.keys(was),...Object.keys(now)]),moves=[];
    names.forEach(n=>{const a=was[n],b=now[n];if(a===b)return;
      // the glide into the later version sets the time, both ways
      const later=step>from?b:a,d=+((later||a||b).duration)||0.6;moves.push({a,b,d});});
    if(!moves.length)return;
    const t0=performance.now(),D=Math.max(...moves.map(x=>x.d));
    const frame=now=>{const T=(now-t0)/1000;
      moves.forEach(({a,b,d})=>{const e=ease(Math.min(1,T/d));
        if(a&&b){set(img(b),toward(b,a,1-e),Math.min(1,2*e));set(img(a),toward(a,b,e),Math.min(1,2-2*e));}
        else if(b)set(img(b),null,e);else set(img(a),null,1-e);});
      if(T<D)m.raf=requestAnimationFrame(frame);else{m.raf=0;rest();}};
    frame(t0);
  }
  // what the layers of slide i look like at a step, for still pictures (overview, presenter window):
  // [{src, transform, origin, opacity}] for moving objects and morph versions shown there
  function layersAt(i,step){
    const el=slides[i],out=[],pic=(id,t,o)=>{const im=el.querySelector('img.layer[data-layer="'+CSS.escape(id)+'"]');
      if(im&&o>0)out.push({src:im.getAttribute('src'),transform:t?t.t:'',origin:t?t.o:'',opacity:o});};
    if(el.dataset.morphs)Object.values(morphAt(JSON.parse(el.dataset.morphs),step)).forEach(v=>pic(v.version,null,1));
    if(el.dataset.tweens&&Tween){const list=JSON.parse(el.dataset.tweens),
      D=Tween.durations(list.flatMap(t=>Object.values(t.tracks||{})));
      list.forEach(t=>{if(t.kind!=='move')return;const v=Tween.values(t.tracks||{},step,D),W=t.canvas[0],H=t.canvas[1];
        pic(t.tween,{o:100*t.anchor[0]/W+'% '+100*(H-t.anchor[1])/H+'%',
          t:'translate('+100*(v.x||0)/W+'%,'+(-100*(v.y||0)/H)+'%) rotate('+(-(v.rotate||0))+'deg) scale('+(v.scale==null?1:v.scale)+')'},
          shown(t,step)?(v.opacity==null?1:v.opacity):0);});}
    return out;
  }
  // ---------------------------------------------------------------- drags and tilt
  // the current slide's running components, those over the pages first
  function liveNow(){const st=slides[s]._tc;if(!st)return[];
    return Object.values(st.live).filter(x=>x.inst).sort((a,b)=>a.node.classList.contains('behind')-b.node.classList.contains('behind'));}
  const coarse=matchMedia('(pointer: coarse)').matches,canTilt=coarse&&'DeviceOrientationEvent' in window;
  const tiltBtn=document.createElement('button');tiltBtn.className='tc-tilt';tiltBtn.type='button';tiltBtn.hidden=true;
  tiltBtn.textContent='Motion';tiltBtn.title='Use the device\'s motion';document.body.appendChild(tiltBtn);
  let tiltOn=false;
  function onTilt(e){const so=(screen.orientation&&screen.orientation.angle)||+window.orientation||0;
    liveNow().forEach(x=>{if(x.inst.tilt)try{x.inst.tilt({alpha:e.alpha,beta:e.beta,gamma:e.gamma,screen:so});}catch(err){console.error(err);}});}
  function setTilt(on){tiltOn=on;tiltBtn.classList.toggle('on',on);tiltBtn.setAttribute('aria-pressed',on);
    if(on)addEventListener('deviceorientation',onTilt);else{removeEventListener('deviceorientation',onTilt);
      liveNow().forEach(x=>{if(x.inst.tilt)try{x.inst.tilt(null);}catch(err){console.error(err);}});}}
  tiltBtn.addEventListener('click',async ev=>{ev.stopPropagation();
    if(tiltOn){setTilt(false);return;}
    try{const R=window.DeviceOrientationEvent&&DeviceOrientationEvent.requestPermission;
      if(typeof R==='function'&&await R.call(DeviceOrientationEvent)!=='granted'){tiltBtn.textContent='Motion blocked';return;}}
    catch(e){tiltBtn.textContent='Motion blocked';return;}
    setTilt(true);});
  // after each move: mark a slide whose components take drags, show the Motion button where one takes tilt
  function interactive(){const live=liveNow();
    slides[s].classList.toggle('tc-grab',live.some(x=>x.inst.drag));
    tiltBtn.hidden=!(canTilt&&live.some(x=>x.inst.tilt));}
  let grab=null;
  addEventListener('pointerdown',ev=>{
    if(ev.button>0||grab||ev.target.closest&&ev.target.closest('a,button,iframe,input,select,textarea,label,[contenteditable],.tc-overlay,.tc-panel,#tc-strip,#tc-menu'))return;
    const x=liveNow().find(x=>{if(!x.inst.drag)return false;const r=x.node.getBoundingClientRect();
      return ev.clientX>=r.left&&ev.clientX<=r.right&&ev.clientY>=r.top&&ev.clientY<=r.bottom;});
    if(x)grab={x,id:ev.pointerId,X:ev.clientX,Y:ev.clientY,on:false};},true);
  addEventListener('pointermove',ev=>{
    if(!grab||ev.pointerId!==grab.id)return;
    const g=grab,dx=ev.clientX-g.X,dy=ev.clientY-g.Y,r=g.x.node.getBoundingClientRect();
    if(!g.on){if(Math.hypot(dx,dy)<6)return;g.on=true;try{g.x.inst.drag({phase:'start',dx:0,dy:0});}catch(e){console.error(e);}}
    g.X=ev.clientX;g.Y=ev.clientY;TeXCast.deck.grabbed=Date.now();
    try{g.x.inst.drag({phase:'move',dx:dx/Math.max(1,r.width),dy:dy/Math.max(1,r.height)});}catch(e){console.error(e);}},true);
  const ungrab=ev=>{if(!grab||ev.pointerId!==grab.id)return;const g=grab;grab=null;
    if(g.on){TeXCast.deck.grabbed=Date.now();try{g.x.inst.drag({phase:'end',dx:0,dy:0});}catch(e){console.error(e);}}};
  addEventListener('pointerup',ungrab,true);addEventListener('pointercancel',ungrab,true);
  const justGrabbed=()=>Date.now()-(TeXCast.deck.grabbed||0)<400;
  function next(instant){const n=stepsOf(s);if(k<n-1)show(s,k+1,1,instant);else if(s<slides.length-1)show(s+1,0,1,instant);}
  function prev(instant){if(k>0)show(s,k-1,1,instant);else if(s>0)show(s-1,stepsOf(s-1)-1,1,instant);}
  // for add-ons: slide i counts from 0, step from 1
  TeXCast.deck={slides,get pos(){return{slide:s,step:k+1};},steps:stepsOf,
    show:(i,step,instant)=>show(i,step-1,1,instant),next,prev,layersAt,
    find:id=>slides.findIndex(x=>x.id===id),grabbed:0,justGrabbed};
  if(!addons.includes('present')){
    document.addEventListener('keydown',e=>{
      if(['ArrowRight',' ','PageDown'].includes(e.key)){e.preventDefault();next();}
      else if(['ArrowLeft','PageUp'].includes(e.key)){e.preventDefault();prev();}
      else if(e.key==='Home')show(0,0,1);
      else if(e.key==='End')show(slides.length-1,0,1);});
    document.addEventListener('click',e=>{if(e.target.closest('a,button,iframe,.component')||justGrabbed())return;(e.clientX<innerWidth/3?prev:next)();});
    addEventListener('hashchange',()=>{const i=fromHash();if(i)show(i[0],i[1],0);});
  }
  function fromHash(){const m=location.hash.slice(1).match(/^(.*)\.(\d+)$/);
    const i=m?slides.findIndex(x=>x.id===m[1]):-1;return i>=0?[i,+m[2]-1]:null;}
  const h=fromHash();
  if(h)show(h[0],h[1],0);else show(0,0,0);
})();
