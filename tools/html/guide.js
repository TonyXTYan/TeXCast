/* guide.js: the guided mode of the TeXCast HTML player (tools/texcast -G, steps2html --guide).
   Part of TeXCast. LPPL 1.3c or later (see LICENSE). Decision 50.
   The deck plays by itself, like a narrated video: each step stays on screen for as long as
   its caption (\tcCaption, data-captions on its slide) takes to read, or for its wait=, then
   the player moves on, through every slide, and stops at the end. With the voiceover on, each
   caption is heard when it first shows: its recording (audio=) where it has one, else the
   browser's own speech reading its words (say=, or the caption's text from the PDF), and the
   deck moves on when the voice has finished. The voiceover is off until the viewer turns it
   on, and is not remembered: every visit starts with it off.
   Play / Pause: the K key, and the Play button where the deck or the viewer shows it (play in
   \tcSetControls or ?controls=). Voiceover on / off: the V key, and the Voice button (voice).
   Stepping by hand while it plays goes on playing from the new step;
   pausing stops the voice at once. A step with no caption stays 4 s (window.TeXCast.guideWait), and
   wait= on its slide sets it for each step (data-waits).
   By itself (decision 75): the deck (\tcSetGuided, or -K, given to the page as TeXCast.guided) or the
   page's address (?guided=) can ask for autoplay, repeat and wait=<seconds>. With autoplay the deck
   starts when it is opened and moves only while it can be seen: in a hidden tab, or scrolled out of
   view in the page that it is embedded in, it waits, and goes on when it is back. It does not
   start by itself for a viewer who asks for reduced motion (K still plays it), nor in the frames of the
   presenter window. With repeat it goes on from the first step again instead of stopping. A deck
   that plays by itself ends at its last main slide, before the backups.
   Events: 'texcast:guide' on window, detail {playing, voice}. window.TeXCast.guide: {play(),
   pause(), toggle(), voice(on), get playing, get voiceOn, get waiting (playing, but out of sight),
   settings: {autoplay, repeat, wait}}. */
