#!/usr/bin/env python3
# steps2html.py: turn a TeXCast slides PDF into one animated HTML file.
# Part of TeXCast. Copyright (C) 2026 TonyXTYan and the TeXCast contributors.
# Distributed under the LaTeX Project Public License 1.3c or later (see LICENSE).
"""
    python3 steps2html.py deck.pdf deck.html [--manifest deck.texcast.jsonl] [--present [--notes NOTES.jsonl]]

Every PDF page is one build step. The manifest that texcast.sty writes beside the PDF
says which slide and step each page shows. Each page becomes an SVG (pdftocairo, from
Poppler, run as an external program); the steps of a slide are stacked, and the player
cross-fades from one step to the next. Version 0.1 animates whole steps: per-object
motion is on the roadmap. Objects with an id are listed on their slide (data-anims), and
an object with script=<name> calls window.TeXCast.scripts[name](slideElement, step, object); the files that
define those functions (\\tcUseScript, the "script" records) are copied into the page before the components' own.
Live embeds (\tcEmbed) are listed on their slide (data-embeds); the player puts each page
in a frame over its still while the slide is on screen.
Tweened things (texcast-tween.sty) are listed on their slide (data-tweens). A slide with a
component drawn behind its content (behind) gets the class tc-clear and the canvas colour
as its background; its pages come from the layers build without the background canvas. Build them from
a layers build (tools/texcast does): there a moving object is left off the step pages and
drawn alone on a page of its own (a "layer" record), which becomes an image the player
moves; a component is drawn live by its script, which is copied into the HTML file
(--srcdir: where the scripts' paths start). Sampled pages (-T) are skipped.
Played animations (\\tcPlay) go on their slide as JSON (.tc-plays), with the parts of the objects they
move, from --parts (svgparts.py); play.js draws them. So do the parts of symbol morphs (.tc-morphparts).
Morph versions (\\tcPut[morph=..]) are layers too, listed on their slide (data-morphs); the
player shows the version of each step and glides one into the next.
--present adds the presenting add-on (present.js, pair.js, present.css): remote and keyboard keys, an
overview grid, a filmstrip, black and white screens, full screen, a presenter window with the
next step, a clock and a timer, a menu, touch gestures and a help overlay. --loop adds the
looping add-on (loop.js): each slide's steps play over and over by themselves, with a button
and the L key to stop and start them. --guide adds guided mode (guide.js), and --guided says whether the
deck then starts by itself and repeats. Without --present
the output is the plain player. Either way the PDF's links stay clickable (read with pypdf
when it is installed): web and mail links, links inside the deck, and relative links to other
files, so one deck can link to the next; a link made with \\tcDeckLink goes to the other
deck's HTML file instead of its PDF. --notes adds the speaker notes that \\tcNote wrote (<job>.texcast-notes.jsonl);
they are left out unless asked for, so a page meant for the public never carries them.
Each step's text, read from the PDF with pdftotext, goes into the slide as text that is never drawn
(.tc-text): screen readers read the current step, and search engines and AI agents that read the
page find what the slides say. --text gives the full slides PDF to read it from, when the pages
come from a layers build (which leaves moving objects off its pages). The page title is --title,
else the PDF's own title, else the first line of the first slide.
A deck's plugins (\\tcPlugin, plugins.py) go into the page with plugins.js, which runs each in a
sandboxed frame; a deck without any has none of this. With --notes, the speaker's copy, their host
controls work too.
Needs: Python 3.8+, pdftocairo and pdftotext (Poppler); pypdf (optional) for links.
"""
import argparse, base64, html, json, os, re, shutil, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))


