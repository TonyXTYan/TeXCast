/* TeXCast player. LPPL 1.3c or later (see LICENSE).
   Keys: right, space, page down = next step; left, page up = back; home, end.
   The URL hash #<slide>.<step> is kept up to date, so a link opens on that step.
   Live embeds (data-embeds) are loaded when their step shows and removed when the slide
   is left, so a page that animates never runs in the background. Keys typed inside an
   embed go to it; click outside it to step on. */
(function(){
  const slides=[...document.querySelectorAll('.slide')];
  const TeXCast=window.TeXCast=window.TeXCast||{};TeXCast.scripts=TeXCast.scripts||{};
  let s=0,k=0;
  function show(ns,nk,push){
    ns=Math.max(0,Math.min(slides.length-1,ns));
    const steps=slides[ns].querySelectorAll('.step');
    nk=Math.max(0,Math.min(steps.length-1,nk));
    slides.forEach((el,i)=>el.classList.toggle('on',i===ns));
    // a step is the whole page at that step: show it over the ones before, so a fade never shows a gap
    steps.forEach((el,i)=>el.classList.toggle('on',i<=nk));
    if(ns!==s)embeds(slides[s],-1);
    s=ns;k=nk;embeds(slides[ns],k+1);
    const anims=JSON.parse(slides[ns].dataset.anims||'[]');
    anims.forEach(a=>{if(a.script&&TeXCast.scripts[a.script])TeXCast.scripts[a.script](slides[ns],k+1,a);});
    if(push)history.replaceState(null,'','#'+slides[ns].id+'.'+(k+1));
  }
  function embeds(el,step){
    const list=JSON.parse(el.dataset.embeds||'[]');
    list.forEach(e=>{
      let f=el.querySelector('iframe[data-embed="'+CSS.escape(e.embed)+'"]');
      if(step<e.from){if(f)f.remove();return;}
      if(f)return;
      f=document.createElement('iframe');f.dataset.embed=e.embed;f.title=e.title||'Live figure';
      f.src=e.url;f.setAttribute('allow','fullscreen');f.setAttribute('referrerpolicy','no-referrer');
      const W=(e.canvas||[160,90])[0],H=(e.canvas||[160,90])[1];
      Object.assign(f.style,{left:100*e.x/W+'%',top:100*(H-e.y-e.h)/H+'%',width:100*e.w/W+'%',height:100*e.h/H+'%'});
      el.appendChild(f);});
  }
  function next(){const n=slides[s].querySelectorAll('.step').length;if(k<n-1)show(s,k+1,1);else if(s<slides.length-1)show(s+1,0,1);}
  function prev(){if(k>0)show(s,k-1,1);else if(s>0)show(s-1,slides[s-1].querySelectorAll('.step').length-1,1);}
  document.addEventListener('keydown',e=>{
    if(['ArrowRight',' ','PageDown'].includes(e.key)){e.preventDefault();next();}
    else if(['ArrowLeft','PageUp'].includes(e.key)){e.preventDefault();prev();}
    else if(e.key==='Home')show(0,0,1);
    else if(e.key==='End')show(slides.length-1,0,1);});
  document.addEventListener('click',e=>{if(e.target.closest('iframe'))return;(e.clientX<innerWidth/3?prev:next)();});
  const m=location.hash.slice(1).match(/^(.*)\.(\d+)$/);
  const i=m?slides.findIndex(x=>x.id===m[1]):-1;
  if(i>=0)show(i,+m[2]-1,0);else show(0,0,0);
})();