(function(){
  'use strict';
  const T = window.TeXCast, d = T && T.deck;
  if (!d) return;
  const S = d.slides;
  const caps = S.map(el => { try { return JSON.parse(el.dataset.captions || '[]'); } catch (e) { return []; } });
  const speech = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
  const waits = S.map(el => { try { return JSON.parse(el.dataset.waits || '[]'); } catch (e) { return []; } });
  let playing = false, voice = false, timer = 0, audio = null, utter = null, mine = false, token = 0;
  const GAP = 0.6, MIN = 2.5, BRIEF = 0.4;
  // ---- what the deck asks for, and the page's address over it (a wait= holds until another is given)
  const read = v => { const out = {autoplay: false, repeat: false, wait: null};
    for (const x of String(v).toLowerCase().replace(/\s*=\s*/g, '=').split(/[\s,]+/)) { const m = /^wait=(\d+\.?\d*|\.\d+)$/.exec(x);
      if (m) out.wait = +m[1]; else if (x === 'autoplay' || x === 'repeat') out[x] = true; }
    return out; };
  const Q = new URLSearchParams(location.search), deckSays = read(T.guided || ''), asked = Q.get('guided');
  const set = asked == null ? deckSays : read(asked); if (set.wait == null) set.wait = deckSays.wait;
  if (Q.has('presenter') || Q.has('mirror') || (T.addons || []).includes('loop')) set.autoplay = false;   // (a looping build stays on its slide, loop.js)
  // the end: the last step, or for a deck that plays by itself or repeats that of the last main slide
  const lastMain = (() => { let i = S.length - 1; while (i > 0 && /^B/i.test(S[i].dataset.number || '')) i--; return /^B/i.test(S[i].dataset.number || '') ? S.length - 1 : i; })();
  const lastStep = () => { const p = d.pos; return p.step === d.steps(p.slide) && (p.slide === S.length - 1 || ((set.autoplay || set.repeat) && p.slide === lastMain)); };
  // the caption shown on step k of slide i, and whether it starts there
  function captionAt(i, k) {
    let c = null; for (const x of caps[i]) if (k >= (x.from || 1) && (x.until == null || k <= x.until)) c = x;
    return c;
  }
  const words = t => String(t || '').trim().split(/\s+/).filter(Boolean).length;
  // never less than the step's own animations take (\tcPlay), and a moment to look at the result
  const plays = () => { const p = d.pos; return T.play && T.play.time ? T.play.time(p.slide, p.step) : 0; };
  // the slide's own time for this step (wait= on tcslide: one for each step, the last one for those after it)
  function own() { const p = d.pos, w = waits[p.slide]; return w.length ? w[Math.min(p.step, w.length) - 1] : null; }
  // how long to stay on this step, silent: goesOn when its caption was there on the step before
  function reading(c, goesOn) {
    const t = plays(), w = own();
    return Math.max(t ? t + 0.8 : 0, set.repeat ? BRIEF : 0, c && !goesOn && c.wait != null ? +c.wait : w != null ? +w : c ? (goesOn ? MIN : Math.max(MIN, 0.9 + words(c.say) / 2.9))
      : t ? 0 : set.wait != null ? set.wait : +(T.guideWait || 4));
  }
  function hush() {
    clearTimeout(timer); timer = 0; token++;
    if (audio) { try { audio.pause(); } catch (e) {} audio = null; }
    if (utter && speech) { try { speechSynthesis.cancel(); } catch (e) {} utter = null; }
  }
  function after(s) { const t = token; clearTimeout(timer); timer = setTimeout(() => { if (t === token) advance(); }, Math.max(0, s) * 1000); }
  function advance() {
    if (!playing) return;
    if (lastStep()) { if (set.repeat) again(0, 1); else pause(); return; }
    mine = true; try { d.next(); } finally { mine = false; }
  }
  // show a step from its beginning, with the animations that belong to it
  function again(i, step) {
    mine = true; try { d.show(i, step); } finally { mine = false; }
    if (T.play && T.play.begin) T.play.begin(i, step);
  }
  // on every step while playing: speak or wait, then move on
  function plan(fresh) {
    hush(); if (!playing || held) return;
    const p = d.pos, c = captionAt(p.slide, p.step), starts = c && (c.from || 1) === p.step;
    if (!voice || !c || !(starts || fresh)) { after(reading(c, !!c && !(starts || fresh))); return; }
    const t = token, done = () => { if (t === token) after(GAP); };
    if (c.audio) {
      audio = new Audio(c.audio);
      audio.addEventListener('ended', done); audio.addEventListener('error', () => { if (t === token) after(reading(c)); });
      audio.play().catch(() => { if (t === token) after(reading(c)); });
      return;
    }
    if (speech && c.say) {
      utter = new SpeechSynthesisUtterance(c.say);
      utter.lang = document.documentElement.lang || 'en';
      utter.onend = done; utter.onerror = () => { if (t === token) after(GAP); };
      try { speechSynthesis.cancel(); speechSynthesis.speak(utter); } catch (e) { after(reading(c)); }
      // some browsers never end an utterance that cannot be spoken: move on in any case
      const back = token; setTimeout(() => { if (back === token && utter && !speechSynthesis.speaking && !speechSynthesis.pending) after(GAP); }, 1500);
      return;
    }
    after(reading(c));
  }
  addEventListener('texcast:show', () => { if (playing) plan(!mine); });
  // ---- the buttons, beside the player's own (bottom left)
  const tools = document.querySelector('.tc-tools') || document.body;
  const btn = (cls, title) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'tc-tilt ' + cls; b.title = title; tools.appendChild(b); return b; };
  const playB = btn('tc-play tc-auto', 'Play the deck by itself (K)'), voiceB = btn('tc-voice tc-auto', 'Voiceover (V)');
  // the buttons show only when the deck or the viewer chose them (TeXCast.bar, decision 53); K and V always work
  function shown() { const B = T.bar; playB.hidden = !(B && B.has('play')); voiceB.hidden = !(B && B.has('voice')); }
  addEventListener('texcast:bar', shown);
  function label() {
    playB.textContent = playing ? '\u275A\u275A Pause' : '\u25B6 Play';
    playB.setAttribute('aria-pressed', playing);
    voiceB.textContent = voice ? '\uD83D\uDD0A Voice on' : '\uD83D\uDD08 Voice off';
    voiceB.setAttribute('aria-pressed', voice); voiceB.classList.toggle('on', voice);
    dispatchEvent(new CustomEvent('texcast:guide', {detail: {playing, voice}}));
  }
  function play(here) {   // at the end it starts again, unless the page has just been opened there
    if (playing) return;
    if (lastStep() && here !== true) again(0, 1);
    playing = true; label(); plan(true);
  }
  function pause() { if (!playing) return; playing = false; hush(); label(); }
  function setVoice(on) {
    voice = !!on; label();
    if (!voice) { if (playing && !held) { const p = d.pos, c = captionAt(p.slide, p.step); hush(); after(c ? Math.min(reading(c), MIN) : reading(c)); } }
    else if (playing) plan(true);
  }
  playB.addEventListener('click', ev => { ev.stopPropagation(); playing ? pause() : play(); });
  voiceB.addEventListener('click', ev => { ev.stopPropagation(); setVoice(!voice); });
  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || '')) return;
    if (e.key === 'k' || e.key === 'K') { e.preventDefault(); playing ? pause() : play(); }
    else if (e.key === 'v' || e.key === 'V') { e.preventDefault(); setVoice(!voice); }
  });
  // ---- a page that is hidden (another tab) pauses. One that plays by itself waits instead until it is back, also
  // while it is out of view where it is embedded: what is seen of the deck, through the frames around it
  let held = false, seen = true, late = false;
  function look() {
    const h = document.visibilityState === 'hidden' || !seen; if (h === held) return;
    held = h; if (h) { hush(); return; }
    const first = late; late = false; if (!playing) return;
    if (first) { const p = d.pos; again(p.slide, p.step); } else plan(true);   // seen for the first time: from the step's beginning
  }
  document.addEventListener('visibilitychange', () => { if (set.autoplay) look(); else if (document.visibilityState === 'hidden') pause(); });
  function autoplay() {
    late = document.visibilityState === 'hidden';
    if (window.IntersectionObserver) {   // it answers once the page is drawn, and until then the deck waits
      seen = false; let first = true;
      new IntersectionObserver(es => { seen = es[es.length - 1].intersectionRatio >= 0.24; if (first && !seen) late = true; first = false; look(); }, {threshold: [0, 0.25]}).observe(S[0].parentNode);
    }
    held = late || !seen;
    if (!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) play(true);
  }
  label(); shown();
  T.guide = {play: () => play(), pause, toggle: () => playing ? pause() : play(), voice: setVoice,
    get playing() { return playing; }, get voiceOn() { return voice; }, get waiting() { return playing && held; }, settings: Object.assign({}, set)};
  if (set.autoplay) autoplay();
})();