def read_plays(path, parts):
    """The played animations of each slide (\\tcPlay), as the JSON play.js reads, and the parts of
    each slide's symbol morphs: ({slide: scene}, {slide: {version: layer}})."""
    layers = {}
    if parts:
        with open(parts, encoding='utf-8') as f:
            layers = json.load(f)['layers']
    scenes, glides, steps = {}, {}, {}
    with open(path, encoding='utf-8') as f:
        recs = [json.loads(line) for line in f if line.strip()]
    for r in recs:
        if 'slide' in r and 'number' in r and 'layout' in r:
            steps[r['slide']] = r['steps']
        elif 'morph' in r and r.get('by') == 'symbols':
            layer = layers.get(f"{r['slide']}/{r['version']}")
            if layer:
                glides.setdefault(r['slide'], {})[r['version']] = dict(layer, box=[r['x'], r['y'], r['w'], r['h']], canvas=r['canvas'])
        elif 'obj' in r or 'play' in r:
            s = scenes.setdefault(r['slide'], {'steps': steps.get(r['slide'], 1), 'objects': [], 'plays': []})
            if 'obj' in r:
                layer = layers.get(f"{r['slide']}/{r['obj']}")
                if not layer:
                    sys.exit(f"steps2html: no parts for the object {r['obj']} on slide {r['slide']} (--parts, from svgparts.py)")
                s.update(canvas=r['canvas'], w=layer['w'], h=layer['h'], accent=r.get('accent'))
                s['objects'].append({'id': r['obj'], 'hidden': bool(r.get('hidden')), 'box': [r['x'], r['y'], r['w'], r['h']],
                                     'layer': {k: layer[k] for k in ('glyphs', 'parts', 'syms')}})
            else:
                s['plays'].append({k: r[k] for k in ('step', 'when', 'effect', 'targets', 'opts')})
    return {k: v for k, v in scenes.items() if v['objects']}, glides


