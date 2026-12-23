// what script= calls: noted for tests/browsers/options.mjs
window.calls = [];
TeXCast.scripts.note = (slide, step, item) => { window.calls.push([slide.id, step, item.anim]); };
