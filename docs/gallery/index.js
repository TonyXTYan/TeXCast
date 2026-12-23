const library = document.getElementById('library'), app = document.getElementById('app');
const find = document.getElementById('find'), notice = document.getElementById('notice');
const saved = new Set();
try {
  for (const id of JSON.parse(localStorage.getItem('texcast-lab/saved') || '[]')) saved.add(id);
} catch {}
const samples = [...library.querySelectorAll('.sample')];
for (const a of samples) {
  const id = a.dataset.id;
  if (!a.hasAttribute('data-external')) a.href = '#example/' + id;
  const save = document.createElement('button');
  save.className = 'link';
  save.textContent = saved.has(id) ? 'Unsave' : 'Save';
  save.onclick = () => {
    if (saved.has(id)) saved.delete(id); else saved.add(id);
    save.textContent = saved.has(id) ? 'Unsave' : 'Save';
    try { localStorage.setItem('texcast-lab/saved', JSON.stringify([...saved])); } catch {}
    filter();
  };
  a.nextElementSibling.append(' · ',save);
}
for (const a of library.querySelectorAll('[data-converter]')) a.href = '#example/' + a.dataset.converter + '/latexml';
function filter() {
  const only = location.hash === '#saved', q = find.value.trim().toLowerCase();
  let count = 0;
  for (const a of samples) {
    const row = a.parentElement;
    row.hidden = (only && !saved.has(a.dataset.id)) ||
      !(a.textContent + ' ' + a.nextElementSibling.firstChild.textContent + ' ' + row.closest('section').querySelector('h2').textContent+' '+a.dataset.id).toLowerCase().includes(q);
    if (!row.hidden) count++;
  }
  // sections with examples only: the credits have none, and stay
  for (const s of library.querySelectorAll('section:has(article)')) s.hidden = !s.querySelector('article:not([hidden])');
  notice.hidden = !only && count > 0;
  notice.innerHTML = (count ? 'Saved examples.' : only && !saved.size ? 'No saved examples yet.' : 'No matches.') +
    ' <a href="#library">Show all</a>';
}
find.oninput = filter;
let tools, dispose, before = 0;
async function route() {
  const hash = location.hash.slice(1);
  dispose?.(); dispose = null;
  const index = !/^(example\/|benchmarks$|open$|local$)/.test(hash);
  if (!index && !library.hidden) before = scrollY;
  const returning = library.hidden;
  library.hidden = !index;
  app.hidden = index;
  app.replaceChildren();
  if (index) {
    document.title = 'TeXCast';
    if (!returning) find.value = '';
    filter();
    if (returning) window.scrollTo(0,before);
    else if (hash && document.getElementById(hash)) document.getElementById(hash).scrollIntoView();
    else window.scrollTo(0,0);
    return;
  }
  window.scrollTo(0,0);
  try {
    tools ||= import('./tools.js');
    const module = await tools;
    if (hash === location.hash.slice(1)) dispose = module.render(hash,app);
  } catch {
    app.innerHTML = '<a href="#library">Examples</a> — Could not load this tool. Please reload the page.';
  }
}
library.querySelector('nav').onclick = () => {find.value = '';filter()};
notice.onclick = () => {find.value = '';filter()};
addEventListener('hashchange',route);
document.documentElement.className = 'ready';
route();
