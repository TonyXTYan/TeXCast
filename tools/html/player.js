/* TeXCast player. LPPL 1.3c or later (see LICENSE).
   Keys: right, space, page down = next step; left, page up = back; home, end.
   The URL hash #<slide>.<step> is kept up to date, so a link opens on that step.
   Live embeds (data-embeds) are loaded when their step shows and removed after their last step (until) or when the slide
   is left, so a page that animates never runs in the background. Keys typed inside an
   embed go to it; click outside it to step on.
   Tweens (data-tweens): stepping forward or back by one step moves every tweened value
   smoothly to its value at the new step (tween.js); jumps and slide changes are instant.
   Moving objects are layer images; components are drawn by their scripts, live. A component
   marked behind is put under the slide's pages, which are see-through on such a slide (tc-clear).
   Links (.tc-link, from the PDF's links) show only on the steps whose pages carry them.
   Each step's text (.tc-text, from the PDF) is read out on its own step; other slides are aria-hidden.
   Morphs (data-morphs): each name has versions, each a layer image shown on its own steps;
   stepping by one glides the old step's version into the new one's place and size while
   the two cross-fade, and fades in or out a version with no partner. With morph by=symbols the
   glide goes symbol by symbol (play.js, which also plays \tcPlay's animations, on its own).
   Slide changes: the new slide moves in by its transition (data-transition: fade, the
   default, push, zoom, morph or none; going back plays the left slide's, reversed). morph
   cross-fades the pages and glides each morph version on the old slide into the version of
   the same name on the new one (Keynote's magic move across slides). The old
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
     anchors()              points of the figure (a component drawn by svg() gives them as
                            anchors(params, box) beside it), {name: [x, y, opacity]} in mm from the
                            component's lower left corner, y up (opacity optional). Labels
                            (\tcLabel, kind "label") are layer images that sit on these points;
                            the player reads them every frame while the slide shows, so a label
                            follows its point through tweens and the component's own animation.
   Controls (data-controls, from \tcControl): sliders and buttons drawn into the slide, each
   setting one parameter of a component. Moving one sets the value at once; the next step (or
   R, or Reset) glides it back to the step's own. The explore panel (E, or the Explore button
   on touch screens) lists every control on the slide, with those given only to the panel.
   Dark mode (theme.js): the I key turns it on or off; by default it follows the device.
   On-screen buttons (bottom left, shown while the pointer moves or just after a tap): back and
   next, play and voice (guided mode), dark mode, Motion and Explore. Which ones show is set by
   the deck (\tcSetControls, TeXCast.barDefault) and the viewer (?controls=, TeXCast.bar); none
   but Motion and Explore (only where a slide needs them) by default. Slides with data-dark="keep" stay as drawn.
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
  const TRANS={fade:.6,push:.7,zoom:.7,morph:.6};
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
    const K={fade:[[{opacity:1},{opacity:0}]],morph:[[{opacity:1},{opacity:0}]],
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
    finishLeave(slides[ns]);endCross();
    const hand=animate?handoff(old,slides[ns],nk+1):null,carried=!!(hand&&hand.n);
    slides.forEach((el,i)=>{el.classList.toggle('on',i===ns);el.setAttribute('aria-hidden',i===ns?'false':'true');});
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
    if(moving&&animate&&!carried&&Math.abs(ns-was.slide)===1&&(ns>was.slide?slides[ns]:old).dataset.transition==='morph')
      crossMorph(old,slides[ns],was.step,k+1);
    controls(slides[ns],k+1);interactive();
    const anims=JSON.parse(slides[ns].dataset.anims||'[]');
    anims.forEach(a=>{if(a.script&&TeXCast.scripts[a.script])TeXCast.scripts[a.script](slides[ns],k+1,a);});
    slides[ns].querySelectorAll('.tc-link').forEach(a=>{a.hidden=!(' '+a.dataset.steps+' ').includes(' '+(k+1)+' ');});
    // boxes that keep their colours in dark mode (\tcPut[dark=keep]), on their own steps
    slides[ns].querySelectorAll('.tc-keep').forEach(b=>{b.hidden=k+1<+b.dataset.from||(b.dataset.until&&k+1>+b.dataset.until);});
    keepDrawn();
    // the step's text, for screen readers and anything else that reads the page (steps2html.py)
    slides[ns].querySelectorAll('.tc-text>[data-step]').forEach(t=>{t.hidden=+t.dataset.step!==k+1;});
    // a page shown in a frame of its own (srcdoc, about:blank) has no address of its own to change
    if(push&&location.protocol!=='about:')history.replaceState(null,'','#'+slides[ns].id+'.'+(k+1));
    dispatchEvent(new CustomEvent('texcast:show',{detail:{slide:s,step:k+1,from:was,instant:!!instant}}));
  }
  // such a box has its own copy of what the slide shows there (the step's page and its layers), turned back by
  // the box's filter under the slide's own (decision 58); drawn only once dark mode is on
  function keepDrawn(){
    if(!TeXCast.dark||!TeXCast.dark.on)return;
    slides[s].querySelectorAll('.tc-keep:not([hidden])').forEach(b=>{
      if(b._step===k)return;b._step=k;
      const [L,T,W,H]=['left','top','width','height'].map(p=>parseFloat(b.style[p]));
      const page={src:slides[s].querySelectorAll('.step')[k].getAttribute('src'),transform:'',origin:'',opacity:1};
      b.replaceChildren(...[page,...layersAt(s,k+1)].map(p=>{const i=document.createElement('img');i.alt='';i.src=p.src;
        Object.assign(i.style,{left:-100*L/W+'%',top:-100*T/H+'%',width:1e4/W+'%',height:1e4/H+'%',transform:p.transform,transformOrigin:p.origin,opacity:p.opacity});
        return i;}));});
  }
  function place(node,e){ // a box given in canvas millimetres (origin bottom left)
    const W=(e.canvas||[160,90])[0],H=(e.canvas||[160,90])[1];
    Object.assign(node.style,{left:100*e.x/W+'%',top:100*(H-e.y-e.h)/H+'%',width:100*e.w/W+'%',height:100*e.h/H+'%'});
  }
  function embeds(el,step){
    const list=JSON.parse(el.dataset.embeds||'[]');
    list.forEach(e=>{
      let f=el.querySelector('iframe[data-embed="'+CSS.escape(e.embed)+'"]');
      if(step<e.from||(e.until!=null&&step>e.until)){if(f)f.remove();return;}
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
      cancelAnimationFrame(st.raf);st.raf=0;cancelAnimationFrame(st.graf);st.graf=0;cancelAnimationFrame(st.lraf);st.lraf=0;
      st.glide={};st.user={};st.back={};
      Object.values(st.live).forEach(drop);st.live={};return;
    }
    if(hand){st.hand=hand;}
    st.D=st.D||Tween.durations(st.list.flatMap(t=>Object.values(t.tracks||{})));
    if(st.user&&Object.keys(st.user).length&&st.target!==step){ // values set by controls glide back to the new step's
      if(glide&&!still){st.back=st.back||{};for(const id in st.user){const x=st.live[id];if(x&&x.v)st.back[id]={from:x.v,t0:performance.now()};}}
      st.user={};}
    st.target=step;
    follow(el,st);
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
    const busy=()=>Object.keys(st.glide||{}).length||Object.keys(st.back||{}).length;
    if(st.graf||!busy())return;
    const f=()=>{st.graf=0;if(!busy())return;draw(el,st);if(busy())st.graf=requestAnimationFrame(f);};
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
      if(!key||!x||!x.node||!want[key]||h.map[key])return;   // (one drawn by svg() alone has no inst)
      h.map[key]={node:x.node,inst:x.inst,v:x.v||{},time:want[key].carrytime==null?1.2:+want[key].carrytime};
      delete so.live[t.tween];h.n++;});
    return h;
  }
  // values part of the way from a (the old slide's) to b (the new one's), by each track's type
  function mix(t,a,b,u){
    const out={};
    for(const n in b){const ty=(t.tracks&&t.tracks[n]&&t.tracks[n].type)||'number',x=a[n],y=b[n];
      if(x==null||ty==='discrete'||ty==='switch'||(ty!=='color'&&(typeof x!=='number'||typeof y!=='number'))){out[n]=y;continue;}
      try{out[n]=ty==='color'?Tween.interp('color',String(x).replace(/^#/,''),String(y).replace(/^#/,''),u):Tween.interp(ty,x,y,u);}
      catch(e){out[n]=y;}}
    return out;
  }
  function shown(t,step){return step>=(t.from||1)&&(t.until==null||step<=t.until);}
  // labels: each frame while the slide shows, put each label's image on its component's point
  function follow(el,st){
    if(st.lraf||!st.list.some(t=>t.kind==='label'))return;
    const f=()=>{st.lraf=requestAnimationFrame(f);pin(el,st);};
    st.lraf=requestAnimationFrame(f);
  }
  function pin(el,st){
    st.list.forEach(t=>{
      if(t.kind!=='label')return;
      const img=t._img||(t._img=el.querySelector('img.layer[data-layer="'+CSS.escape(t.tween)+'"]'));if(!img)return;
      const c=st.list.find(u=>u.tween===t.component),x=st.live[t.component];
      let p=null;
      try{const def=c&&TeXCast.components[c.component];
        p=!c||!x?null:x.inst&&x.inst.anchors?(x.inst.anchors()||{})[t.point]
          :def&&def.anchors?(def.anchors(x.v||{},{width:c.w,height:c.h})||{})[t.point]:null;}catch(e){console.error(e);}
      const o=p&&shown(t,st.target)?(p[2]==null?1:+p[2]):0;
      if(!(o>0)||!isFinite(p[0])||!isFinite(p[1])){if(img.style.opacity!=='0')img.style.opacity='0';t._pos=null;return;}
      const W=t.canvas[0],H=t.canvas[1],dx=c.x+p[0]-t.anchor[0],dy=c.y+p[1]-t.anchor[1];
      t._pos={t:'translate('+(100*dx/W).toFixed(3)+'%,'+(-100*dy/H).toFixed(3)+'%)',o:Math.min(1,o)};
      img.style.zIndex=3;img.style.transform=t._pos.t;img.style.opacity=String(t._pos.o);});
  }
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
        const us=st.user&&st.user[t.tween],bk=st.back&&st.back[t.tween];
        if(us)v=Object.assign({},v,us);
        else if(bk){const u=Math.min(1,(performance.now()-bk.t0)/600);
          v=mix(t,bk.from,v,Tween.ease('ease-in-out',u));if(u>=1)delete st.back[t.tween];}
        const box={width:t.w,height:t.h},key=JSON.stringify(v);
        if(!x){const node=document.createElement('div');node.className='component'+(t.behind?' behind':'');node.dataset.component=t.tween;
          place(node,t);if(t.behind)el.insertBefore(node,el.firstChild);else el.appendChild(node);x=st.live[t.tween]={node};
          try{if(c.mount){x.inst=c.mount(node,v,box);x.key=key;}}catch(e){console.error(e);}}
        x.v=v;if(x.key===key)return;x.key=key;
        try{if(x.inst&&x.inst.update)x.inst.update(v);else if(c.svg)x.node.innerHTML=c.svg(v,box);}catch(e){console.error(e);}
      }});
    pin(el,st);
    syncCtls(el);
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
    cancelAnimationFrame(m.raf);m.raf=0;if(m.end)m.end();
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
    // morph by=symbols (play.js, decision 60): the glide is drawn symbol by symbol over the slide
    if(TeXCast.play)moves.forEach(x=>{if(x.a&&x.b)x.g=TeXCast.play.morph(el,x.a,el,x.b,el);});
    m.end=()=>moves.forEach(x=>{if(x.g)x.g.end();x.g=null;});
    let t0=null;const D=Math.max(...moves.map(x=>x.d)); // time runs from the first frame: a frame's clock can lag the page's
    const frame=now=>{if(t0==null)t0=now;const T=now==null?0:(now-t0)/1000;
      moves.forEach(({a,b,d,g})=>{const e=ease(Math.min(1,T/d));
        if(g){set(img(a),null,0);set(img(b),null,0);g.frame(e);}
        else if(a&&b){set(img(b),toward(b,a,1-e),Math.min(1,2*e));set(img(a),toward(a,b,e),Math.min(1,2-2*e));}
        else if(b)set(img(b),null,e);else set(img(a),null,1-e);});
      if(T<D)m.raf=requestAnimationFrame(frame);else{m.raf=0;rest();m.end();}};
    frame();
  }
  // the morph transition (transition=morph, decision 51): objects with the same morph= name on the
  // slide being left and the slide coming in glide from one to the other, in front of both while the
  // pages cross-fade; a copy of each version is drawn over the slides' box and removed at the end
  let cross=null;
  function endCross(){if(!cross)return;const c=cross;cross=null;cancelAnimationFrame(c.raf);c.done();}
  function crossMorph(out,inn,os,is){
    if(!out.dataset.morphs||!inn.dataset.morphs)return;
    const A=morphAt(JSON.parse(out.dataset.morphs),os),B=morphAt(JSON.parse(inn.dataset.morphs),is);
    const pairs=Object.keys(B).filter(n=>A[n]).map(n=>({a:A[n],b:B[n]}));
    if(!pairs.length)return;
    const img=(el,v)=>el.querySelector('img.layer[data-layer="'+CSS.escape(v.version)+'"]');
    const r=inn.getBoundingClientRect(),ov=document.createElement('div');ov.className='tc-ghosts';
    if(inn.dataset.dark)ov.dataset.dark=inn.dataset.dark;
    Object.assign(ov.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'});
    const set=(i,t,o)=>{if(!i)return;i.style.transformOrigin=t?t.o:'';i.style.transform=t?t.t:'';i.style.opacity=o;};
    const list=pairs.map(({a,b})=>{const ia=img(out,a),ib=img(inn,b);if(!ia||!ib)return null;
      const ga=ia.cloneNode(),gb=ib.cloneNode();ov.appendChild(ga);ov.appendChild(gb);
      const g=TeXCast.play&&TeXCast.play.morph(out,a,inn,b,ov);if(g){ga.style.opacity=0;gb.style.opacity=0;}
      ia.style.opacity=0;ib.style.opacity=0;return {a,b,ga,gb,ib,g,d:+(b.duration)||0.6};}).filter(Boolean);
    if(!list.length)return;
    document.getElementById('deck').appendChild(ov);
    let t0=null;
    const done=()=>{ov.remove();list.forEach(x=>set(x.ib,null,1));};
    cross={raf:0,done};
    const frame=now=>{if(!cross)return;if(t0==null)t0=now;const T=now==null?0:(now-t0)/1000;
      list.forEach(({a,b,ga,gb,g,d})=>{const e=ease(Math.min(1,T/d));if(g){g.frame(e);return;}
        set(gb,toward(b,a,1-e),Math.min(1,2*e));set(ga,toward(a,b,e),Math.min(1,2-2*e));});
      if(T<Math.max(...list.map(x=>x.d)))cross.raf=requestAnimationFrame(frame);else endCross();};
    frame();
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
          shown(t,step)?(v.opacity==null?1:v.opacity):0);});
      list.forEach(t=>{if(t.kind!=='label'||i!==s)return;const live=(el._tc&&el._tc.list||[]).find(u=>u.tween===t.tween);
        if(live&&live._pos&&shown(t,step))pic(t.tween,{o:'',t:live._pos.t},live._pos.o);});}
    return out;
  }
  // ---------------------------------------------------------------- controls
  // A value a control sets goes in the slide's st.user and is laid over the step's values in
  // draw(); a step change, R or Reset moves it to st.back, which glides it back (0.6 s).
  const SCALE={linear:[x=>x,x=>x],log:[Math.log,Math.exp],
    speed:[x=>Math.atanh(Math.max(-.999999999,Math.min(.999999999,x))),Math.tanh]};
  const ctlsOf=el=>el._ctls||(el._ctls=JSON.parse(el.dataset.controls||'[]'));
  const asNum=x=>typeof x==='number'?x:/^\s*-?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?\s*$/i.test(String(x))?+x:x;
  const sc=c=>SCALE[c.scale]||SCALE.linear;
  function toPos(c,v){const S=sc(c),a=S[0](c.min),b=S[0](c.max);v=+v;
    return b===a||!isFinite(v)?0:Math.max(0,Math.min(1,(S[0](v)-a)/(b-a)));}
  function fromPos(c,p){const S=sc(c),a=S[0](c.min),b=S[0](c.max);
    let v=S[1](a+(b-a)*p);if(c.by)v=Math.round(v/c.by)*c.by;
    return Math.max(Math.min(c.min,c.max),Math.min(Math.max(c.min,c.max),v));}
  const hex=v=>String(v).replace(/^#/,'').toUpperCase();
  function choiceValue(c,i){const v=c.choices[i];return c.type==='color'?'#'+hex(v):c.type==='discrete'||c.type==='switch'?v:asNum(v);}
  function sameChoice(c,v,i){const w=c.choices[i];if(v==null)return false;
    if(c.type==='color')return hex(v)===hex(w);
    const a=asNum(v),b=asNum(w);return typeof a==='number'&&typeof b==='number'?Math.abs(a-b)<1e-9:String(v)===String(w);}
  // a control's value, or a reset, is told to add-ons ('texcast:param'), so another window can show the same
  const told=el=>dispatchEvent(new CustomEvent('texcast:param',{detail:{slide:slides.indexOf(el)}}));
  function setParam(el,c,v){const st=el._tc;if(!st)return;
    st.user=st.user||{};(st.user[c.target]=st.user[c.target]||{})[c.param]=v;
    if(st.back)delete st.back[c.target];draw(el,st);told(el);}
  function unset(el,glide){const st=el._tc;if(!st||!st.user)return;
    const ids=Object.keys(st.user);if(!ids.length)return;
    if(glide&&!quiet()){st.back=st.back||{};ids.forEach(id=>{const x=st.live[id];if(x&&x.v)st.back[id]={from:x.v,t0:performance.now()};});}
    st.user={};draw(el,st);settle(el,st);told(el);}
  // one control's element; in the panel it has a name and plain buttons
  function buildCtl(el,c,inPanel){
    const n=document.createElement('div');n.className='tc-ctl tc-'+c.kind;
    const name=i=>String((c.texts&&c.texts[i])||c.choices[i]);
    if(!inPanel){n.style.setProperty('--c','#'+c.color);n.style.setProperty('--ink','#'+c.ink);n.style.setProperty('--rule','#'+c.rule);
      n.style.setProperty('--k',2*Math.min(.32*c.h,1.6));n.style.setProperty('--L',100*(c.w-(c.readout>0?c.readout+2:0))/c.w+'%');}
    if(c.kind==='slider'){
      n.innerHTML='<div class="tk"><i class="fill"></i><i class="knob"></i></div>';
      const r=document.createElement('input');r.type='range';r.min=0;r.max=1000;r.step=1;r.setAttribute('aria-label',c.text||c.param);
      r.addEventListener('input',()=>setParam(el,c,fromPos(c,r.value/1000)));
      // after a drag the arrow keys go back to the deck, so a clicker still steps on
      let byPointer=false;r.addEventListener('pointerdown',()=>{byPointer=true;});
      r.addEventListener('change',()=>{if(byPointer){byPointer=false;r.blur();}});n.appendChild(r);
      if(inPanel||c.digits!=null)n.appendChild(document.createElement('output'));
    }else c.choices.forEach((v,i)=>{const b=document.createElement('button');b.type='button';b.setAttribute('aria-label',name(i));
      if(inPanel)b.textContent=name(i);
      else{const seg=c.w/c.choices.length;
        Object.assign(b.style,{left:100*(i*seg+.5)/c.w+'%',width:100*(seg-1)/c.w+'%',top:100*.3/c.h+'%',height:100*(c.h-.6)/c.h+'%'});}
      b.addEventListener('click',ev=>{ev.stopPropagation();setParam(el,c,choiceValue(c,i));});n.appendChild(b);});
    // a focused slider keeps its arrow keys (Tab reaches it); Page keys, which clickers send,
    // always step the deck; a click on a control never steps on
    n.addEventListener('keydown',ev=>{if(/^Page/.test(ev.key)&&ev.target.type==='range')ev.preventDefault();
      else if(/^(Arrow|Home|End)/.test(ev.key))ev.stopPropagation();
      if(ev.key==='Escape')ev.target.blur();});
    n.addEventListener('click',ev=>ev.stopPropagation());
    return n;}
  function syncOne(c,n,v){if(!n||v===undefined)return;
    if(c.kind==='slider'){const p=toPos(c,v),r=n.querySelector('input');
      n.style.setProperty('--p',p);r.value=Math.round(1000*p);r.setAttribute('aria-valuetext',fmt(c,v));
      const o=n.querySelector('output');if(o)o.textContent=fmt(c,v);}
    else n.querySelectorAll('button').forEach((b,i)=>{const on=sameChoice(c,v,i);b.classList.toggle('on',on);b.setAttribute('aria-pressed',on);});}
  const fmt=(c,v)=>(typeof asNum(v)==='number'?asNum(v).toFixed(c.digits==null?2:c.digits):String(v))+(c.unit?'\u2009'+c.unit:'');
  function syncCtls(el){const list=el._ctls;if(!list||!list.length)return;const st=el._tc;
    list.forEach(c=>{const x=st&&st.live[c.target],v=x&&x.v?x.v[c.param]:undefined;
      if(c.node){if(!c.mm||!c.node.style.getPropertyValue('--mm'))sizeCtl(c);syncOne(c,c.node,v);}
      syncOne(c,c.pnode,v);});}
  function sizeCtl(c){const w=c.node.offsetWidth;if(!w)return;c.mm=w/c.w;c.node.style.setProperty('--mm',c.mm+'px');}
  addEventListener('resize',()=>slides.forEach(el=>(el._ctls||[]).forEach(c=>{if(c.node)sizeCtl(c);})));
  function controls(el,step){const list=ctlsOf(el);if(!list.length)return;
    if(!el._ctlOn){el._ctlOn=1;list.forEach(c=>{if(c.panel)return;c.node=buildCtl(el,c,false);place(c.node,c);el.appendChild(c.node);});}
    list.forEach(c=>{if(c.node)c.node.hidden=!shown(c,step);});
    list.forEach(c=>{if(c.node)sizeCtl(c);});syncCtls(el);}
  // the explore panel
  const ex=document.createElement('div');ex.id='tc-explore';ex.className='tc-panel';ex.setAttribute('role','dialog');
  ex.setAttribute('aria-label','Explore');ex.hidden=true;
  ex.innerHTML='<div class="hd"><b>Explore</b><button type="button" class="rs">Reset</button><button type="button" class="x" aria-label="Close">\u00d7</button></div><div class="rows"></div>';
  document.body.appendChild(ex);
  ex.querySelector('.rs').addEventListener('click',ev=>{ev.stopPropagation();unset(slides[s],true);});
  ex.querySelector('.x').addEventListener('click',ev=>{ev.stopPropagation();openExplore(false);});
  ex.addEventListener('click',ev=>ev.stopPropagation());
  let exOn=false,exFor=null;
  function fillExplore(){const el=slides[s],list=ctlsOf(el).filter(c=>shown(c,k+1));
    if(!list.length){openExplore(false);return;}
    const key=el.id+'.'+(k+1);if(exFor===key)return;exFor=key;
    const rows=ex.querySelector('.rows');rows.innerHTML='';
    list.forEach(c=>{const row=document.createElement('div');row.className='row';
      const lab=document.createElement('span');lab.textContent=c.text||c.param;row.appendChild(lab);
      c.pnode=buildCtl(el,c,true);row.appendChild(c.pnode);rows.appendChild(row);});
    ctlsOf(el).forEach(c=>{if(!list.includes(c))c.pnode=null;});
    syncCtls(el);}
  function openExplore(on){
    if(on&&!ctlsOf(slides[s]).some(c=>shown(c,k+1)))on=false;
    if(!on)slides.forEach(el=>(el._ctls||[]).forEach(c=>{c.pnode=null;}));
    exOn=on;exFor=null;ex.hidden=!on;exBtn.classList.toggle('on',on);exBtn.setAttribute('aria-pressed',on);
    if(on)fillExplore();}
  // ---------------------------------------------------------------- drags and tilt
  // the current slide's running components, those over the pages first
  function liveNow(){const st=slides[s]._tc;if(!st)return[];
    return Object.values(st.live).filter(x=>x.inst).sort((a,b)=>a.node.classList.contains('behind')-b.node.classList.contains('behind'));}
  const coarse=matchMedia('(pointer: coarse)').matches,canTilt=coarse&&'DeviceOrientationEvent' in window;
  const tools=document.createElement('div');tools.className='tc-tools';document.body.appendChild(tools);
  // ---- the on-screen buttons (decision 53): which ones show is the deck's choice (\tcSetControls, given
  // to the page as TeXCast.barDefault) and then the viewer's (?controls=, or the add-on's menu), kept in the
  // browser for TeXCast decks on that site. By default none of the step, play, voice and dark mode buttons
  // show; Motion and Explore show on touch screens where a slide needs them. Keys, clickers, clicks and taps
  // work whatever shows.
  const BAR=['prev','next','play','voice','dark','motion','explore'],BKEY='texcast:controls';
  const barParse=v=>v==null?null:/^\s*none\s*$/i.test(String(v))?[]:
    String(v).toLowerCase().split(/[\s,]+/).filter((x,i,a)=>BAR.includes(x)&&a.indexOf(x)===i);
  const barStore={get(){try{return localStorage.getItem(BKEY);}catch(e){return null;}},
    put(v){try{if(v==null)localStorage.removeItem(BKEY);else localStorage.setItem(BKEY,v);}catch(e){}}};
  {const u=new URL(location.href),q=u.searchParams.get('controls');
    if(q!=null&&location.protocol!=='about:'){barStore.put(/^\s*(default|auto)\s*$/i.test(q)?null:(barParse(q).join(',')||'none'));
      u.searchParams.delete('controls');try{history.replaceState(history.state,'',u.href);}catch(e){}}}
  const barDeck=barParse(TeXCast.barDefault)||['motion','explore'];
  let barMine=barParse(barStore.get());
  const barList=()=>barMine||barDeck;
  const bar=TeXCast.bar={get list(){return barList().slice();},deck:barDeck.slice(),all:BAR.slice(),
    has:n=>barList().includes(n),get own(){return !!barMine;},
    set(list){barMine=list==null?null:barParse(Array.isArray(list)?list.join(','):list);
      barStore.put(barMine?barMine.join(',')||'none':null);barShow();},
    toggle(n){const l=barList().slice(),i=l.indexOf(n);if(i<0)l.push(n);else l.splice(i,1);bar.set(l);}};
  addEventListener('storage',e=>{if(e.key===BKEY||e.key===null){barMine=barParse(barStore.get());barShow();}});
  const mkBtn=(cls,text,title)=>{const b=document.createElement('button');b.className='tc-tilt tc-auto '+cls;b.type='button';
    b.textContent=text;b.title=title;b.setAttribute('aria-label',title);tools.appendChild(b);return b;};
  const prevBtn=mkBtn('tc-prev','\u2039','Previous step'),nextBtn=mkBtn('tc-next','\u203A','Next step');
  const viaAddon=f=>{const P=TeXCast.present;return P&&P[f]?P[f]:f==='back'?prev:next;};
  prevBtn.addEventListener('click',ev=>{ev.stopPropagation();viaAddon('back')();});
  nextBtn.addEventListener('click',ev=>{ev.stopPropagation();viaAddon('next')();});
  const tiltBtn=document.createElement('button');tiltBtn.className='tc-tilt';tiltBtn.type='button';tiltBtn.hidden=true;
  tiltBtn.textContent='Motion';tiltBtn.title='Use the device\'s motion';tools.appendChild(tiltBtn);
  const exBtn=document.createElement('button');exBtn.className='tc-tilt tc-exbtn';exBtn.type='button';exBtn.hidden=true;
  exBtn.textContent='Explore';exBtn.title='Explore this slide (E)';tools.appendChild(exBtn);
  exBtn.addEventListener('click',ev=>{ev.stopPropagation();openExplore(!exOn);});
  // dark mode (theme.js, decision 48): a button that shows while the pointer moves (or after a tap), and the I key
  const DK=TeXCast.dark,dkBtn=document.createElement('button');dkBtn.className='tc-tilt tc-dkbtn tc-auto';dkBtn.type='button';
  dkBtn.textContent='\u263E Dark';tools.appendChild(dkBtn);
  function dkLabel(){if(!DK)return;dkBtn.classList.toggle('on',DK.on);dkBtn.setAttribute('aria-pressed',DK.on);
    dkBtn.title='Dark mode '+(DK.on?'on':'off')+(DK.choice==='auto'?', following the device':'')+' (I)';}
  dkBtn.addEventListener('click',ev=>{ev.stopPropagation();if(DK)DK.toggle();});
  addEventListener('texcast:dark',dkLabel);dkLabel();addEventListener('texcast:dark',keepDrawn);
  // show the buttons chosen (and Motion and Explore only where the slide needs them); tell the add-ons
  function barShow(){prevBtn.hidden=!bar.has('prev');nextBtn.hidden=!bar.has('next');
    dkBtn.hidden=!DK||DK.fixed||!bar.has('dark');
    if(typeof interactive==='function'&&slides[s])interactive();
    dispatchEvent(new CustomEvent('texcast:bar',{detail:{list:bar.list}}));}
  let awakeT=0;
  const awake=ms=>{root.classList.add('tc-awake');clearTimeout(awakeT);
    awakeT=setTimeout(()=>{if(!tools.matches(':hover,:focus-within'))root.classList.remove('tc-awake');},typeof ms==='number'?ms:2500);};
  addEventListener('pointermove',ev=>{if(ev.pointerType!=='touch')awake();},{passive:true});
  addEventListener('touchstart',awake,{passive:true});
  TeXCast.awake=awake;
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
    tiltBtn.hidden=!(bar.has('motion')&&canTilt&&live.some(x=>x.inst.tilt));
    exBtn.hidden=!(bar.has('explore')&&coarse&&ctlsOf(slides[s]).length);
    if(exOn)fillExplore();}
  let grab=null;
  addEventListener('pointerdown',ev=>{
    if(ev.button>0||grab||ev.target.closest&&ev.target.closest('a,button,iframe,input,select,textarea,label,[contenteditable],.tc-overlay,.tc-panel,.tc-ctl,#tc-strip,#tc-menu'))return;
    const x=liveNow().find(x=>{if(!x.inst.drag)return false;const r=x.node.getBoundingClientRect();
      return ev.clientX>=r.left&&ev.clientX<=r.right&&ev.clientY>=r.top&&ev.clientY<=r.bottom;});
    if(x)grab={x,id:ev.pointerId,X:ev.clientX,Y:ev.clientY,on:false};},true);
  // a drag is told to add-ons too ('texcast:drag', the component's id and the drag)
  function dragged(x,d){try{x.inst.drag(d);}catch(e){console.error(e);}
    const st=slides[s]._tc,id=st&&Object.keys(st.live).find(i=>st.live[i]===x);
    if(id)dispatchEvent(new CustomEvent('texcast:drag',{detail:Object.assign({id},d)}));}
  addEventListener('pointermove',ev=>{
    if(!grab||ev.pointerId!==grab.id)return;
    const g=grab,dx=ev.clientX-g.X,dy=ev.clientY-g.Y,r=g.x.node.getBoundingClientRect();
    if(!g.on){if(Math.hypot(dx,dy)<6)return;g.on=true;dragged(g.x,{phase:'start',dx:0,dy:0});}
    g.X=ev.clientX;g.Y=ev.clientY;TeXCast.deck.grabbed=Date.now();
    dragged(g.x,{phase:'move',dx:dx/Math.max(1,r.width),dy:dy/Math.max(1,r.height)});},true);
  const ungrab=ev=>{if(!grab||ev.pointerId!==grab.id)return;const g=grab;grab=null;
    if(g.on){TeXCast.deck.grabbed=Date.now();dragged(g.x,{phase:'end',dx:0,dy:0});}};
  addEventListener('pointerup',ungrab,true);addEventListener('pointercancel',ungrab,true);
  const justGrabbed=()=>Date.now()-(TeXCast.deck.grabbed||0)<400;
  function next(instant){const n=stepsOf(s);if(k<n-1)show(s,k+1,1,instant);else if(s<slides.length-1)show(s+1,0,1,instant);}
  function prev(instant){if(k>0)show(s,k-1,1,instant);else if(s>0)show(s-1,stepsOf(s-1)-1,1,instant);}
  // for add-ons: slide i counts from 0, step from 1
  // the keyboard comes back from a page in a frame (a plugin, an embed) to the slides. blur() is enough but for WebKit, where a frame
  // keeps the keyboard until something on this page takes it
  function keysBack(){const a=document.activeElement,b=document.body;if(!a||a.tagName!=='IFRAME')return;a.blur();
    if(document.activeElement!==a)return;b.tabIndex=-1;b.focus({preventScroll:true});b.blur();b.removeAttribute('tabindex');}
  TeXCast.deck={slides,keysBack,get pos(){return{slide:s,step:k+1};},steps:stepsOf,
    show:(i,step,instant)=>show(i,step-1,1,instant),next,prev,layersAt,
    find:id=>slides.findIndex(x=>x.id===id),grabbed:0,justGrabbed,
    explore:on=>openExplore(on==null?!exOn:on),resetControls:()=>unset(slides[s],true),
    // for a window that mirrors this one: the values set by controls on slide i, and setting them; a drag
    user:i=>{const st=slides[i]&&slides[i]._tc;return st&&st.user?JSON.parse(JSON.stringify(st.user)):{};},
    setUser:(i,u)=>{const el=slides[i],st=el&&el._tc;if(!st)return;u=u||{};
      if(JSON.stringify(st.user||{})===JSON.stringify(u))return;
      const none=!Object.keys(u).length;st.user=JSON.parse(JSON.stringify(u));if(st.back)st.back={};
      draw(el,st);if(none)settle(el,st);},
    drag:(id,d)=>{const st=slides[s]._tc,x=st&&st.live[id];if(x&&x.inst&&x.inst.drag)try{x.inst.drag(d);}catch(e){console.error(e);}}};
  if(!addons.includes('present')){
    document.addEventListener('keydown',e=>{
      if(['ArrowRight',' ','PageDown'].includes(e.key)){e.preventDefault();next();}
      else if(['ArrowLeft','PageUp'].includes(e.key)){e.preventDefault();prev();}
      else if(e.key==='Home')show(0,0,1);
      else if(e.key==='End')show(slides.length-1,0,1);
      else if((e.key==='e'||e.key==='E')&&!e.ctrlKey&&!e.metaKey&&!e.altKey)openExplore(!exOn);
      else if((e.key==='i'||e.key==='I')&&!e.ctrlKey&&!e.metaKey&&!e.altKey){if(DK&&!DK.fixed)DK.toggle();}
      else if(e.key==='Escape'&&exOn)openExplore(false);});
    document.addEventListener('click',e=>{if(e.target.closest('a,button,iframe,input,label,.component,.tc-ctl,.tc-panel')||justGrabbed())return;(e.clientX<innerWidth/3?prev:next)();});
    addEventListener('hashchange',()=>{const i=fromHash();if(i)show(i[0],i[1],0);});
  }
  function fromHash(){const m=location.hash.slice(1).match(/^(.*)\.(\d+)$/);
    const i=m?slides.findIndex(x=>x.id===m[1]):-1;return i>=0?[i,+m[2]-1]:null;}
  barShow();
  // the presenter window shows the slides in frames of their own, so its own copy stays still
  if(!/[?&]presenter(=|&|$)/.test(location.search)){const h=fromHash();
    if(h)show(h[0],h[1],0);else show(0,0,0);}
})();
