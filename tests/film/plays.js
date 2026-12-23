/* Whether a browser plays the films: each video is put in a page of its own in headless Chrome and played for a while (tests/film.sh).
     node plays.js FILM.mp4 ..
   Part of TeXCast. LPPL 1.3c or later (see LICENSE). */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), {pathToFileURL} = require('url');
const {findChrome, openBrowser} = require('../../tools/html/film.js');
(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'texcast-plays-')), browser = openBrowser(findChrome(), tmp); let bad = 0;
  try { for (const f of process.argv.slice(2)) {
    const page = path.join(tmp, 'page.html'); fs.writeFileSync(page, `<video muted loop playsinline src="${pathToFileURL(path.resolve(f)).href}"></video>`);
    const {targetId} = await browser.send('Target.createTarget', {url: pathToFileURL(page).href}), {sessionId} = await browser.send('Target.attachToTarget', {targetId, flatten: true});
    const ask = expression => browser.send('Runtime.evaluate', {awaitPromise: true, returnByValue: true, expression}, sessionId);
    for (let k = 0; k < 200; k++) { const r = await ask("location.protocol==='file:'&&document.readyState!=='loading'&&!!document.querySelector('video')").catch(() => null); if (r && r.result.value) break; await new Promise(r => setTimeout(r, 50)); }
    const r = await ask(`(async()=>{const v=document.querySelector('video'),end=Date.now()+20000;try{await Promise.race([v.play(),new Promise((_,no)=>setTimeout(()=>no('it did not start in 20 s'),20000))]);}catch(e){return [String(e),v.error&&v.error.message];}
      while(v.currentTime<.5&&Date.now()<end)await new Promise(r=>setTimeout(r,20));return [v.currentTime>=.5,v.videoWidth,v.videoHeight,Math.round(v.duration*10)/10];})()`);
    const x = r.result.value, ok = Array.isArray(x) && x[0] === true && x[1] === 640 && x[2] === 360 && x[3] > 3; if (!ok) bad++;
    console.log(`${ok ? 'ok   ' : 'FAIL '} Chrome plays ${path.basename(f)}${ok ? '' : '  ' + JSON.stringify(x)}`);
    await browser.send('Target.closeTarget', {targetId});
  } } finally { await browser.close(); fs.rmSync(tmp, {recursive: true, force: true, maxRetries: 5}); }
  process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL  ' + e.stack); process.exit(1); });
