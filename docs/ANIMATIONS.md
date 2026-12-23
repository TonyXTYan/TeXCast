# Animations

`\tcPlay` plays an animation on an object of a slide. The names, defaults and speed curves are
those of [Manim Community](https://www.manim.community/) 0.22, so what you know from there
carries over; the drawing is LaTeX's, and the whole slide stays in its `.tex` file.

<!-- live -->
```latex
\begin{tcslide}[steps=auto,layout=full]{Completing the square}
  \Put[id=a,in=body,align=center]{\Large $x^2+6x+9=16$}
  \Put[id=b,in=body,align=center]{\Large $(x+3)^2=16$}
  \Play[step=1]{Write}{a}
  \Play[to=b]{TransformMatchingTex}{a}
  \Play{Circumscribe}{b}
\end{tcslide}
```

`\Play`, `\Put`, `\Sym` and `\Decimal` are the short names (`\usepackage[short]{texcast}`) of
`\tcPlay`, `\tcPut`, `\tcSym` and `\tcDecimal`. Build with `tools/texcast -H talk.tex`. A deck of
all of it: [`examples/animations`](../examples/animations/animations.tex).

- [How it works](#how-it-works)
- [Symbol morphs](#symbol-morphs)
- [Options of every animation](#options-of-every-animation)
- [Every Manim animation, and its command](#every-manim-animation-and-its-command)
- [Not ported, and why](#not-ported-and-why)
- [What differs from Manim](#what-differs-from-manim)

## How it works

`\Play[<options>]{<animation>}{<objects>}`

- **Objects** are the `id=` names of `\Put` items on the same slide. A comma list plays the same
  animation on each. `eq.k` is the part of `eq` named `k` with `\Sym`; `eq.3` and `eq.2-4` are its
  third part, and its second to fourth, in the order they are drawn (glyphs and lines).
- **Steps.** Each `\Play` has the step after the one before it, starting at 2, so the slide opens
  before anything moves. `with` plays it at the same time as the one before, `then` after it, both on the
  same step. `step=<n>` sets the step; `step=1` plays on arriving. `steps=auto` on the
  slide counts them.
- **What waits.** An object that is brought in (`Create`, `Write`, `FadeIn`, .., or as `to=`)
  is not seen before that. `\Put[hidden]` keeps one unseen until an animation shows it, such as a
  path to move along.
- **Going back** a step plays it backwards, in at most 1.2 s. Jumping to a step, coming back from the next
  slide, and reduced motion show each step as it ends, at once.
- **PDFs** have one page a step, showing it once its animations are over. Objects that end as LaTeX set
  them stay LaTeX text there; only what was moved, turned or recoloured is a
  drawing, made by the player's own code. The handout shows the last step. Print mode, for a slide
  reused in a paper, shows the objects unmoved.

The HTML needs Node.js to build (`tools/texcast` says so when it is missing), and PDFs with
moved objects need `rsvg-convert`. Without `tools/texcast`, plain LaTeX still brings objects in and
takes them away on their steps.

## Symbol morphs

Give versions of a formula one `morph=` name, and `morph by=symbols`:

<!-- live -->
```latex
\Put[in=body,align=center,morph=eq,morph by=symbols,until=1]{\Large $x^2+6x=7$}
\Put[in=body,align=center,morph=eq,morph by=symbols,from=2]{\Large $x^2+6x+9=7+9$}
```

Each symbol glides to the same symbol of the next version, and what has no partner fades.
`TransformMatchingTex` does the same between two objects. Symbols are paired in this order:

1. **By name.** `\Sym{k}{\tfrac12mv^2}` in one version goes to `\Sym{k}{T}` in the next, whatever each looks
   like. `key map={k:u}` on `TransformMatchingTex` pairs two different names.
2. **By shape**, at any size: the same glyph, in the longest runs that keep their order first.
   Symbols that change places pass on arcs, so they do not run through each other.
3. **By likeness**: the same letter from another font.

`\tcSetMorph{symbols}` makes it the default for a deck, `morph arc=<degrees>` bends the paths, and
`morph time=<seconds>` sets how long it takes. It works between slides too, with
`transition=morph`.

`\Sym` prints nothing of its own and changes no spacing. A script can follow it: `\Sym{x}{x}^2`.

`\Decimal[digits=1,plus]{2.5}` sets a number that `ChangeDecimalToValue` and `ChangingDecimal` can
rewrite, in the slide's own font.

## Options of every animation

| Option | Meaning |
|---|---|
| `step=`, `with`, `then` | when it plays (above) |
| `time=` | seconds (Manim's `run_time`, also accepted) |
| `ease=` | speed curve (Manim's `rate_func`, also accepted) |
| `delay=` | seconds to wait first |
| `lag=` | with several objects: each starts this fraction of `time` after the one before |
| `lag ratio=` | the same between the symbols of one object, where the animation goes symbol by symbol |
| `speed={0:1,0.5:0.2,1:1}` | changes its speed on the way: at half way, a fifth as fast |
| `loop`, `until=<step>` | over and over, until the slide is left or that step begins |

**Units.** Lengths (`shift`, `buff`, `amplitude`, `stroke width`) are mm on the 160 × 90 mm slide. Angles are
degrees, anticlockwise. Formulas use cm from the object's own centre, y up; `about=` moves that
origin. A point is `x,y` in mm on the slide, an object (`about=ball`) or a place on it
(`about=bar.west`). Directions are `up`, `down left`, .. or `x,y`. Give a value with commas in braces.

**Formulas** (`x=`, `y=`, `f=`, ..) have `+ - * / ^`, brackets, `pi`, `tau`, `e`, and `sin cos tan asin acos atan
atan2 sinh cosh tanh exp ln sqrt abs min max mod floor round sign deg rad`; complex ones also have `i`,
`re im arg conj`. They are read by a small parser: no other code runs.

**Many parts at once.** With `each`, the formulas of `UpdateFromFunc` and `UpdateFromAlphaFunc` move every part of an object by itself, about its
own centre. They may use `k`, the part's number from 1, `n`, how many there are, and `x`, `y`, where it is in mm. One line then drives hundreds:
`\Play[each,y={mod(y-20*t,90)-y},rotate={k*t}]{UpdateFromFunc}{confetti}` lets confetti fall, and start again at the top.

**Speed curves**: `linear`, `smooth` (default), `smoothstep`, `smootherstep`, `smoothererstep`,
`rush_into`, `rush_from`, `slow_into`, `double_smooth`, `there_and_back`,
`there_and_back_with_pause`, `running_start`, `not_quite_there`, `wiggle`, `lingering`,
`exponential_decay`; `squish(<curve>, a, b)` (Manim's `squish_rate_func`, also `squish`); and
`ease_in_sine`, `ease_out_sine`, `ease_in_out_sine`, `ease_in_quad`, `ease_out_quad`, `ease_in_out_quad`,
`ease_in_cubic`, `ease_out_cubic`, `ease_in_out_cubic`, `ease_in_quart`, `ease_out_quart`,
`ease_in_out_quart`, `ease_in_quint`, `ease_out_quint`, `ease_in_out_quint`, `ease_in_expo`,
`ease_out_expo`, `ease_in_out_expo`, `ease_in_circ`, `ease_out_circ`, `ease_in_out_circ`,
`ease_in_back`, `ease_out_back`, `ease_in_out_back`, `ease_in_elastic`, `ease_out_elastic`,
`ease_in_out_elastic`, `ease_in_bounce`, `ease_out_bounce`, `ease_in_out_bounce`, with `ease_in`,
`ease_out` and `ease_in_out` short for the cubic ones. That is every curve Manim has.

## Every Manim animation, and its command

Every public class and function of `manim.animation` in 0.22.1 is in this table or the
next. "Own options" are besides the ones above.

| Manim | TeXCast | Own options, and notes |
|---|---|---|
| **Creation** | | |
| `Create` | `\Play{Create}{a}` | |
| `Uncreate` | `\Play{Uncreate}{a}` | |
| `DrawBorderThenFill` | `\Play{DrawBorderThenFill}{a}` | `stroke width`, `stroke color` |
| `Write` | `\Play{Write}{a}` | `stroke width`, `stroke color`; symbol by symbol |
| `Unwrite` | `\Play{Unwrite}{a}` | the same, and `reverse=false` to start with the first symbol |
| `SpiralIn` | `\Play{SpiralIn}{a}` | `scale factor`, `fade in fraction` |
| `ShowIncreasingSubsets` | `\Play{ShowIncreasingSubsets}{a}` | the parts are the object's glyphs and lines |
| `ShowSubmobjectsOneByOne` | `\Play{ShowSubmobjectsOneByOne}{a}` | leaves the last part, as in Manim |
| `AddTextLetterByLetter` | `\Play{AddTextLetterByLetter}{a}` | `time per char` |
| `RemoveTextLetterByLetter` | `\Play{RemoveTextLetterByLetter}{a}` | `time per char` |
| `AddTextWordByWord` | `\Play{AddTextWordByWord}{a}` | `time per char`; words are found from the gaps |
| `TypeWithCursor` | `\Play{TypeWithCursor}{a}` | `time per char`, `buff`, `color`, `leave cursor on` (default off) |
| `UntypeWithCursor` | `\Play{UntypeWithCursor}{a}` | the same |
| **Fading and growing** | | |
| `FadeIn` | `\Play[shift=up]{FadeIn}{a}` | `shift`, `scale`, `target position` |
| `FadeOut` | `\Play{FadeOut}{a}` | the same |
| `GrowFromCenter` | `\Play{GrowFromCenter}{a}` | `point color` |
| `GrowFromPoint` | `\Play[point={20,20}]{GrowFromPoint}{a}` | `point`, `point color` |
| `GrowFromEdge` | `\Play[edge=down]{GrowFromEdge}{a}` | `edge`, `point color` |
| `GrowArrow` | `\Play{GrowArrow}{a}` | from the start of its line; `point color` |
| `SpinInFromNothing` | `\Play{SpinInFromNothing}{a}` | `angle`, `point color` |
| `ShrinkToCenter` | `\Play{ShrinkToCenter}{a}` | |
| **One object into another** | | all take `path arc`, `lag ratio` unless noted |
| `Transform` | `\Play[to=b]{Transform}{a}` | `a` looks like `b` from then on, and is still called `a` |
| `ReplacementTransform` | `\Play[to=b]{ReplacementTransform}{a}` | `a` is gone and `b` is there |
| `TransformFromCopy` | `\Play[to=b]{TransformFromCopy}{a}` | both are there |
| `ClockwiseTransform` | `\Play[to=b]{ClockwiseTransform}{a}` | |
| `CounterclockwiseTransform` | `\Play[to=b]{CounterclockwiseTransform}{a}` | |
| `FadeTransform` | `\Play[to=b]{FadeTransform}{a}` | `stretch`; no `path arc` |
| `FadeTransformPieces` | `\Play[to=b]{FadeTransformPieces}{a}` | `stretch`; no `path arc` |
| `TransformMatchingShapes` | `\Play[to=b]{TransformMatchingShapes}{a}` | the same as the next one |
| `TransformMatchingTex` | `\Play[to=b]{TransformMatchingTex}{a}` | `key map={a:b}`, `transform mismatches`; pairs symbols as [above](#symbol-morphs) |
| `CyclicReplace` | `\Play{CyclicReplace}{a,b,c}` | `path arc` |
| `Swap` | `\Play{Swap}{a,b}` | `path arc` |
| **Changing an object** | | |
| `mobject.animate`, `ApplyMethod` | `\Play[shift={10,0},color=red]{Animate}{a}` | `shift`, `move to`, `scale`, `stretch={x,y}`, `rotate`, `about`, `scale about`, `color`, `fill`, `fill opacity`, `stroke`, `stroke width`, `opacity`, `path arc`; also under the name `ApplyMethod` |
| `MoveToTarget`, `ApplyFunction` | `\Play[..]{MoveToTarget}{a}` | the same options as `Animate`, which describe the target |
| `FadeToColor` | `\Play[color=red]{FadeToColor}{a}` | |
| `ScaleInPlace` | `\Play[scale factor=2]{ScaleInPlace}{a}` | |
| `Rotate` | `\Play[angle=90]{Rotate}{a}` | `about`, `about edge`, `axis=x` or `axis=y` for a turn out of the slide (drawn flat, with no perspective) |
| `Rotating` | `\Play[angle=360]{Rotating}{a}` | the same |
| `ApplyMatrix` | `\Play[matrix={1,1,0,1}]{ApplyMatrix}{a}` | row by row; `about` |
| `ApplyPointwiseFunction` | `\Play[x={x+0.2*y^2},y={y}]{ApplyPointwiseFunction}{a}` | `about` |
| `ApplyPointwiseFunctionToCenter` | `\Play[x={2*x},y={y}]{ApplyPointwiseFunctionToCenter}{a}` | moves the centre, keeps the shape; from the middle of the slide unless `about=` |
| `ApplyComplexFunction` | `\Play[f={z^2}]{ApplyComplexFunction}{a}` | `about` |
| `mobject.save_state` | `\Play{SaveState}{a}` | |
| `Restore` | `\Play{Restore}{a}` | back to the saved state, or without one to how LaTeX set it |
| **Movement** | | |
| `Homotopy`, `SmoothedVectorizedHomotopy` | `\Play[x={x+t},y={y}]{Homotopy}{a}` | formulas in `x`, `y` and `t` from 0 to 1; the shape stays smooth under either name |
| `ComplexHomotopy` | `\Play[f={z*exp(i*pi*t)}]{ComplexHomotopy}{a}` | |
| `PhaseFlow` | `\Play[dx={-y},dy={x}]{PhaseFlow}{a}` | `virtual time` |
| `MoveAlongPath` | `\Play[path=p]{MoveAlongPath}{a}` | `turn` makes it face along the path |
| **Pointing something out** | | drawn in the colour `tcPlay` unless `color=` |
| `FocusOn` | `\Play{FocusOn}{a}` | `opacity`, `color` |
| `Indicate` | `\Play{Indicate}{a}` | `scale factor`, `color` |
| `Flash` | `\Play{Flash}{a}` | `line length`, `num lines`, `flash radius`, `line stroke width`, `time width`, `color` |
| `ShowPassingFlash` | `\Play{ShowPassingFlash}{a}` | `time width`, `color`, `stroke width` |
| `ShowPassingFlashWithThinningStrokeWidth` | `\Play{ShowPassingFlashWithThinningStrokeWidth}{a}` | the same, and `n segments` |
| `ApplyWave` | `\Play{ApplyWave}{a}` | `direction`, `amplitude`, `time width`, `ripples` |
| `Wiggle` | `\Play{Wiggle}{a}` | `scale value`, `rotation angle`, `n wiggles`, `about` |
| `Circumscribe` | `\Play[shape=circle]{Circumscribe}{a}` | `shape`, `fade in`, `fade out`, `time width`, `buff`, `color`, `stroke width` |
| `Blink` | `\Play[blinks=2]{Blink}{a}` | `time on`, `time off`, `hide at end` |
| `Broadcast` | `\Play{Broadcast}{a}` | `focal point`, `n mobs`, `initial opacity`, `final opacity`, `initial width` |
| **Numbers** | | on an object with a `\Decimal` |
| `ChangeDecimalToValue` | `\Play[value=12.5]{ChangeDecimalToValue}{a}` | `edge=right` keeps the right end in place |
| `ChangingDecimal` | `\Play[f={10*sin(t)}]{ChangingDecimal}{a}` | `t` from 0 to 1; `edge` |
| **Running by themselves** | | from their step until the slide is left, or `until=` |
| `AnimatedBoundary` | `\Play{AnimatedBoundary}{a}` | `colors`, `max stroke width`, `cycle rate`, `back and forth` |
| `TracedPath` | `\Play[with]{TracedPath}{a}` | follows its centre; `color`, `stroke width`, `dissipating time` |
| `always_rotate` | `\Play[rate=20]{AlwaysRotate}{a}` | degrees a second; `about`; also under the name `always_rotate` |
| `always_shift` | `\Play[direction=right,rate=2]{AlwaysShift}{a}` | mm a second; also under the name `always_shift` |
| `UpdateFromFunc`, `always`, `f_always` | `\Play[y={5*sin(t)}]{UpdateFromFunc}{a}` | `x`, `y` (mm), `rotate`, `scale`, `opacity` as formulas in `t`, in seconds; `about`; `each` |
| `UpdateFromAlphaFunc` | `\Play[rotate={90*t}]{UpdateFromAlphaFunc}{a}` | the same, with `t` from 0 to 1 |
| `MaintainPositionRelativeTo` | `\Play[with,to=b]{MaintainPositionRelativeTo}{a}` | `a` follows what `b` does on this step |
| `cycle_animation` | `\Play[loop]{Rotate}{a}` | any animation loops |
| `turn_animation_into_updater` | `\Play[with]{..}{a}` | animations play side by side; add `loop` for its `cycle` |
| **Putting them together** | | |
| `AnimationGroup` | `with` | |
| `Succession` | `then` | |
| `LaggedStart` | `with,delay=0.2` | different animations; for one animation on many objects, the next |
| `LaggedStartMap` | `\Play[lag=0.2]{FadeIn}{a,b,c}` | |
| `ChangeSpeed` | `speed={0:1,0.5:0.2,1:1}` | an option of any animation |
| `Add` | `\Play{Add}{a}` | at once |
| `scene.remove` | `\Play{Remove}{a}` | at once |
| `Wait` | `\Play[then,time=0.5]{Wait}{}` | |

## Not ported, and why

| Manim | Why | Instead |
|---|---|---|
| `TransformAnimations` | It blends two animations that run at once, which needs animations as values; LaTeX has no good way to write that | one after the other with `then`, or `Transform` between the two results |
| `always_redraw` | It draws the object anew from Python code on every frame | a drawing script: [`\tcComponent`](../examples/tween/tween.tex) |
| `Animation`, `ShowPartial`, `TransformMatchingAbstractBase`, `prepare_animation`, `override_animation`, `assert_is_mobject_method` | base classes and helpers for writing new ones in Python; they show nothing themselves | |
| Camera moves (`MovingCameraScene`, `ZoomedScene`) | They are scenes, not animations, and move the whole view | `Animate` with `scale=` and one `about=` on the objects, or `transition=zoom` between slides |
| 3D scenes, surfaces and cameras | The player draws flat shapes from LaTeX's page | `Rotate` with `axis=`, or a component that draws in 3D |

## What differs from Manim

- **Units** are mm and degrees, and speeds are per second (above). Manim's frame is 14.2 units wide; a TeXCast slide is 160 mm.
- **Indications** use the colour `tcPlay` (orange), not yellow, which is hard to see on a white slide.
  `\definecolor{tcPlay}{..}` changes it for a deck.
- **`TransformMatchingTex`** needs no splitting of the formula into strings: it compares the drawn symbols.
- **Symbols without a partner** fade where they are, moved a little with their neighbours. `transform mismatches` turns
  them into what is new instead.
- **Line widths** stay as they are when a map squeezes or shears an object, as in Manim; `scale` scales lines with the shape.
- **Pictures, shadings and clipped drawings** inside an object move, turn, scale and fade as one part; they
  cannot be drawn in, bent or recoloured.
- **`TypeWithCursor`** needs no cursor object: it draws its own, and takes it away at the end.

Manim is by 3Blue1Brown and the Manim Community Developers, under the MIT licence. TeXCast takes its names, defaults and
speed curves, and adapts some of its code; the back, elastic and bounce curves are Robert Penner's. What draws the
animations is TeXCast's own. The [credits](CREDITS.md) have the details, and Manim's authors have no part in TeXCast.
