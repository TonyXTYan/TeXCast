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
   pausing stops the voice at once. A step with no caption stays 4 s (window.TeXCast.guideWait).
   Events: 'texcast:guide' on window, detail {playing, voice}. window.TeXCast.guide: {play(),
   pause(), toggle(), voice(on), get playing, get voiceOn}. */
(function(){
  'use strict';
  const T = window.TeXCast, d = T && T.deck;
  if (!d) return;
  const S = d.slides;
  const caps = S.map(el => { try { return JSON.parse(el.dataset.captions || '[]'); } catch (e) { return []; } });
  const speech = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
  let playing = false, voice = false, timer = 0, audio = null, utter = null, mine = false, token = 0;
  const GAP = 0.6, MIN = 2.5;
  const lastStep = () => { const p = d.pos; return p.slide === S.length - 1 && p.step === d.steps(p.slide); };
  // the caption shown on step k of slide i, and whether it starts there
  function captionAt(i, k) {
    let c = null; for (const x of caps[i]) if (k >= (x.from || 1) && (x.until == null || k <= x.until)) c = x;
    return c;
  }
  const words = t => String(t || '').trim().split(/\s+/).filter(Boolean).length;
  // never less than the step's own animations take (\tcPlay), and a moment to look at the result
  const plays = () => { const p = d.pos; return T.play && T.play.time ? T.play.time(p.slide, p.step) : 0; };
  const reading = c => { const t = plays(); return Math.max(t ? t + 0.8 : 0, c && c.wait != null ? +c.wait : c ? Math.max(MIN, 0.9 + words(c.say) / 2.9) : t ? 0 : +(T.guideWait || 4)); };
  function hush() {
    clearTimeout(timer); timer = 0; token++;
    if (audio) { try { audio.pause(); } catch (e) {} audio = null; }
    if (utter && speech) { try { speechSynthesis.cancel(); } catch (e) {} utter = null; }
  }
  function after(s) { const t = token; clearTimeout(timer); timer = setTimeout(() => { if (t === token) advance(); }, Math.max(0, s) * 1000); }
  function advance() {
    if (!playing) return;
    if (lastStep()) { pause(); return; }
    mine = true; try { d.next(); } finally { mine = false; }
  }
  // on every step while playing: speak or wait, then move on
  function plan(fresh) {
    hush(); if (!playing) return;
    const p = d.pos, c = captionAt(p.slide, p.step), starts = c && (c.from || 1) === p.step;
    if (!voice || !c || !(starts || fresh)) { after(c && !(starts || fresh) ? MIN : reading(c)); return; }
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
  function play() {
    if (playing) return;
    if (lastStep()) { mine = true; try { d.show(0, 1); } finally { mine = false; } }
    playing = true; label(); plan(true);
  }
  function pause() { if (!playing) return; playing = false; hush(); label(); }
  function setVoice(on) {
    voice = !!on; label();
    if (!voice) { if (playing) { const p = d.pos, c = captionAt(p.slide, p.step); hush(); after(c ? Math.min(reading(c), MIN) : reading(c)); } }
    else if (playing) plan(true);
  }
  playB.addEventListener('click', ev => { ev.stopPropagation(); playing ? pause() : play(); });
  voiceB.addEventListener('click', ev => { ev.stopPropagation(); setVoice(!voice); });
  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || '')) return;
    if (e.key === 'k' || e.key === 'K') { e.preventDefault(); playing ? pause() : play(); }
    else if (e.key === 'v' || e.key === 'V') { e.preventDefault(); setVoice(!voice); }
  });
  // a page that is hidden (another tab) pauses
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') pause(); });
  label(); shown();
  T.guide = {play, pause, toggle: () => playing ? pause() : play(), voice: setVoice,
    get playing() { return playing; }, get voiceOn() { return voice; }};
})();
