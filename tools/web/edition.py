#!/usr/bin/env python3
"""Make the web edition of a paper, thesis or book: one HTML page to read on screen.

    python3 edition.py LATEXML.html OUT.html --tex FILE.tex --pdf FILE.pdf
        [--deck FILE-figures.html --deck-pdf FILE-figures.pdf --deck-manifest FILE-figures.texcast.jsonl]
        [--label Book] [--style kaobook]

tools/texcast -W runs this; it is the last of its steps. latexml-oxide or LaTeXML has already turned
the LaTeX source into HTML (LATEXML.html), with the bindings in this folder (.rhai or .ltxml): texcast.sty
leaves a mark (class tc-slide) where the document takes a figure with \\tcSlide, and kaobook.cls
gives kaobook's margin material its own markup. This script takes the article out of that
page and puts it in the reader: a header with the contents and View settings (theme, text
size, figure size, layout, animated figures), the PDF beside it, and the reader's script.

Each figure mark becomes a plate: a still of the figure's last step (an SVG of its page in the
figure deck, cropped to the figure) that the reader swaps for the live figure deck, at that
figure, once the figure is on screen. The deck's player (start and end of its HTML) is kept once
in the page and each figure's own slide markup beside it (JSON in <script id="figures">).
The deck has each figure once, in the order they are first taken; one taken twice shows twice.

The look follows the class: journal classes (REVTeX, article, ...) read as an article, with
its title block first and two columns where the paper is printed in two; book classes (book,
report, memoir, KOMA-Script, kaobook, ...) as a book with chapters and a margin. kaobook adds
its margin layout (kaobook.css): sidenotes, margin notes, margin figures and tables, and each
chapter's margin contents. Standard library only; Poppler's pdftocairo and pdfinfo for the
figures. Part of TeXCast. LPPL 1.3c or later (see LICENSE).
"""
import argparse
import base64
import html
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
BOOKS = {'book', 'report', 'memoir', 'scrbook', 'scrreprt', 'kaobook', 'kaohandt', 'classicthesis'}

PLATE = '''<span class="plate" data-index="{index}" style="--width:{w}mm;--ratio:{w}/{h};--sw:{sw:.5f}%;--sh:{sh:.5f}%">
          <span class="window"><img alt="{alt}" src="data:image/svg+xml;base64,{svg}"></span>
          <span class="controls" hidden>
            <button class="play" type="button">Play</button>
            <button class="prev" type="button" aria-label="Previous step">‹</button>
            <span class="step"></span>
            <button class="next" type="button" aria-label="Next step">›</button>
            <button class="zoom" type="button" aria-label="Enlarge figure">⤢</button>
          </span>
        </span>'''

HEAD = '''<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="generator" content="{generator}">
<title>{title}</title><style>{css}</style></head>
<body class="{kind}" data-style="{style}">
<header><div class="bar">
  <a class="identity" href="#top" aria-label="Back to top">
    <svg width="36" height="24" viewBox="0 0 36 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6">
      <path d="M0 12Q9 -9 18 12T36 12M0 12Q9 33 18 12T36 12M0 12H36"/></svg>
    {label}<span>{style}</span></a>
  {outline}
  <a href="{pdf}">PDF ↓</a>
  <details class="preferences" hidden><summary>View</summary>
    <div class="settings">
    <label>Theme <select id="theme"><option value="auto">System</option><option value="light">Light</option><option value="dark">Dark</option></select></label>
    <label>Text size <select id="size"><option value="normal">Standard</option><option value="large">Large</option><option value="larger">Larger</option></select></label>
    <label>Figures <select id="scale"><option value="print">Print size</option><option value="fill">Fit column</option></select></label>
    <label>Layout <select id="layout">{layouts}</select></label>
    <label>Animate figures <input id="animate" type="checkbox"></label>
    </div>
  </details>
</div></header>
<main id="top">'''

TAIL = '''</main>
<dialog aria-label="Enlarged figure"><button type="button" class="close">Close ×</button></dialog>
<script type="application/json" id="figures">{figures}</script><script>{js}</script>
</body></html>'''

LAYOUTS = {
    'journal': '<option value="auto">Original</option><option value="single">Single column</option>',
    'thesis': '<option value="auto">Right margin</option><option value="left">Left margin</option>'
              '<option value="single">Single column</option>'}


def text(fragment):
    """The plain text of an HTML fragment, its spaces collapsed (for titles, alt text, contents)."""
    fragment = re.sub(r'<math\b[^>]*\balttext="([^"]*)".*?</math>', r'\1', fragment, flags=re.S)
    # a note's marks and its kind ("margin: "): classicthesis sets the chapter number as a margin note
    fragment = re.sub(r'<(sup|span) class="ltx_note_(?:mark|type)">.*?</\1>', '', fragment, flags=re.S)
    return ' '.join(html.unescape(re.sub(r'<[^>]+>', '', fragment)).split())


