/* TeXCast document reader. LPPL 1.3c or later (see LICENSE). */
(() => {
  const $ = selector => document.querySelector(selector);
  const root = document.documentElement;
  const menu = $('header .preferences'), dialog = $('dialog');
  const data = JSON.parse($('#figures').textContent);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const animation = $('#animate');
  const plates = new Map();
  const key = 'texcast:reader:';
  function read(id) { try { return localStorage.getItem(key + id); } catch {} }
  function save(id, value) { try { localStorage.setItem(key + id, value); } catch {} }

  menu.hidden = false;
  if (!data.figures.length) {
    animation.closest('label').hidden = true;
    $('#scale').closest('label').hidden = true;
  }
  for (const select of menu.querySelectorAll('select')) {
    const saved = read(select.id);
    if ([...select.options].some(o => o.value === saved)) select.value = saved;
    const apply = () => root.dataset[select.id] = select.value;
    apply();
    select.onchange = () => { apply(); save(select.id, select.value); };
  }
  const outline = $('header .outline');
  const wide = matchMedia('(min-width:68rem)');
  document.addEventListener('click', e => {
    if (!menu.contains(e.target)) menu.open = false;
    if (outline && !wide.matches && (!outline.contains(e.target) || e.target.closest('a'))) {
      outline.open = false;
    }
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || dialog.open) return;
    const panel = menu.open ? menu : outline;
    if (panel?.open) {
      const summary = panel.querySelector('summary');
      summary.click();
      summary.focus();
    }
  });

  // Fitting the enlarged copy must not change the page's reading position or playback.
  function enlarge(plate, step, running) {
    const copy = plate.cloneNode(true);
    copy.querySelector('iframe')?.remove();
    copy.querySelector('.zoom').remove();
    dialog.append(copy);
    dialog.showModal();
    setup(copy, step, running);
    dialog.onclose = () => { plates.delete(copy); copy.remove(); };
  }
  $('.close').onclick = () => dialog.close();
  dialog.onclick = e => { if (e.target === dialog) dialog.close(); };

  function setup(plate, initial, running = animation.checked) {
    const meta = data.figures[plate.dataset.index], n = meta.steps;
    const view = plate.querySelector('.window'), label = plate.querySelector('.step');
    const controls = plate.querySelector('.controls'), play = plate.querySelector('.play');
    const zoom = plate.querySelector('.zoom');
    let playing = running && n > 1, current = initial || n, deck, frame;
    let visible = !zoom;
    const render = () => {
      label.textContent = current + ' / ' + n;
      play.textContent = playing ? 'Pause' : 'Play';
      play.toggleAttribute('data-stopped', !playing);
      play.setAttribute('aria-label', playing ? 'Pause figure' : 'Play figure');
    };
    function show(step, instant = false) {
      current = step;
      render();
      if (deck) { deck.show(0, current, instant); return; }
      if (frame) return;
      frame = document.createElement('iframe');
      frame.title = view.querySelector('img').alt;
      frame.onload = () => {
        deck = frame.contentWindow.TeXCast?.deck;
        if (!deck) return;
        deck.show(0, current, true);
        frame.contentWindow.addEventListener('texcast:show', () => {
          if (current !== deck.pos.step) { playing = false; current = deck.pos.step; render(); }
        });
        frame.contentWindow.addEventListener('keydown', e => {
          if (e.key === 'Escape' && dialog.open) dialog.close();
        });
        view.classList.add('live');
      };
      frame.srcdoc = data.start + meta.markup + data.end;
      view.append(frame);
    }
    if (zoom) zoom.onclick = () => enlarge(plate, current, playing);
    controls.hidden = false;
    if (n === 1) {
      for (const el of controls.children) el.hidden = el !== zoom;
      if (!zoom) controls.hidden = true;
    }
    function setPlaying(on) {
      playing = on && n > 1;
      render();
      if (visible && !deck && playing) show(current);
    }
    play.onclick = () => setPlaying(!playing);
    plate.querySelector('.next').onclick = () => { playing = false; show(current % n + 1); };
    plate.querySelector('.prev').onclick = () => { playing = false; show(current > 1 ? current - 1 : n); };
    plates.set(plate, {
      setPlaying,
      visible(on) { visible = on; if (on && (playing || n === 1 || initial)) show(current, true); },
      tick() {
        if (deck && playing && visible && dialog.open === !zoom) show(current % n + 1);
      }
    });
    render();
    if (zoom) observer.observe(plate);
    else plates.get(plate).visible(true);
  }
  if (outline) {
    const nav = outline.querySelector('nav');
    const links = [...nav.querySelectorAll('a')];
    const sections = links.map(link => document.getElementById(decodeURIComponent(link.hash.slice(1))));
    const preference = 'outline:' + document.body.dataset.style;
    const defaultOpen = document.body.matches('.thesis:not([data-style="kaobook"])');
    let pinned = read(preference) === null ? defaultOpen : read(preference) === 'yes';
    let active;
    function highlight(reveal = false) {
      if (!outline.open) return;
      const index = sections.findLastIndex(section => section && section.getBoundingClientRect().top <= 100);
      const link = links[Math.max(0, index)];
      if (link === active && !reveal) return;
      active?.removeAttribute('aria-current');
      link.setAttribute('aria-current', 'location');
      active = link;
      // Scroll only the outline. Scrolling the whole frame would move the reader.
      const item = link.getBoundingClientRect(), box = nav.getBoundingClientRect();
      if (item.top < box.top || item.bottom > box.bottom) {
        nav.scrollTop += item.top - box.top - box.height / 3;
      }
    }
    // Wrapping changes above the viewport can move a long book by several pages.
    let anchor, offset;
    outline.querySelector('summary').addEventListener('click', () => {
      if (!wide.matches || !scrollY) return;
      const article = $('main article').getBoundingClientRect();
      const point = document.elementFromPoint(article.left + article.width / 2, 100);
      anchor = point?.closest('p,figure,pre,section');
      if (!anchor) anchor = sections.findLast(el => el && el.getBoundingClientRect().top <= 100);
      if (anchor) offset = anchor.getBoundingClientRect().top;
    });
    outline.ontoggle = () => {
      if (anchor) {
        scrollBy(0, anchor.getBoundingClientRect().top - offset);
        anchor = null;
      }
      if (wide.matches && pinned !== outline.open) {
        pinned = outline.open;
        save(preference, pinned ? 'yes' : 'no');
      }
      highlight(true);
    };
    function restore() { outline.open = wide.matches && pinned; }
    restore();
    wide.addEventListener('change', restore);
    addEventListener('scroll', () => highlight(), {passive:true});
    addEventListener('resize', () => highlight(true));
  }
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) plates.get(entry.target).visible(entry.isIntersecting);
  });
  animation.checked = read('animate') ? read('animate') === 'yes' : !motion.matches;
  const update = () => plates.forEach(p => p.setPlaying(animation.checked));
  animation.onchange = () => { save('animate', animation.checked ? 'yes' : 'no'); update(); };
  motion.onchange = () => {
    if (!read('animate')) { animation.checked = !motion.matches; update(); }
  };
  document.querySelectorAll('.plate').forEach(plate => setup(plate));
  setInterval(() => { if (!document.hidden) plates.forEach(p => p.tick()); }, 2400);
})();
