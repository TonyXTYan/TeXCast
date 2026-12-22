// The documentation pages (docs.py): theme, copy buttons, search, and the decks in the page.
// Part of TeXCast. LPPL 1.3c or later (see LICENSE). Without it the pages still read, and every deck has a link.
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const root = document.documentElement;

// ---- theme: follows the device unless chosen; the choice is the one TeXCast's decks keep (texcast:dark)
const KEY = 'texcast:dark', device = matchMedia('(prefers-color-scheme: dark)'), pick = $('#theme select');
const chosen = () => { try { const d = localStorage.getItem(KEY); return d === 'on' || d === 'off' ? d : 'auto'; } catch { return root.dataset.dark || 'auto'; } };
function theme(d) {
  if (d === 'auto') delete root.dataset.dark; else root.dataset.dark = d;
  root.classList.toggle('dark', d === 'on' || (d === 'auto' && device.matches));
  pick.value = d;
}
pick.onchange = () => {
  const d = pick.value;
  try { if (d === 'auto') localStorage.removeItem(KEY); else localStorage.setItem(KEY, d); } catch {}
  theme(d);
};
device.addEventListener('change', () => theme(chosen()));
addEventListener('storage', () => theme(chosen()));
theme(chosen());
$('#theme').hidden = $('#search').hidden = false;

// ---- the menu is open where there is room for it
const wide = matchMedia('(min-width: 56.01rem)'), menu = $('.menu');
const room = () => { menu.open = wide.matches; };
wide.addEventListener('change', room); room();
$('nav').onclick = e => { if (e.target.closest('a') && !wide.matches) menu.open = false; };

// ---- a link on each heading, a copy button on each piece of code
for (const h of $$('main :is(h2,h3)[id]')) {
  const a = document.createElement('a');
  a.className = 'here'; a.href = '#' + h.id; a.textContent = '#'; a.setAttribute('aria-label', 'Link to ' + h.textContent);
  h.append(a);
}
for (const pre of $$('main pre')) {
  const box = document.createElement('div'), b = document.createElement('button');
  box.className = 'code'; b.type = 'button'; b.textContent = 'Copy';
  pre.replaceWith(box); box.append(pre, b);
  b.onclick = async () => {
    try { await navigator.clipboard.writeText(pre.textContent.replace(/\n$/, '')); b.textContent = 'Copied'; }
    catch { getSelection().selectAllChildren(pre); b.textContent = 'Selected'; }
    setTimeout(() => { b.textContent = 'Copy'; }, 1500);
  };
}

