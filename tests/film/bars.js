/* Three bars that cross their tracks in 2 s, over and over, each by another of the browser's clocks (tests/film.sh).
   Part of TeXCast. LPPL 1.3c or later (see LICENSE). */
TeXCast.component('bars', {
  mount(el) {
    el.style.background = '#fff';
    el.innerHTML = '<style>@keyframes film-bar{from{width:0}to{width:100%}}</style>' + [10, 40, 70].map(y => `<div style="position:absolute;left:0;top:${y}%;height:20%;width:0;background:#000"></div>`).join('');
    const [a, b, c] = el.querySelectorAll('div'), t0 = performance.now(), at = () => (performance.now() - t0) % 2000 / 20 + '%'; let raf = 0;
    const f = () => { a.style.width = at(); raf = requestAnimationFrame(f); }; f();
    b.style.animation = 'film-bar 2s linear infinite';
    const timer = setInterval(() => { c.style.width = at(); }, 20);
    return {update() {}, destroy() { cancelAnimationFrame(raf); clearInterval(timer); }};
  }
});