def documentclass(tex):
    """(class, options) of the document's \\documentclass line, comments left out."""
    src = re.sub(r'(?<!\\)%.*', '', tex)
    m = re.search(r'\\documentclass\s*(?:\[([^\]]*)\])?\s*\{([^}]*)\}', src)
    if not m:
        return '', []
    return m.group(2).strip(), [o.strip() for o in (m.group(1) or '').split(',') if o.strip()]


def describe(cls, options):
    """What the header says the document is: (kind, label, style)."""
    if cls.startswith('revtex4'):
        version = '4.2' if cls.endswith('-2') else '4.1' if cls.endswith('-1') else '4'
        journal = next((o.upper() for o in options if o in {
            'pra', 'prb', 'prc', 'prd', 'pre', 'prl', 'prx', 'prapplied', 'prfluids', 'prmaterials',
            'prresearch', 'rmp', 'prab', 'prper', 'pof', 'aip', 'jcp', 'apl'}), '')
        style = f'REVTeX {version}' + (f' / {journal}' if journal else '')
        return 'journal', 'Article', style
    if cls in BOOKS:
        return 'thesis', 'Book', cls
    return 'journal', 'Article', cls or 'article'


def pdfpages(pdf):
    """The size of each page of a PDF, in mm (pdfinfo, Poppler)."""
    out = subprocess.run(['pdfinfo', '-f', '1', '-l', '100000', str(pdf)], check=True,
                         capture_output=True, text=True).stdout
    return {int(n): (float(w) * 25.4 / 72, float(h) * 25.4 / 72)
            for n, w, h in re.findall(r'^Page\s+(\d+) size:\s+([\d.]+) x ([\d.]+)', out, re.M)}


def svgpage(pdf, page):
    """One page of a PDF as SVG (pdftocairo, Poppler), base64."""
    with tempfile.TemporaryDirectory() as tmp:
        out = Path(tmp) / 'page.svg'
        subprocess.run(['pdftocairo', '-svg', '-f', str(page), '-l', str(page), str(pdf), str(out)],
                       check=True, capture_output=True)
        return base64.b64encode(out.read_bytes()).decode()


def figures_from_deck(deck_html, deck_pdf, manifest):
    """The deck's player (start, end) and, per slide in order, its record, markup and still."""
    page = Path(deck_html).read_text(encoding='utf-8')
    sections = list(re.finditer(r'<section class="slide".*?</section>', page, re.S))
    if not sections:
        return None
    start = page[:sections[0].start()]
    end = page[sections[-1].end():]
    # the reader shows a figure on the page's own background, not the player's dark one
    start = start.replace('</style>', 'html,body{background:white}</style>', 1)
    # and never in the player's own dark mode: the reader has its own theme (theme.js, decision 48)
    start = start.replace('<meta charset="utf-8">', '<meta charset="utf-8"><meta name="texcast-dark" content="off">', 1)
    records = [json.loads(line) for line in Path(manifest).read_text(encoding='utf-8').splitlines() if line.strip()]
    slides = [r for r in records if 'slide' in r and 'steps' in r and 'number' in r]
    pages = {}
    for r in records:
        if 'page' in r and 'slide' in r:
            pages[(r['slide'], r['step'])] = r['page']
    sizes = pdfpages(deck_pdf)
    figures = []
    for slide, sec in zip(slides, sections):
        meta = dict(slide)
        last = pages.get((slide['slide'], slide['steps'])) or max(
            p for (s, _), p in pages.items() if s == slide['slide'])
        w, h = sizes[last]
        meta['sheet'] = [round(w), round(h)]
        meta.setdefault('figure', list(meta['sheet']))
        figures.append((meta, sec.group(0), svgpage(deck_pdf, last)))
    return start, end, figures