def data_script(cls, value):
    return (f'<script type="application/json" class="{cls}">'
            + json.dumps(value, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/').replace('<!--', '<\\u0021--') + '</script>')


def read_manifest(path):
    pages, slides, anims, embeds, tweens, layers, morphs, controls, captions = {}, [], {}, {}, {}, {}, {}, {}, {}
    with open(path, encoding='utf-8') as f:
        for line in f:
            line = line.strip()
            if not line:
                continue
            rec = json.loads(line)
            if 'layer' in rec:
                layers[int(rec['page'])] = rec
            elif 'tween' in rec:
                tweens.setdefault(rec['slide'], []).append(rec)
            elif 'control' in rec:
                controls.setdefault(rec['slide'], []).append(rec)
            elif 'morph' in rec:
                morphs.setdefault(rec['slide'], []).append(rec)
            elif 'caption' in rec:
                captions.setdefault(rec['slide'], []).append(rec)
            elif 'page' in rec:
                if not rec.get('sample'):
                    pages[int(rec['page'])] = rec
            elif 'anim' in rec:
                anims.setdefault(rec['slide'], []).append(rec)
            elif 'embed' in rec:
                embeds.setdefault(rec['slide'], []).append(rec)
            elif 'slide' in rec and 'number' in rec:   # the slide itself; what else is on it also names it
                slides.append(rec)
    return pages, slides, anims, embeds, tweens, layers, morphs, controls, captions


def read_bar(path):
    """The on-screen buttons the deck asks for (\\tcSetControls: {"bar": "prev,next"}), or None."""
    bar = None
    with open(path, encoding='utf-8') as f:
        for line in f:
            if line.startswith('{"bar"'):
                bar = json.loads(line)['bar']
    return bar


def read_guided(path):
    """What the deck asks of guided mode (\\tcSetGuided: {"guided": "autoplay,repeat"}), or None."""
    asked = None
    with open(path, encoding='utf-8') as f:
        for line in f:
            if line.startswith('{"guided"'):
                asked = json.loads(line)['guided']
    return asked


def guided_words(text, where):
    """The settings of guided mode in a list such as "autoplay, repeat, wait=3", or 'none'."""
    words = [w for w in re.split(r'[\s,]+', re.sub(r'\s*=\s*', '=', text.lower())) if w and w != 'none']
    for w in words:
        if w not in ('autoplay', 'repeat') and not re.fullmatch(r'wait=(\d+\.?\d*|\.\d+)', w):
            sys.exit(f'steps2html: {where} takes autoplay, repeat and wait=<seconds>, or none, not "{w}"')
    return words


def slide_waits(text, name):
    """The seconds that guided mode stays on each step of a slide (wait= on tcslide); None: the usual time."""
    out = []
    for w in str(text).split(','):
        w = w.strip()
        if w and not re.fullmatch(r'\+?(\d+\.?\d*|\.\d+)', w):
            sys.exit(f'steps2html: wait= on slide {name} takes seconds, one number for all its steps or one for each, not "{w}"')
        out.append(float(w) if w else None)
    return out


def read_scripts(path):
    """The files that \\tcUseScript loads, each once, in the order the deck gives them."""
    out = []
    with open(path, encoding='utf-8') as f:
        for line in f:
            if line.startswith('{"script"'):
                out += [s for s in map(str.strip, json.loads(line)['script'].split(',')) if s and s not in out]
    return list(dict.fromkeys(out))


def read_keeps(path):
    """The boxes that keep their colours in dark mode (\\tcPut[dark=keep]), by slide, as HTML."""
    out = {}
    with open(path, encoding='utf-8') as f:
        for line in f:
            if line.startswith('{"keep"'):
                r = json.loads(line)
                W, H = r['canvas']
                out[r['slide']] = out.get(r['slide'], '') + (
                    f'<div class="tc-keep" data-from="{int(r["from"])}"'
                    + (f' data-until="{int(r["until"])}"' if r.get('until') else '')
                    + ' style="left:%.3f%%;top:%.3f%%;width:%.3f%%;height:%.3f%%"></div>' % (
                        100 * r['x'] / W, 100 * (H - r['y'] - r['h']) / H, 100 * r['w'] / W, 100 * r['h'] / H))
    return out


def read_plugins(manifest, srcdir, host):
    """The deck's plugins (plugins.py): (data for the page, {slide: its places}), or None."""
    with open(manifest, encoding='utf-8') as f:
        if not any(line.startswith('{"pluginview"') for line in f):
            return None
    sys.path.insert(0, HERE)
    sys.dont_write_bytecode = True
    import plugins
    try:
        return plugins.build(manifest, srcdir, host)
    except plugins.PluginError as e:
        sys.exit(f'steps2html: {e}')


def read_decklinks(path):
    """The decks that \\tcDeckLink points to (paths without .pdf), from the manifest."""
    out = set()
    with open(path, encoding='utf-8') as f:
        for line in f:
            if '"decklink"' in line:
                out.add(json.loads(line)['decklink'])
    return out


# a relative path to another file: no scheme, not from the root, no backslash or quotes
RELATIVE = re.compile(r'^(?![a-zA-Z][a-zA-Z0-9+.-]*:)(?!/)[A-Za-z0-9._~/-]+(#[A-Za-z0-9._-]*)?$')


def relative_href(target, decks):
    """A link to another file, kept only as a plain relative path; a \\tcDeckLink deck's PDF
    becomes its HTML file."""
    if not target or not RELATIVE.match(target):
        return None
    path, _, frag = target.partition('#')
    if path.endswith('.pdf') and path[:-4] in decks:
        path = path[:-4] + '.html'
    return path + ('#' + frag if frag else '')


def page_svgs(pdf, wanted, tmp):
    out = {}
    for p in sorted(wanted):
        svg = os.path.join(tmp, f'p{p}.svg')
        subprocess.run(['pdftocairo', '-svg', '-f', str(p), '-l', str(p), pdf, svg], check=True)
        with open(svg, 'rb') as f:
            out[p] = base64.b64encode(f.read()).decode('ascii')
    return out


def page_text(pdf, p):
    """The text of one PDF page (pdftotext), lines kept, blank lines and spaces squeezed."""
    r = subprocess.run(['pdftotext', '-enc', 'UTF-8', '-f', str(p), '-l', str(p), pdf, '-'],
                       capture_output=True, check=True)
    lines = (' '.join(l.split()) for l in r.stdout.decode('utf-8', 'replace').replace('\f', '\n').splitlines())
    return '\n'.join(l for l in lines if l)


def step_texts(pdf, manifest, wanted):
    """(slide, step) -> text, for the steps in wanted, read from pdf, whose manifest says which
    slide and step each page is (sampled in-between pages are skipped)."""
    pages = read_manifest(manifest)[0]
    return {(r['slide'], int(r['step'])): page_text(pdf, p) for p, r in sorted(pages.items())
            if (r['slide'], int(r['step'])) in wanted}


AUDIO = {'.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.aac': 'audio/aac', '.ogg': 'audio/ogg',
         '.oga': 'audio/ogg', '.opus': 'audio/ogg', '.wav': 'audio/wav', '.webm': 'audio/webm', '.flac': 'audio/flac'}


def page_size(pdf, p):
    """The size of page p in points (pdfinfo), or None."""
    try:
        r = subprocess.run(['pdfinfo', '-f', str(p), '-l', str(p), pdf], capture_output=True, check=True)
    except (OSError, subprocess.CalledProcessError):
        return None
    m = re.search(r'Page\s+\d+\s+size:\s*([\d.]+)\s*x\s*([\d.]+)', r.stdout.decode('utf-8', 'replace'))
    return (float(m.group(1)), float(m.group(2))) if m else None


def box_text(pdf, p, rec):
    """The text inside a box of the canvas (x, y, w, h in mm from the lower left, as the
    manifest gives it) on page p of pdf, read with pdftotext, one line."""
    size = page_size(pdf, p)
    W, H = rec.get('canvas') or [160, 90]
    if not size or not W or not H:
        return ''
    sx, sy = size[0] / W, size[1] / H
    x, y = max(0.0, (rec['x'] - 1) * sx), max(0.0, (H - rec['y'] - rec['h'] - 1) * sy)
    args = ['pdftotext', '-enc', 'UTF-8', '-r', '72', '-x', str(int(x)), '-y', str(int(y)),
            '-W', str(int((rec['w'] + 2) * sx) + 1), '-H', str(int((rec['h'] + 2) * sy) + 1),
            '-f', str(p), '-l', str(p), pdf, '-']
    try:
        r = subprocess.run(args, capture_output=True, check=True)
    except (OSError, subprocess.CalledProcessError):
        return ''
    return ' '.join(r.stdout.decode('utf-8', 'replace').replace('-\n', '').split())


def plain(tex):
    """A rough reading of a caption's LaTeX, when its text cannot be read from the PDF."""
    t = re.sub(r'(?<!\\)%.*', '', tex)
    t = re.sub(r'\\[a-zA-Z@]+\*?(\[[^]]*\])?', ' ', t)
    t = re.sub(r'[{}$^_~\\]', ' ', t)
    return ' '.join(t.split())


def guide_captions(recs, pages, pdf, srcdir):
    """A slide's captions for guided mode: from, until, the words to say (say=, else the text
    drawn in the caption's box on the PDF page where it first shows, else a reading of its
    LaTeX), the recording (audio=, put in the page as a data: address) and wait=."""
    out = []
    where = {(r['slide'], int(r['step'])): p for p, r in sorted(pages.items(), reverse=True)}
    for c in sorted(recs, key=lambda c: int(c['from'])):
        item = {'from': int(c['from']), 'until': c.get('until')}
        say = c.get('say') or ''
        if not say:
            p = where.get((c['slide'], int(c['from'])))
            say = box_text(pdf, p, c) if p else ''
        item['say'] = say or plain(c.get('text', ''))
        if c.get('wait') is not None:
            item['wait'] = c['wait']
        if c.get('audio'):
            path = os.path.join(srcdir, c['audio'])
            kind = AUDIO.get(os.path.splitext(path)[1].lower())
            if kind and os.path.isfile(path):
                with open(path, 'rb') as f:
                    item['audio'] = f'data:{kind};base64,' + base64.b64encode(f.read()).decode('ascii')
            else:
                print(f'steps2html: the recording {c["audio"]} (slide {c["slide"]}) is missing or not a sound file '
                      f'({", ".join(sorted(AUDIO))}); guided mode will use the browser\'s voice', file=sys.stderr)
        out.append(item)
    return out


def pdf_title(pdf):
    """The title in the PDF's own information (hyperref's pdftitle), or ''."""
    try:
        r = subprocess.run(['pdfinfo', '-enc', 'UTF-8', pdf], capture_output=True, check=True)
    except (OSError, subprocess.CalledProcessError):
        return ''
    for line in r.stdout.decode('utf-8', 'replace').splitlines():
        if line.startswith('Title:'):
            return ' '.join(line[6:].split())
    return ''


def text_html(texts, name, nsteps):
    """The steps' text of one slide, each step in its own block, all hidden until the player shows one."""
    out = [f'<div data-step="{k}" hidden>{html.escape(texts[(name, k)])}</div>'
           for k in range(1, nsteps + 1) if texts.get((name, k))]
    return f'<div class="tc-text">{"".join(out)}</div>' if out else ''


def thumbs_of(pdf, manifest, names, tmp):
    """Thumbnails for the overview and filmstrip of slides with components, which the player
    draws live and the step images leave out: the last key step of each slide in the full
    slides PDF, stills and all, as a small JPEG data URL."""
    last = {}
    with open(manifest, encoding='utf-8') as f:
        for line in f:
            line = line.strip()
            if line:
                rec = json.loads(line)
                if 'page' in rec and 'layer' not in rec and 'tween' not in rec and not rec.get('sample') and rec.get('slide') in names:
                    last[rec['slide']] = max(last.get(rec['slide'], 0), int(rec['page']))
    out = {}
    for name, p in last.items():
        base = os.path.join(tmp, f't{p}')
        subprocess.run(['pdftocairo', '-jpeg', '-jpegopt', 'quality=80', '-scale-to', '480', '-singlefile',
                        '-f', str(p), '-l', str(p), pdf, base], check=True)
        with open(base + '.jpg', 'rb') as f:
            out[name] = 'data:image/jpeg;base64,' + base64.b64encode(f.read()).decode('ascii')
    return out


def script(js):
    # a script can't contain its own end tag
    return '<script>' + js.replace('</script', '<\\/script') + '</script>'


def read_notes(path):
    notes = {}
    with open(path, encoding='utf-8') as f:
        for line in f:
            line = line.strip()
            if line:
                rec = json.loads(line)
                notes.setdefault(rec['slide'], []).append({'from': int(rec.get('from', 1)), 'text': rec['note']})
    for v in notes.values():
        v.sort(key=lambda n: n['from'])
    return notes


def pdf_links(pdf, pages, decks=()):
    """Link annotations per PDF page: [(page, (x, y, w, h) as fractions from the top left, href, label)].
    Web and mail links keep their address; links inside the document become #<slide>.<step>;
    relative links to other files (another deck) are kept, see relative_href."""
    try:
        from pypdf import PdfReader
        from pypdf.generic import Destination
    except ImportError:
        print('steps2html: pypdf is not installed, so the HTML has no links (pip install pypdf); links between decks need it too', file=sys.stderr)
        return []
    reader = PdfReader(pdf)
    refs = {p.indirect_reference.idnum: i + 1 for i, p in enumerate(reader.pages) if p.indirect_reference}
    named = {}
    try:
        named = reader.named_destinations
    except Exception:
        pass

    def page_of(dest):
        try:
            if isinstance(dest, Destination):
                return reader.get_destination_page_number(dest) + 1
            if hasattr(dest, 'get_object'):
                dest = dest.get_object()
            if isinstance(dest, (str, bytes)):
                d = named.get(dest if isinstance(dest, str) else dest.decode('latin-1'))
                return reader.get_destination_page_number(d) + 1 if d is not None else None
            if isinstance(dest, list) and dest:
                ref = dest[0]
                return refs.get(ref.idnum) if hasattr(ref, 'idnum') else int(ref) + 1
        except Exception:
            return None
        return None

    out = []
    for n, page in enumerate(reader.pages, 1):
        box = [float(v) for v in page.mediabox]
        W, H = box[2] - box[0], box[3] - box[1]
        annots = page.get('/Annots')
        annots = annots.get_object() if hasattr(annots, 'get_object') else annots   # older pypdf
        for a in annots or []:
            a = a.get_object()
            if a.get('/Subtype') != '/Link' or '/Rect' not in a:
                continue
            x0, y0, x1, y1 = [float(v) for v in a['/Rect']]
            x0, x1 = sorted((x0, x1)); y0, y1 = sorted((y0, y1))
            rect = ((x0 - box[0]) / W, (box[3] - y1) / H, (x1 - x0) / W, (y1 - y0) / H)
            act = a.get('/A')
            act = act.get_object() if act is not None else {}
            href = label = None
            if act.get('/S') == '/URI':
                uri = str(act.get('/URI', ''))
                if uri.split(':', 1)[0].lower() in ('http', 'https', 'mailto'):
                    href = label = uri
                else:
                    href = label = relative_href(uri, decks)
            elif act.get('/S') == '/GoToR':   # hyperref's \href{other.pdf}
                f = act.get('/F')
                f = f.get_object() if hasattr(f, 'get_object') else f
                if hasattr(f, 'get'):
                    f = f.get('/UF') or f.get('/F')
                href = label = relative_href(str(f) if f is not None else '', decks)
            else:
                target = page_of(act['/D']) if act.get('/S') == '/GoTo' and '/D' in act else page_of(a['/Dest']) if '/Dest' in a else None
                if target in pages:
                    rec = pages[target]
                    href, label = f"#{rec['slide']}.{rec['step']}", f"go to {rec['slide']}, step {rec['step']}"
            if href:
                out.append((n, rect, href, label))
    return out


def links_html(links):
    """One <a> per place and target on a slide, shown on the steps whose pages carry it."""
    merged = {}
    for step, rect, href, label in links:
        key = (tuple(round(v, 4) for v in rect), href)
        merged.setdefault(key, [rect, href, label, []])[3].append(step)
    out = []
    for rect, href, label, steps in merged.values():
        ext = re.match(r'[a-z]+:', href) is not None   # web and mail links open in a new tab
        style = 'left:%.3f%%;top:%.3f%%;width:%.3f%%;height:%.3f%%' % tuple(100 * v for v in rect)
        out.append(f'<a class="tc-link" data-steps="{" ".join(map(str, sorted(set(steps))))}" href="{html.escape(href)}" '
                   f'aria-label="{html.escape(label)}" style="{style}"'
                   + (' target="_blank" rel="noopener noreferrer"' if ext else '') + '></a>')
    return f'<div class="tc-links">{"".join(out)}</div>' if out else ''


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('pdf')
    ap.add_argument('out')
    ap.add_argument('--manifest')
    ap.add_argument('--title', help="the page's title (default: the PDF's title, else the first line of the first slide)")
    ap.add_argument('--text', metavar='PDF', help='the full slides PDF (its manifest beside it) to read each step\'s '
                    'text from, when the PDF given first comes from a layers build; default: that PDF')
    ap.add_argument('--srcdir', default='.')
    ap.add_argument('--parts', metavar='FILE', help='the parts of played objects and symbol morphs (svgparts.py)')
    ap.add_argument('--present', action='store_true', help='add the presenting add-on (keys, grid, presenter window, links)')
    ap.add_argument('--thumbs', metavar='PDF', help='with --present: the full slides PDF (and its manifest beside it), '
                    'for thumbnails of slides whose components or moving objects the player draws')
    ap.add_argument('--loop', action='store_true', help="loop each slide's steps by themselves, with a button and the L key to stop them (loop.js)")
    ap.add_argument('--guide', action='store_true', help='guided mode (guide.js): the deck plays by itself, with the '
                    'captions (\\tcCaption) read out by a voiceover the viewer can turn on')
    ap.add_argument('--guided', metavar='LIST', help='guided mode, over what the deck sets (\\tcSetGuided): a comma list of '
                    'autoplay (start when the page opens), repeat (start again at the end) and wait=<seconds> (steps with no '
                    'caption and no time of their own), or none')
    ap.add_argument('--controls', metavar='LIST', help='the on-screen buttons, over what the deck sets (\\tcSetControls): '
                    'a comma list of prev, next, play, voice, dark, motion, explore, or none')
    ap.add_argument('--notes', metavar='FILE', help='with --present: speaker notes from \\tcNote (<job>.texcast-notes.jsonl)')
    a = ap.parse_args()
    if a.notes and not a.present:
        sys.exit('steps2html: --notes needs --present')
    for tool in ('pdftocairo', 'pdftotext'):
        if not shutil.which(tool):
            sys.exit(f'steps2html: {tool} (Poppler) is needed')
    manifest = a.manifest or os.path.splitext(a.pdf)[0] + '.texcast.jsonl'
    pages, slides, anims, embeds, tweens, layers, morphs, controls, captions = read_manifest(manifest)
    if not pages:
        sys.exit('steps2html: the manifest lists no pages; build in slides mode first')
    n = len(pages)
    # guided mode: asked for here (--guide, --guided) or by the deck (decision 75)
    asked = guided_words(read_guided(manifest) or '', '\\tcSetGuided')
    if a.guided is not None:
        mine = guided_words(a.guided, '--guided (tools/texcast -K)')
        asked = mine + [w for w in asked if w.startswith('wait=') and not any(m.startswith('wait=') for m in mine)]
        a.guide = True
    if a.loop and 'autoplay' in asked:
        print('steps2html: --loop keeps each slide going by itself, so the deck does not play on by itself (autoplay)', file=sys.stderr)
        asked = [w for w in asked if w != 'autoplay']
    elif asked:
        a.guide = True
    thumbs = {}
    plays, glides = read_plays(manifest, a.parts)
    layers = {p: r for p, r in layers.items()   # played objects are drawn from their parts, not as images
              if not any(o['id'] == r['layer'] for o in plays.get(r['slide'], {}).get('objects', []))}
    with tempfile.TemporaryDirectory() as tmp:
        svgs = page_svgs(a.pdf, list(pages) + list(layers), tmp)
        if a.present and a.thumbs:
            thumbs = thumbs_of(a.thumbs, os.path.splitext(a.thumbs)[0] + '.texcast.jsonl', {n for n, ts in tweens.items() if any(t.get('kind') == 'component' for t in ts)} | set(plays), tmp)
    order, steps = [], {}
    for p in sorted(pages):
        name = pages[p]['slide']
        if name not in steps:
            order.append(name)
            steps[name] = []
        steps[name].append(svgs[p])
    links = {}
    for p, rect, href, label in pdf_links(a.pdf, pages, read_decklinks(manifest)):
        if p in pages:
            links.setdefault(pages[p]['slide'], []).append((int(pages[p]['step']), rect, href, label))
    info = {s['slide']: s for s in slides}
    guided = {}
    if a.guide:
        tpdf = a.text or a.pdf
        tpages = read_manifest(os.path.splitext(a.text)[0] + '.texcast.jsonl')[0] if a.text else pages
        guided = {name: guide_captions(recs, tpages, tpdf, a.srcdir) for name, recs in captions.items()}
    wanted = {(r['slide'], int(r['step'])) for r in pages.values()}
    if a.text:
        texts = step_texts(a.text, os.path.splitext(a.text)[0] + '.texcast.jsonl', wanted)
    else:
        texts = {(r['slide'], int(r['step'])): page_text(a.pdf, p) for p, r in sorted(pages.items())}
    keeps = read_keeps(manifest)
    plugged = read_plugins(manifest, a.srcdir, a.notes)
    title = a.title or pdf_title(a.text or a.pdf) or next(iter(texts.get((order[0], 1), '').splitlines()), '') or 'TeXCast deck'
    parts = []
    for name in order:
        meta = info.get(name, {})
        imgs = ''.join(f'<img class="step" alt="" src="data:image/svg+xml;base64,{b}">' for b in steps[name])
        imgs += ''.join(f'<img class="layer" alt="" data-layer="{html.escape(r["layer"])}" src="data:image/svg+xml;base64,{svgs[p]}">'
                        for p, r in sorted(layers.items()) if r['slide'] == name)
        imgs += data_script('tc-plays', plays[name]) if name in plays else ''
        imgs += data_script('tc-morphparts', glides[name]) if name in glides else ''
        # a component drawn behind (a backdrop) makes the slide's pages see-through
        back = [t for t in tweens.get(name, []) if t.get('behind')]
        clear = (f' class="slide tc-clear" style="background:#{html.escape(str(back[0].get("background", "FFFFFF")))}"'
                 if back else ' class="slide"')
        tr = str(meta.get('transition', '') or '')
        dark = ' data-dark="keep"' if meta.get('dark') == 'keep' else ''
        parts.append(f'<section{clear} id="{html.escape(name)}" data-number="{html.escape(str(meta.get("number", "")))}" '
                     + (f'data-transition="{html.escape(tr)}" ' if tr else '') + (dark[1:] + ' ' if dark else '')
                     + f'data-anims="{html.escape(json.dumps(anims.get(name, [])))}"'
                     + (f' data-embeds="{html.escape(json.dumps(embeds[name]))}"' if name in embeds else '')
                     + (f' data-tweens="{html.escape(json.dumps(tweens[name]))}"' if name in tweens else '')
                     + (f' data-morphs="{html.escape(json.dumps(morphs[name]))}"' if name in morphs else '')
                     + (f' data-controls="{html.escape(json.dumps(controls[name]))}"' if name in controls else '')
                     + (f' data-captions="{html.escape(json.dumps(guided[name], ensure_ascii=False))}"' if guided.get(name) else '')
                     + (f' data-waits="{html.escape(json.dumps(slide_waits(meta["wait"], name)))}"' if a.guide and meta.get('wait') else '')
                     + (f' data-plugins="{html.escape(json.dumps(plugged[1][name], ensure_ascii=False))}"' if plugged and name in plugged[1] else '')
                     + (f' data-thumb="{thumbs[name]}"' if name in thumbs else '')
                     + f' role="group" aria-roledescription="slide" aria-label="Slide {html.escape(str(meta.get("number", "") or name))}"'
                     + f'>{imgs}{text_html(texts, name, len(steps[name]))}{links_html(links.get(name, []))}{keeps.get(name, "")}</section>')
    with open(os.path.join(HERE, 'player.css'), encoding='utf-8') as f:
        css = f.read()
    with open(os.path.join(HERE, 'player.js'), encoding='utf-8') as f:
        js = f.read()
    with open(os.path.join(HERE, 'motion.js'), encoding='utf-8') as f:
        motion = script(f.read())
    with open(os.path.join(HERE, 'theme.js'), encoding='utf-8') as f:
        motion += script(f.read())
    # tween.js, the registries, then the deck's scripts and each component script once, then the player
    pre = ''
    files = read_scripts(manifest)
    for f in files:
        if not os.path.isfile(os.path.join(a.srcdir, f)):
            sys.exit(f'steps2html: \\tcUseScript: there is no file {f} in {os.path.abspath(a.srcdir)}')
    unmet = sorted({r['script'] for name in order for r in anims.get(name, []) if r.get('script')})
    if unmet and not files and not any(t.get('script') for ts in tweens.values() for t in ts):
        print(f'steps2html: no script is loaded for script={", ".join(unmet)} (\\tcUseScript loads one)', file=sys.stderr)
    for name in order:
        for t in tweens.get(name, []):
            for f in str(t.get('script', '')).split(','):
                f = f.strip()
                if f and f not in files:
                    files.append(f)
    if files or tweens or plays or glides:
        with open(os.path.join(HERE, 'tween.js'), encoding='utf-8') as f:
            pre += script(f.read())
        pre += script('window.TeXCast=window.TeXCast||{};TeXCast.components=TeXCast.components||{};'
                      'TeXCast.scripts=TeXCast.scripts||{};'
                      'TeXCast.component=function(n,c){TeXCast.components[n]=c;};')
        for f in files:
            with open(os.path.join(a.srcdir, f), encoding='utf-8') as g:
                pre += script(g.read())
    if plays or glides:   # before the player, so that it hears its first step
        with open(os.path.join(HERE, 'play.js'), encoding='utf-8') as f:
            pre += script(f.read())
    head = tail = ''
    if a.present:
        with open(os.path.join(HERE, 'present.css'), encoding='utf-8') as f:
            css += f.read()
        with open(os.path.join(HERE, 'pair.js'), encoding='utf-8') as f:
            add = script(f.read())
        with open(os.path.join(HERE, 'present.js'), encoding='utf-8') as f:
            add += script(f.read())
        if a.notes:
            notes = json.dumps(read_notes(a.notes), ensure_ascii=False).replace('</', '<\\/')
            head += f'<script type="application/json" id="tc-notes">{notes}</script>'
        tail = add
    addons = (['present'] if a.present else []) + (['loop'] if a.loop else []) + (['guide'] if a.guide else [])
    opts = []
    if addons:
        opts.append('addons:' + json.dumps(addons))
    bar = a.controls if a.controls is not None else read_bar(manifest)
    if bar is not None:   # the deck's on-screen buttons (player.js, decision 53)
        opts.append('barDefault:' + json.dumps(bar or 'none'))
    if a.guide and asked:   # guide.js, decision 75
        opts.append('guided:' + json.dumps(','.join(asked)))
    if opts:
        head = script('window.TeXCast=Object.assign(window.TeXCast||{},{' + ','.join(opts) + '});') + head
    if a.loop:
        with open(os.path.join(HERE, 'loop.js'), encoding='utf-8') as f:
            tail += script(f.read())
    if a.guide:
        with open(os.path.join(HERE, 'guide.js'), encoding='utf-8') as f:
            tail += script(f.read())
    if plugged:   # last, so that it finds the presenting add-on ready (decision 54)
        with open(os.path.join(HERE, 'plugins.css'), encoding='utf-8') as f:
            css += f.read()
        head += ('<script type="application/json" id="tc-plugins-data">'
                 + json.dumps(plugged[0], ensure_ascii=False).replace('</', '<\\/').replace('<!--', '<\\u0021--') + '</script>')
        with open(os.path.join(HERE, 'plugins.js'), encoding='utf-8') as f:
            tail += script(f.read())
    doc = (f'<!doctype html><html lang="en"><head><meta charset="utf-8">'
           f'<meta name="viewport" content="width=device-width,initial-scale=1">'
           f'<title>{html.escape(title)}</title><style>{css}</style>{motion}</head>'
           f'<body>{head}<main id="deck">{"".join(parts)}</main>{pre}{script(js)}{tail}</body></html>')
    with open(a.out, 'w', encoding='utf-8') as f:
        f.write(doc)
    nlinks = doc.count('class="tc-link"')
    extra = f', {nlinks} links' if nlinks else ''
    if plays:
        extra = f', {sum(len(s["plays"]) for s in plays.values())} played animations' + extra
    if a.loop:
        extra = ', looping' + extra
    if a.guide:
        extra = f', guided ({sum(len(v) for v in guided.values())} captions{"".join(w for k, w in (("autoplay", ", starts by itself"), ("repeat", ", repeats")) if k in asked)})' + extra
    if plugged:
        extra = ', plugins: ' + ', '.join(
            n + (f' (can connect to {p["reach"][0]})' if p['reach'] else ' (connects nowhere)') for n, p in plugged[0]['plugins'].items()) + extra
    if a.present:
        extra = ', presenting add-on' + extra
        if a.notes:
            extra += ', speaker notes'
    print(f'steps2html: {len(order)} slides, {n} steps{extra} -> {a.out}')


if __name__ == '__main__':
    main()