// ---- search: every section of every page, in search.json, read when first needed
const q = $('#q'), hits = $('#hits');
let index, at = -1;
const load = () => index ||= fetch('search.json').then(r => r.json()).catch(() => { index = null; return null; });
const plain = s => s.toLowerCase().replace(/\\/g, '');
function rank(words, [, page, , head, body]) {
  const h = plain(head), b = plain(body);
  let score = 0;
  for (const w of words) {
    const whole = new RegExp('(^|[^a-z0-9])' + w.replace(/[^a-z0-9]/g, '\\$&') + '($|[^a-z0-9])');
    if (h === w || h === 'tc' + w) score += 100;
    else if (whole.test(h)) score += 40;
    else if (h.includes(w)) score += 20;
    else if (whole.test(b)) score += 6 + (b.includes('short: ' + w) ? 60 : 0);
    else if (b.includes(w)) score += 2;
    else if (plain(page).includes(w)) score += 1;
    else return 0;
  }
  if (words.length > 1 && (h + ' ' + b).includes(words.join(' '))) score += 60;
  return page === 'Examples' ? score / 2 : score;   // the guides explain; the examples only use
}
function marked(s, words) {   // the text as nodes, the words found in bold
  const out = document.createDocumentFragment(), low = s.toLowerCase();
  let i = 0;
  while (i < s.length) {
    const next = words.map(w => [low.indexOf(w, i), w.length]).filter(m => m[0] >= 0).sort((a, b) => a[0] - b[0])[0];
    if (!next) break;
    const m = document.createElement('mark'); m.textContent = s.slice(next[0], next[0] + next[1]);
    out.append(s.slice(i, next[0]), m); i = next[0] + next[1];
  }
  out.append(s.slice(i));
  return out;
}
function snippet(body, words) {   // around the whole phrase, or else the word that comes last
  const low = body.toLowerCase(), phrase = low.indexOf(words.join(' '));
  const near = phrase >= 0 ? phrase : Math.max(0, ...words.map(w => low.indexOf(w)));
  const from = near > 40 ? body.indexOf(' ', near - 40) + 1 : 0;
  return (from ? '… ' : '') + body.slice(from, from + 130) + (from + 130 < body.length ? ' …' : '');
}
async function search() {
  const words = plain(q.value).split(/\s+/).filter(Boolean), data = words.length ? await load() : [];
  if (words.join(' ') !== plain(q.value).split(/\s+/).filter(Boolean).join(' ')) return;   // typed on meanwhile
  hits.replaceChildren(); at = -1; hits.hidden = !words.length;
  if (!words.length) return;
  const best = (data || []).map(s => [rank(words, s), s]).filter(x => x[0]).sort((a, b) => b[0] - a[0]).slice(0, 12);
  for (const [, [page, title, id, head, body]] of best) {
    const li = document.createElement('li'), a = document.createElement('a'), small = document.createElement('small');
    a.href = page + '.html' + (id ? '#' + id : '');
    a.append(marked(head, words)); small.append(title + ' · ', marked(snippet(body, words), words)); a.append(small);
    li.append(a); hits.append(li);
  }
  if (!best.length) {
    const p = document.createElement('p');
    p.textContent = data ? 'Nothing found.' : 'The search list could not be read. Search needs the pages on a web server.';
    hits.append(p);
  }
}
q.onfocus = load; q.oninput = search;
q.onkeydown = e => {
  const all = $$('a', hits);
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault(); if (!all.length) return;
    at = (at + (e.key === 'ArrowDown' ? 1 : -1) + all.length + (at < 0 && e.key === 'ArrowUp' ? 1 : 0)) % all.length;
    all.forEach((a, i) => a.classList.toggle('on', i === at)); all[at].scrollIntoView({block: 'nearest'});
  } else if (e.key === 'Escape') { q.value = ''; search(); q.blur(); }
};
$('#search').onsubmit = e => { e.preventDefault(); const all = $$('a', hits); (all[at] || all[0])?.click(); };
hits.onclick = () => { hits.hidden = true; };
addEventListener('click', e => { if (!e.target.closest('#search')) hits.hidden = true; });
addEventListener('keydown', e => {
  if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.target.closest('input,select,textarea')) { e.preventDefault(); q.focus(); }
});

// ---- decks: a still until a button is pressed, then the deck itself, stepped by the buttons, clicks or keys
for (const fig of $$('figure.live')) {
  const screen = $('.screen', fig), [back, next] = [$('.back', fig), $('.next', fig)], where = $('.step', fig);
  let deck, loading;
  function state() {
    const {slide, step} = deck.pos, n = deck.slides.length, last = deck.steps(slide);
    where.textContent = (n > 1 ? `Slide ${slide + 1} of ${n}, step ` : 'Step ') + step + ' of ' + last;
    back.disabled = !slide && step === 1;
    next.disabled = slide === n - 1 && step === last;
    next.textContent = 'Next step'; back.hidden = false;
  }
  const open = () => loading ||= new Promise(done => {
    const f = document.createElement('iframe');
    f.title = 'The deck, live'; f.allow = 'fullscreen';
    f.onload = () => {
      deck = f.contentWindow.TeXCast?.deck;
      if (!deck) return;
      f.contentWindow.addEventListener('texcast:show', state);
      f.classList.add('ready'); $('a', screen).remove(); state(); done();
    };
    f.src = fig.dataset.deck; screen.append(f);
  });
  next.hidden = false;
  next.onclick = async () => { if (deck) deck.next(); else { next.disabled = true; await open(); } };
  back.onclick = () => deck?.prev();
  $('a', screen).onclick = e => { if (!e.metaKey && !e.ctrlKey) { e.preventDefault(); open(); } };
}