def plates(body, deck):
    """Put each figure mark's plate in its place. Returns the body and the figures' JSON data."""
    marks = list(re.finditer(r'<span class="ltx_text tc-slide">([^<]*)</span>', body))
    if not marks:
        return body, {'start': '', 'end': '', 'figures': []}
    if deck is None:
        sys.exit(f'edition: the document takes {len(marks)} figure(s) with \\tcSlide, but there is no figure deck')
    start, end, figures = deck
    # the deck has each \tcSlide once, in the order the document first takes them; it may take one again
    index = {}
    for m in marks:
        index.setdefault(m.group(1), len(index))
    if len(figures) != len(index):
        sys.exit(f'edition: {len(index)} figure(s) taken but {len(figures)} slide(s) in the figure deck')
    out, last = [], 0
    for m in marks:
        i = index[m.group(1)]
        meta, _, svg = figures[i]
        # the alt text: the figure's tag and caption, from its <figure>
        fig = body.rfind('<figure', 0, m.start())
        close = body.find('</figure>', m.end())
        cap = re.search(r'<figcaption\b.*?</figcaption>', body[fig:close], re.S) if fig >= 0 else None
        alt = text(cap.group(0)) if cap else f'Figure {meta["slide"]}'
        (w, h), (sw, sh) = meta['figure'], meta['sheet']
        out.append(body[last:m.start()])
        out.append(PLATE.format(index=i, w=w, h=h, sw=100 * sw / w, sh=100 * sh / h,
                                alt=html.escape(alt, quote=True), svg=svg))
        last = m.end()
    out.append(body[last:])
    data = [{'markup': markup, **meta} for meta, markup, _ in figures]
    return ''.join(out), {'start': start, 'end': end, 'figures': data}


def headings(body, book):
    """[(id, level, text)] of the chapters and sections, for the contents."""
    levels = {'chapter': 'h2', 'section': 'h3'} if book and 'ltx_chapter' in body else {'section': 'h2'}
    found = []
    for m in re.finditer(r'<section id="([^"]+)" class="ltx_(chapter|section|appendix)\b[^"]*"[^>]*>\s*'
                         r'<h\d class="ltx_title[^"]*">(.*?)</h\d>', body, re.S):
        kind = 'section' if m.group(2) == 'appendix' and not book else m.group(2)
        if kind == 'appendix':
            kind = 'chapter'
        if kind in levels:
            found.append((m.group(1), levels[kind], text(m.group(3))))
    return found


def outline(found):
    if len(found) < 2:      # one heading needs no contents
        return ''
    links = ''.join(f'<a class="{lvl}" href="#{html.escape(i, quote=True)}">{html.escape(t, quote=False)}</a>'
                    for i, lvl, t in found)
    return ('<details class="outline"><summary>Contents</summary><nav aria-label="Contents">'
            f'<h2>Contents</h2>{links}</nav></details>')


def kaobook(body):
    """kaobook's margin layout: chapter style, margin contents, numbered sidenotes, notes as notes."""
    # each chapter: kao style, its number alone in the tag, and its margin contents
    def chapter(m):
        sec = m.group(0)
        sec = sec.replace('class="ltx_chapter"', 'class="ltx_chapter" data-chapter="kao"', 1)
        sec = re.sub(r'<span class="ltx_tag ltx_tag_chapter">Chapter (\S+) </span>',
                     r'<span class="ltx_tag ltx_tag_chapter" aria-label="Chapter \1">\1</span>', sec, count=1)
        links = ''.join(f'<a href="#{i}" class="{lvl}">{html.escape(t, quote=False)}</a>'
                        for i, lvl, t in sec_headings(sec))
        return sec.replace('<span class="ltx_text tc-margintoc">margintoc</span>',
                           '<span class="ltx_text tc-margintoc" role="navigation" aria-label="Chapter contents">'
                           + links + '</span>')

    def sec_headings(sec):
        found = []
        for m in re.finditer(r'<section id="([^"]+)" class="ltx_(section|subsection)\b[^"]*"[^>]*>\s*'
                             r'<h\d class="ltx_title[^"]*">(.*?)</h\d>', sec, re.S):
            found.append((m.group(1), 'h3' if m.group(2) == 'section' else 'h4', text(m.group(3))))
        return found

    body = split_chapters(body, chapter)
    # sidenotes: a numbered marker in the text, the note beside it with a link back
    count = [0]

    def sidenote(m):
        count[0] += 1
        n = count[0]
        return (f'<a href="#sidenote{n}" id="back-sidenote{n}" class="tc-marker" aria-label="Sidenote {n}">{n}</a>'
                f'<span id="sidenote{n}" class="ltx_note ltx_role_sidenote" role="note"><span class="ltx_note_outer">'
                f'<span class="ltx_note_content"><a class="ltx_note_mark" href="#back-sidenote{n}" '
                f'aria-label="Back to sidenote {n}">{n}</a>')
    body = re.sub(r'<span class="ltx_note ltx_role_sidenote"><sup class="ltx_note_mark">[^<]*</sup>'
                  r'<span class="ltx_note_outer"><span class="ltx_note_content"><sup class="ltx_note_mark">[^<]*</sup>',
                  sidenote, body)
    body = body.replace('<span class="ltx_note ltx_marginpar ltx_role_margin">',
                        '<span class="ltx_note ltx_marginpar ltx_role_margin" role="note">')
    return body


