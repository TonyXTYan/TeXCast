// Optional viewer, checks and local file inspector. The index does not depend on them.
const data = await fetch('catalog.json').then(r=>r.json());
const $ = s=>document.querySelector(s);
const esc = s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const home = '<a href="#library">TeXCast</a>';
const ib = (key,title,attrs)=>'<button '+attrs+' aria-label="'+title+'">'+(key==='prev'?'Previous':'Next')+'</button>';
let cleanup, app, local, device = 'desktop';

export function render(hash,main){
 app=main;
 cleanup=()=>{};
 const [kind,id,tab]=hash.split('/');
 const d=data.find(item=>item.id===id);
 document.title=(d?.title || (kind==='benchmarks'?'Benchmarks':'Local file'))+' — TeXCast';
 if(kind==='benchmarks') benchmarks();
 else if(kind==='open'||(kind==='local'&&!local)) openFile();
 else if(kind==='local') showLocal();
 else if(d) viewer(d,tab);
 else app.innerHTML=home+' — Example unavailable.';
 return ()=>cleanup();
}
function devices(){
 return '<label>Width <select id="width"><option value="desktop">Fit</option><option value="tablet">768 px</option><option value="phone">390 px</option></select></label>';
}
function wireDevices(frame){
 const select=$('#width');
 select.value=device;
 select.onchange=()=>{device=select.value;frame.className=device};
 select.onchange();
}
function viewer(d,mode){
 const deck=d.kind!=='Documents';
 const tabs={html:'HTML',...(d.latexml?{latexml:'HTML by LaTeXML'}:{}),pdf:'PDF',compare:'Compare',...(d.kind==='Slides'?{handout:'Handout'}:{}),source:'Source'};
 if(!Object.hasOwn(tabs,mode)) mode='html';
 const live=mode==='html'||mode==='compare'||mode==='latexml';
 const url=d.path+(mode==='handout'?'-handout.pdf':mode==='pdf'?'.pdf':mode==='latexml'?'-latexml.html':'.html');
 const fig=data.find(x=>x.id===d.id+'-figures')||(/^thesis\b/.test(d.id)?data.find(x=>x.id==='journal-figures'):null);
 const tabsHtml=Object.entries(tabs).map(([k,v])=>k===mode?'<b>'+v+'</b>':'<a href="#example/'+d.id+'/'+k+'">'+v+'</a>').join(' ');
 app.innerHTML='<div class="work"><div class="tools">'+home+' / <b>'+d.title+'</b> <span class="tabs">'+tabsHtml+
   (fig?' <a href="#example/'+fig.id+'">Figures</a>':'')+'</span>'+
   (live&&!deck?devices():'')+(mode==='source'?'':'<a href="'+url+'" target="_blank" rel="noopener">Open original</a>')+
   '</div><div class="stage"></div><div class="hint">'+d.hint+'</div></div>';
 const stage=$('.stage');
 if(mode==='source'){
   stage.innerHTML='<iframe title="Source files" src="source/'+d.id+'.html"></iframe>';
   return;
 }
 let p=1,player,updatePage;
 if(live){
   stage.innerHTML='<section><div class="pane"><iframe title="'+d.title+'" allowfullscreen class="'+(deck?'deck':'')+'"></iframe></div>'+
     (deck?'<div class="framebar">'+ib('prev','Previous step','id="prev"')+'<span id="position"></span>'+ib('next','Next step','id="next"')+'</div>':'')+'</section>';
   const frame=stage.querySelector('iframe');
   if(!deck)wireDevices(frame);
   else frame.onload=()=>{
    const win=frame.contentWindow;
    player=win.TeXCast?.deck;if(!player)return;
    function sync(){
      const {slide,step}=player.pos;
      const pos=$('#position');if(!pos||!frame.isConnected)return;
      pos.textContent='Slide '+(slide+1)+' of '+d.slides+' · Step '+step+' of '+player.steps(slide);
      $('#prev').disabled=!slide&&step===1;
      $('#next').disabled=slide===d.slides-1&&step===player.steps(slide);
      p=step;for(let i=0;i<slide;i++)p+=player.steps(i);
      if(updatePage)updatePage(p)
    }
    $('#prev').onclick=()=>player.prev();$('#next').onclick=()=>player.next();
    win.addEventListener('texcast:show',sync);sync();
   };
   frame.src=url;
 }
 if(mode==='pdf'||mode==='compare'||mode==='handout'){
   const section=document.createElement('section');
   const handout=mode==='handout',n=handout?d.slides:d.pages;
   const pdf=d.path+(handout?'-handout':'');
   section.innerHTML='<div class="pane printview"><img alt=""></div><div class="framebar">'+ib('prev','Previous page','id="prevpage"')+
    '<div class="row"><b>Page</b><input type="number" aria-label="Page number" min="1" max="'+n+'" value="1"> of '+n+'</div>'+ib('next','Next page','id="nextpage"')+'<span class="sep"></span><a href="'+pdf+'.pdf" download>Download PDF</a></div>';
   stage.append(section);
   const img=section.querySelector('img'),field=section.querySelector('input');
   img.onclick=()=>img.classList.toggle('zoom');
   updatePage=k=>{
    p=Math.min(n,Math.max(1,Math.round(k)||1));
    field.value=p;img.src=pdf+'-p'+p+'.jpg';img.alt=d.title+', print page '+p;
    img.parentNode.scrollTo(0,0);
    $('#prevpage').disabled=p===1;$('#nextpage').disabled=p===n;
   };
   function move(k){
    updatePage(k);
    if(player){let step=p,s=0;while(s<d.slides-1&&step>player.steps(s)){step-=player.steps(s);s++}player.show(s,step,true)}
   }
   $('#prevpage').onclick=()=>move(p-1);$('#nextpage').onclick=()=>move(p+1);
   field.onchange=()=>move(Number(field.value));field.onkeydown=e=>{if(e.key==='Enter')field.blur()};
   updatePage(p);
 }
}
function openFile(){
 app.innerHTML='<div class="index">'+home+'<h2>Open a local file</h2><p>Choose a TeXCast HTML export, a JSONL manifest, or a TeX source file. You can also drop the file here.</p><input type="file" accept=".html,.htm,.jsonl,.tex" aria-label="Local file"><p>Files stay in this tab. Use trusted files only. Local HTML runs in an isolated frame, so some embedded controls and linked files may be unavailable.</p><p id="error" role="alert"></p></div>';
 const input=app.querySelector('input');
 input.onchange=()=>read(input.files[0]);
 async function read(file){
   if(!file)return;
   try{
     const type=file.name.split('.').pop().toLowerCase();
     if(!['html','htm','jsonl','tex'].includes(type))throw Error('Choose an HTML, JSONL or TeX file.');
     const txt=await file.text();
     let records;
     if(type==='jsonl'){
       records=txt.split(/\r?\n/).filter(l=>l.trim()).map((l,i)=>{try{return JSON.parse(l)}catch{throw Error('Invalid JSON at record '+(i+1)+'.')}});
       if(!records[0]?.texcast||records.some(r=>!r||typeof r!=='object'))throw Error('Expected a TeXCast manifest with a version header.');
     }
     if(!input.isConnected)return;
     local={name:file.name,type,txt,records};
     if(location.hash==='#local')showLocal();else location.hash='local';
   }catch(e){if(input.isConnected)$('#error').textContent=e.message}
 }
 window.ondragover=e=>e.preventDefault();
 window.ondrop=e=>{e.preventDefault();read(e.dataTransfer.files[0])};
 cleanup=()=>{window.ondragover=null;window.ondrop=null};
}
function showLocal(){
 const {type,name,txt,records}=local;
 const heading=home+' / <a href="#open">Open local file</a> / '+esc(name);
 if(type==='jsonl'||type==='tex'){
   app.innerHTML='<div class="index">'+heading+'<p id="stats"></p><pre></pre></div>';
   if(type==='tex'){$('pre').textContent=txt;return}
   const slides=records.filter(r=>r.slide&&r.steps&&r.number);
   const counts=['page','tween','morph','embed'].map(k=>records.filter(r=>r[k]).length+' '+k+'s');
   $('#stats').textContent=['TeXCast '+records[0].texcast,records[0].mode,slides.length+' slides',slides.reduce((n,r)=>n+Number(r.steps),0)+' steps',...counts].join(' · ');
   $('pre').textContent=records.map(r=>JSON.stringify(r,null,2)).join('\n');return
 }
 app.innerHTML='<div class="work"><div class="tools">'+heading+devices()+'</div><div class="stage"><section><div class="pane"></div></section></div></div>';
 const f=document.createElement('iframe');f.title=name;f.setAttribute('sandbox','allow-scripts');f.referrerPolicy='no-referrer';
 $('.pane').append(f);
 f.srcdoc='<!DOCTYPE html><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data: blob:; style-src \'unsafe-inline\'; script-src \'unsafe-inline\' blob:; font-src data:; media-src data: blob:; frame-src blob: data:; base-uri \'none\'; form-action \'none\'">'+txt;
 wireDevices(f);
}
function benchmarks(){
 app.innerHTML='<div class="index">'+home+'<h2>Benchmarks</h2><p>Check HTML, links, slide steps and print files in this browser.</p>'+
  '<p>The <a href="#example/manual/compare">kaobook manual</a> should have 53 margin items, 29 chapter contents links and 5 side citation links. Margins are checked at 1150 and 390 pixels. Print indexes and some title material appear only in the PDF.</p>'+
  '<button id="run">Run checks</button> <span id="status" aria-live="polite">'+data.length+' examples ready</span>'+
  '<table><thead><tr><th>Example</th><th>Checks</th><th>Result</th></tr></thead><tbody>'+
  data.map(d=>'<tr id="row-'+d.id+'"><td><a href="#example/'+d.id+'">'+d.title+'</a></td><td>'+d.info+'</td><td>Ready</td></tr>').join('')+'</tbody></table></div>';
 let active=true;
 cleanup=()=>{active=false;$('#probe')?.remove()};
 const run=$('#run'),status=$('#status');
 run.onclick=async()=>{
   run.disabled=true;run.textContent='Running…';let passed=0;
   for(const [i,d] of data.entries()){
     if(!active)return;
     status.textContent='Running '+(i+1)+' of '+data.length;
     const row=$('#row-'+d.id),msg=row.cells[2],detail=row.cells[1];
     msg.className='';msg.textContent='Running…';
     const frame=document.createElement('iframe');frame.id='probe';frame.title='Test frame';frame.setAttribute('inert','');frame.setAttribute('aria-hidden','true');
     try{
       detail.textContent=await testBuild(d,frame);
       msg.textContent='Passed';msg.className='pass';passed++
     }catch(e){msg.textContent='Review';msg.className='fail';detail.textContent=e.message}
     finally{frame.remove()}
   }
   status.textContent=passed+' of '+data.length+' examples passed in this browser';
   run.textContent='Run again';run.disabled=false
 }
}
async function testBuild(d,f){
 function expect(ok,reason){if(!ok)throw Error(reason)}
 const timeout=AbortSignal.timeout(15000);
 const load=new Promise((resolve,reject)=>{
    f.onload=resolve;timeout.onabort=()=>reject(Error('Preview timed out.'));
    f.src=d.path+'.html';document.body.append(f)
 });
 const [_,pdf]=await Promise.all([load,fetch(d.path+'.pdf',{signal:timeout})]);
 expect(pdf.ok&&(await (await pdf.blob()).slice(0,5).text())==='%PDF-','Print file unavailable.');
 const doc=f.contentDocument,win=f.contentWindow;
 const els=s=>[...doc.querySelectorAll(s)];
 const report=[];
 if(d.slides){
   const player=win.TeXCast?.deck;
   expect(player&&player.slides.length===d.slides,'Unexpected slide count.');
   const count=Array.from(player.slides,(_,i)=>player.steps(i)).reduce((a,b)=>a+b,0);
   expect(count===d.steps&&count===d.pages,'Step count differs from print.');
   player.show(0,1,true);player.next(true);
   expect(player.pos.step===2,'Player did not advance.');
   report.push(d.slides+' slide'+(d.slides>1?'s':''),count+' steps','Playback')
 }else{
   expect(doc.querySelector('article')&&!doc.querySelector('.ltx_ERROR'),'Document conversion error.');
   const links=els('a[href^="#"]');
   expect(links.every(a=>doc.getElementById(decodeURIComponent(a.hash.slice(1)))),'Missing internal link target.');
   expect(els('.plate').length===d.plots&&els('article math').length===d.math,'Unexpected figure or equation count.');
   expect(els('article img').every(img=>img.complete&&img.naturalWidth>0),'A figure did not load.');
   report.push(links.length+' internal links',d.math+' equations');
   if(d.plots)report.push(d.plots+' live figure'+(d.plots===1?'':'s'));
   if(d.id==='relativity'){
    const plots=els('.window.vector.live');
    const steps=els('.plate .step').reduce((n,el)=>n+Number(el.textContent.split('/')[1]),0);
    expect(plots.length===d.plots&&steps===d.steps,'Missing textbook figures or steps.');
    expect(els('.experiment .scene').length===8&&els('.probe').length===5,'Missing experiment or coordinate readout.');
    report.push(steps+' steps','8 experiments','5 coordinate probes');
   }
   if(d.id==='kaobook'||d.id==='manual'){
    const margin=els('.tc-margin,.ltx_role_margin,.ltx_role_sidenote,.tc-margintoc');
    expect(margin.length===(d.id==='manual'?53:5),'Unexpected margin count.');
    expect(els('.tc-margintoc a').length===(d.id==='manual'?29:3),'Missing chapter contents links.');
    if(d.id==='manual')expect(els('.tc-sidecite cite a').length===5,'Missing side citations.');
    doc.documentElement.dataset.layout='auto';
    for(const width of [1150,390]){
     f.style.width=width+'px';await new Promise(done=>setTimeout(done,80));
     let last=-Infinity;
     expect(doc.documentElement.scrollWidth<=width+1,'Horizontal overflow at '+width+' px.');
     for(const item of margin){
       const box=item.getBoundingClientRect();
       expect(box.height>0&&box.top>=last-1&&box.left>=-1&&box.right<=width+1,'Margin overlap or clipping at '+width+' px.');
       expect(win.getComputedStyle(item).float===(width===390?'none':'right'),'Unexpected margin position at '+width+' px.');
       last=box.bottom
     }
    }
    report.push(margin.length+' margin items','Desktop and phone')
   }
 }
 return report.join(' · ')+' · PDF'
}
