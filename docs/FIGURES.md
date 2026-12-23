# Moving and live figures

A figure can move in four ways. Use the first that does what you need:

| To | Use |
|---|---|
| show, write, draw or transform an object, on a step | `\tcPlay`: [Animations](ANIMATIONS.md) |
| [move an object between steps](#moving-an-object) | `at=` on `\Put` |
| [turn one version of an object into another](#morphs) | `morph=` on `\Put` |
| [draw a figure from numbers that change](#components-figures-drawn-by-a-script) | `\Component`, a script of your own |

All of them move in the HTML deck. PDFs show each step as it stands, from the same source. `tools/texcast -T 3` puts three pages in
between every two steps, on which whatever moves with `at=` is part of the way, for a PDF that moves a little too.

## Moving an object

`at={<step>}{<values>}` gives values that hold from that step on. The change happens on that step.

<!-- live -->
```latex
\begin{tcslide}[steps=3,layout=full]{A box that moves}
  \Put[in=body,align=west,
    at={2}{x=90, rotate=90},
    at={3}{x=60, y=-15, scale=1.5, opacity=0.4, ease=linear, duration=2}]{%
    \tikz[x=1mm,y=1mm]\fill[tcInk] (0,0) rectangle (20,10);}
\end{tcslide}
```

The values are `x` and `y` (mm), `rotate` (degrees, anticlockwise), `scale` and `opacity`. `duration=` is in seconds (1
unless given) and `ease=` is `linear`, `ease-in`, `ease-out` or `ease-in-out` (the default). A moving object is drawn over the
rest of the slide in HTML.

To give two values different times on one step, write `at=` twice: `at={2}{x=90,duration=3}, at={2}{opacity=0.4,duration=0.5}`.

## Morphs

Give versions of an object the same `morph=` name and show each on its own steps. The HTML deck glides one into the next,
in place and size:

<!-- live -->
```latex
\begin{tcslide}[steps=2,layout=full]{One object, two places}
  \Put[morph=box,in=body,align=west,until=1]{\tikz\fill[tcInk] (0,0) rectangle (40mm,20mm);}
  \Put[morph=box,in=body,align=north east,from=2]{\tikz\fill[tcMuted] (0,0) rectangle (16mm,16mm);}
\end{tcslide}
```

`morph time=` is how long the glide takes (0.6 s). With `morph by=symbols` a formula rearranges symbol by symbol:
[Symbol morphs](ANIMATIONS.md#symbol-morphs). With `transition=morph` it also works from one slide to the next.

A version is placed in a region (`in=`), not next to another item, and takes `morph=` or `at=`, not both.

## Components: figures drawn by a script

A component is a JavaScript function that draws a figure from a few parameters. TeXCast runs it live in HTML, moving the
parameters between steps, and runs the same code to make a still of each step for the PDF. So both always agree.

The script, `spring.js`, beside the deck:

<!-- file: spring.js -->
```js
TeXCast.component('spring', {
  // p: the parameters now. box: {width, height} in mm. Returns an SVG that fills the box.
  svg(p, box) {
    const W = box.width, H = box.height, end = 10 + p.stretch * (W - 40), n = 14;
    let d = `M0 ${H / 2}`;
    for (let i = 0; i <= n; i++) d += `L${5 + (end - 5) * i / n} ${H / 2 + (i % 2 ? 6 : -6)}`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}mm" height="${H}mm">` +
      `<path d="${d}L${end + 4} ${H / 2}" fill="none" stroke="#51646E" stroke-width="0.8"/>` +
      `<rect x="${end + 4}" y="${H / 2 - 8}" width="16" height="16" fill="${p.colour}"/></svg>`;
  },
  // points that LaTeX labels can sit on: [x, y] in mm from the lower left corner, y up
  anchors(p, box) { return {block: [10 + p.stretch * (box.width - 40) + 12, box.height / 2 + 8]}; }
});
```

The slide:

<!-- live -->
```latex
\begin{tcslide}[steps=3]{A spring}
  \Component[in=figure,align=center,script=spring.js,width=88,height=40,id=spring,
    params={stretch=0.3,colour=1F5FBF},
    types={colour=color},
    at={2}{stretch=0.8,duration=1.5},
    at={3}{stretch=0.5,colour=B87900}]{spring}
  \Label[anchor=south,dy=1]{spring}{block}{$m$}
  \Column{\From{2}{Pulled out, it stores $\frac12 kx^2$.}}
\end{tcslide}
```

- `script=` is the file (or files, in braces) that registers the component. `width=` and `height=` are its size in mm.
- `params={..}` are its values on step 1, and `at=` changes them, as for a moving object.
- `types={..}` says how a value moves. `number` is the default; `color` is six hex digits, mixed evenly to the eye; `log` moves evenly in
  the logarithm; `speed` is a fraction of the speed of light, and moves evenly in rapidity; `discrete` switches
  when the change is over, and `switch` when it starts. Text switches by itself.

### Labels typeset by LaTeX

`\Label{<component>}{<point>}{<content>}` puts a label on a point that the script reports with `anchors`, as the `$m$` above.
It goes after its component in the source, and follows the point as the figure moves. A third number in a point is its opacity, so a script can fade a label out.

### Scripts that need a browser

`svg()` is enough for line drawings. For a canvas, WebGL or a library, give `mount` instead. It draws into an element, and
returns how to update it:

```js
TeXCast.component('field', {
  mount(el, p, box) {
    const c = el.appendChild(document.createElement('canvas'));
    c.width = 8 * box.width; c.height = 8 * box.height; c.style.width = '100%';
    const draw = p => { /* .. */ };
    draw(p);
    return {
      update(p) { draw(p); },      // new values
      destroy() {},                // the slide was left
      anchors() { return {}; },    // optional: points for labels
      drag({phase, dx, dy}) {},    // optional: a drag on the figure, as fractions of its size
      tilt(reading) {}             // optional: a phone's orientation in degrees, null when off
    };
  }
});
```

The stills of such a component are made in Chrome, when `tools/texcast` finds one. They ask for reduced motion, so a component that looks at
`prefers-reduced-motion` is drawn as its step ends. A still that takes longer than a minute is tried once more, and then the build fails.
A component that writes on a canvas with a web font should draw again when that font has loaded (`document.fonts.ready`), or its still can show another font.

A figure may be drawn once while its slide is still hidden, and some browsers then show WebGL as a black frame. Ask for the picture to be kept,
`getContext('webgl2', {preserveDrawingBuffer: true})`, and draw again when an `IntersectionObserver` sees the canvas.
A component's script runs in the deck's own page, so use only scripts you trust.

## Sliders and buttons

`\Control{<component>}{<parameter>}`, after the component, puts a control for one parameter on the slide. It works in the HTML deck, and the next step
glides the value back to the slide's own. PDFs show it as it starts.

<!-- live -->
```latex
\begin{tcslide}{Try it}
  \Component[in=figure,align=north,script=spring.js,width=88,height=40,id=spring,
    params={stretch=0.3,colour=1F5FBF},types={colour=color}]{spring}
  \Control[in=figure,align=south west,width=52,label={Stretch},label above,
    min=0,max=1,digits=2]{spring}{stretch}
  \Control[in=figure,align=south east,width=30,choices={1F5FBF,B87900},
    labels={Blue,Gold},text=Colour]{spring}{colour}
  \Column{Drag the slider, or press E for all of the slide's controls.}
\end{tcslide}
```

Give `min=` and `max=` for a slider, or `choices={..}` for buttons. `panel` puts a control only in the explore panel, which E
opens. An empty component name means the latest one on the slide.

## Backdrops

`behind` draws a component under the title and text, in HTML too. Give it the whole page, and put it first on the slide:

<!-- file: bands.js -->
```js
TeXCast.component('bands', {
  svg(p, box) {
    let bands = '';
    for (let x = p.shift % 48 - 144; x < box.width; x += 24)
      bands += `<path d="M${x} 90h12l90 -90h-12z" fill="#1F5FBF" opacity="0.08"/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 90" width="160mm" height="90mm">` +
      `<rect width="160" height="90" fill="#fff"/>${bands}</svg>`;
  }
});
```

<!-- live -->
```latex
\begin{tcslide}[steps=2,layout=full]{Text over a moving backdrop}
  \Component[in=page,script=bands.js,width=160,height=90,behind,
    params={shift=0},at={2}{shift=60,duration=2}]{bands}
  \Put[in=body,align=west,width=90]{The bands slide under this text on step 2.}
\end{tcslide}
```

A backdrop goes on running from slide to slide while the next slide has one of the same kind, and glides to its new
values. `carry=<name>` does the same for any component, and `carry=none` stops it. `carry time=` is how long the glide
takes. The decks: [Live backdrops](../examples/backdrop/backdrop.tex), and [Motion and controls](../examples/tween/tween.tex).

## A script for one item

`script=` on an item calls a JavaScript function on each step of its slide, for what a preset cannot do. The function is
in a file that `\tcUseScript` loads. Here the slide shakes when a wrong answer comes in:

<!-- sketch -->
```latex
\tcUseScript{shake.js}   % in the preamble; the file is beside the document
..
\Put[in=body,align=center,id=wrong,script=shake,from=2]{$2+2=5$}
```

```js
// shake.js
TeXCast.scripts.shake = (slide, step, item) => {
  if (step === item.from) slide.animate({transform: ['none', 'translateX(-1%)', 'translateX(1%)', 'none']}, 300);
};
```

`slide` is the slide's element in the page, `step` counts from 1, and `item` holds the item's `anim` (its `id=`), `from` and `until`. The function
is called whenever a step shows, also going back. The item needs an `id=`, and its preset goes on working. The presenter window's pictures of the slides call it too,
so before it plays a sound, look for `mirror` in `location.search`.

The file is copied into the HTML, and PDFs do not use it. Like a component's script, it runs in the deck's own page, so use only scripts you trust.