def split_chapters(body, fn):
    """Apply fn to each chapter's <section>...</section> (chapters do not nest)."""
    out, pos = [], 0
    for m in re.finditer(r'<section id="[^"]+" class="ltx_chapter">', body):
        if m.start() < pos:
            continue
        depth, i = 0, m.start()
        for t in re.finditer(r'<section\b|</section>', body[m.start():]):
            depth += 1 if t.group(0) == '<section' else -1
            if depth == 0:
                i = m.start() + t.end()
                break
        out.append(body[pos:m.start()])
        out.append(fn(re.match(r'.*', body[m.start():i], re.S)))
        pos = i
    out.append(body[pos:])
    return ''.join(out)


def article(page):
    """The <article> of LaTeXML's page, without its own contents list."""
    m = re.search(r'<article class="ltx_document[^"]*">.*</article>', page, re.S)
    if not m:
        sys.exit('edition: no <article> in the LaTeXML output')
    body = m.group(0)
    body = re.sub(r'<nav class="ltx_TOC[^"]*">.*?</nav>', '', body, flags=re.S)
    return one_margin(body)


def one_margin(body):
    """\\marginpar[left]{right} says what to print in either margin, and classicthesis does so for every note.
    The page has one margin, so it takes the right one."""
    return re.sub(r'<span class="ltx_note ltx_marginpar_left ltx_role_margin">(?:(?!<span class="ltx_note ).)*'
                  r'(?=<span class="ltx_note ltx_marginpar_right ltx_role_margin">)', '', body, flags=re.S)


def journal(body, columns):
    """An article: its title block, then the text in one or two columns."""
    m = re.search(r'<section id="[^"]+" class="ltx_(section|appendix|bibliography)\b', body)
    if not m:
        return body
    end = body.rfind('</article>')
    cls = 'prose columns' if columns else 'prose'
    return body[:m.start()] + f'<div class="{cls}">' + body[m.start():end].rstrip('\n') + '\n</div>' + body[end:]


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('latexml')
    ap.add_argument('out')
    ap.add_argument('--tex', required=True)
    ap.add_argument('--pdf', required=True, help="the PDF's address, relative to the page")
    ap.add_argument('--deck')
    ap.add_argument('--deck-pdf')
    ap.add_argument('--deck-manifest')
    ap.add_argument('--label', help='what the header calls the document (Article, Book, Thesis, ...)')
    ap.add_argument('--style', help="the class's name in the header")
    ap.add_argument('--title')
    ap.add_argument('--converter', help='the program that turned the text into HTML, named in the page as its generator')
    a = ap.parse_args()

    cls, options = documentclass(Path(a.tex).read_text(encoding='utf-8', errors='replace'))
    kind, label, style = describe(cls, options)
    label, style = a.label or label, a.style or style
    book = kind == 'thesis'
    body = article(Path(a.latexml).read_text(encoding='utf-8'))
    deck = figures_from_deck(a.deck, a.deck_pdf, a.deck_manifest) if a.deck and Path(a.deck).exists() else None
    found = headings(body, book)
    title = a.title
    if not title:
        t = re.search(r'<h1 class="ltx_title ltx_title_document">(.*?)</h1>', body, re.S)
        title = text(t.group(1)) if t else (found[0][2] if found else Path(a.tex).stem)
    body, figures = plates(body, deck)
    css = (HERE / 'reader.css').read_text(encoding='utf-8')
    if cls == 'kaobook':
        body = kaobook(body)
        css += (HERE / 'kaobook.css').read_text(encoding='utf-8')
    if not book:
        body = journal(body, 'twocolumn' in options or ('reprint' in options and cls.startswith('revtex')))
    page = (HEAD.format(generator=html.escape('TeXCast' + (f' with {a.converter}' if a.converter else ''), quote=True),
                        title=html.escape(title, quote=False), css=css, kind=kind, style=html.escape(style),
                        label=html.escape(label), outline=outline(found), pdf=html.escape(a.pdf, quote=True),
                        layouts=LAYOUTS[kind])
            + body + '\n'
            + TAIL.format(figures=json.dumps(figures, ensure_ascii=False).replace('<', '\\u003c'),
                          js=(HERE / 'reader.js').read_text(encoding='utf-8')))
    Path(a.out).write_text(page, encoding='utf-8')
    print(f'edition: {kind} ({style}), {len(found)} headings, {len(figures["figures"])} figures -> {a.out}')


if __name__ == '__main__':
    main()
