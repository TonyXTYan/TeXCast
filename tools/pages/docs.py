#!/usr/bin/env python3
"""Build the documentation pages from the guides in this repository.

    python3 -I tools/pages/docs.py SITE              write SITE/doc/ (gallery.py runs this)
    python3 -I tools/pages/docs.py SITE --no-build   without compiling the guides' examples (a quick look)

The guides are the Markdown files in PAGES, which also read well on GitHub; the pages have
nothing that is not in them, but for the Examples page, made from the gallery's list
(docs/gallery/catalog.json) and the decks' sources. Every link is checked: one to a guide goes
to its page, one to another file of the repository goes to GitHub, and one that leads nowhere
stops the build.

Every ```latex block in a guide is compiled with tools/texcast, so an example that breaks stops
the build too. A block with a \\documentclass is a document; any other goes in a small deck
with the short names, inside a slide of its own unless it has one. A comment on the line
before a block (GitHub does not show it) says more:

    <!-- live -->            show the result under the block, with buttons to step through it
    <!-- preamble -->        the block goes before \\begin{document}
    <!-- file: wave.js -->   the block (in any language) is a file that later examples of the page use
    <!-- sketch -->          not compiled: it leaves parts out

Needs pandoc, and for the examples what tools/texcast -H needs. Part of TeXCast. LPPL 1.3c or
later (see LICENSE).
"""
import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from html import escape, unescape
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
HERE = Path(__file__).resolve().parent
GITHUB = 'https://github.com/TonyXTYan/TeXCast'
# the pages, in order: file in the repository, page name, title in the side bar (None: a heading)
PAGES = [
    (None, None, 'Start'),
    ('docs/GETTING-STARTED.md', 'index', 'Getting started'),
    ('docs/SLIDES.md', 'slides', 'Slides and layout'),
    (None, None, 'Guides'),
    ('docs/ANIMATIONS.md', 'animations', 'Animations'),
    ('docs/FIGURES.md', 'figures', 'Moving and live figures'),
    ('docs/PRESENTING.md', 'presenting', 'Presenting'),
    ('docs/PAPERS.md', 'papers', 'Papers, theses and books'),
    ('docs/PLUGINS.md', 'plugins', 'Plugins'),
    ('plugins/chsh-game/README.md', 'chsh-game', 'The CHSH Game plugin'),
    (None, None, 'Look up'),
    ('docs/COMMANDS.md', 'commands', 'All commands'),
    ('docs/BUILDING.md', 'building', 'Building and options'),
    ('docs/COMPATIBILITY.md', 'compatibility', 'Journal and thesis classes'),
    ('docs/BROWSER-CHECK.md', 'browser-check', 'Browser check'),
    (None, 'examples', 'Examples'),
    ('docs/CREDITS.md', 'credits', 'Credits'),
]
GUIDES = {md: name for md, name, _ in PAGES if md}
PROJECT = [('CHANGELOG.md', 'Changes'), ('ROADMAP.md', 'Roadmap'), ('docs/DECISIONS.md', 'Design decisions'),
           ('CONTRIBUTING.md', 'Contributing')]

FENCE = re.compile(r'^(?:<!-- *(live|preamble|sketch|file: *([\w./-]+)) *-->\n)?```(\w+)\n(.*?)^```$', re.M | re.S)


# ---------------------------------------------------------------- the guides' examples
def blocks(md):
    """The code blocks of a guide: (position after the block, mark, file name, language, code)."""
    return [(m.end(), (m[1] or '').split(':')[0], m[2], m[3], m[4]) for m in FENCE.finditer(md)]


def document(code, preamble):
    """A whole document for a block of a guide."""
    if '\\documentclass' in code:
        return code
    if preamble:
        body = '\\begin{tcslide}{A slide}\\Put{Text}\\end{tcslide}'
    elif '\\begin{tcslide}' in code:
        code, body = '', code
    else:
        code, body = '', '\\begin{tcslide}[steps=auto,layout=full]{}\n' + code + '\\end{tcslide}'
    load = '' if '{texcast}' in code else '\\usepackage[short]{texcast}\n'
    return ('\\documentclass[aspectratio=169]{beamer}\n' + load + code
            + '\\begin{document}\n' + body + '\n\\end{document}\n')


def examples(md, name, work):
    """Write a guide's examples and the files they use to WORK/NAME/. Returns (id, live) for each."""
    folder = work / name
    folder.mkdir(parents=True)
    jobs = []
    for _, mark, file, lang, code in blocks(md):
        if mark == 'file':
            (folder / file).parent.mkdir(parents=True, exist_ok=True)
            (folder / file).write_text(code, encoding='utf-8')
        elif lang == 'latex' and mark != 'sketch':
            job = f'{name}-{len(jobs) + 1}'
            (folder / f'{job}.tex').write_text(document(code, mark == 'preamble'), encoding='utf-8')
            jobs.append((job, mark == 'live'))
    return jobs


def build(tex, out):
    """Compile one example, with its HTML. Returns what went wrong, or None."""
    run = subprocess.run(['sh', str(ROOT / 'tools/texcast'), '-m', 'all', '-H', '-S', '-e', 'pdflatex', '-C', 'none',
                          '-o', str(out), str(tex)], capture_output=True, text=True)
    return f'{tex.name}:\n{run.stdout}{run.stderr}' if run.returncode else None


# ---------------------------------------------------------------- Markdown to a page
def pandoc(md):
    html = subprocess.run(['pandoc', '-f', 'gfm-tex_math_dollars', '-t', 'html', '--wrap=none'],
                          input=md, capture_output=True, text=True, check=True).stdout
    # pandoc links every line of code to itself; the pages do not need that
    html = re.sub(r'<a href="#cb\d+-\d+"[^>]*></a>', '', html)
    html = re.sub(r'<span id="cb\d+-\d+">', '<span>', html)
    html = re.sub(r' id="cb\d+"', '', html)
    html = re.sub(r'<table[ >].*?</table>', r'<div class="table">\g<0></div>', html, flags=re.S)
    return html


def text(html):
    """The words of a page, without the buttons under a deck."""
    html = re.sub(r'<figcaption.*?</figcaption>', '', html, flags=re.S)
    return re.sub(r'\s+', ' ', unescape(re.sub(r'<[^>]+>', '', html))).strip()


def live(job):
    """The result of an example: a still of each step, and the deck itself once it is asked for."""
    return (f'\n\n<figure class="live" data-deck="examples/{job}.html"><div class="screen">'
            f'<a href="examples/{job}.html"><img src="examples/{job}.png" alt="The example above, as built" loading="lazy"></a></div>'
            f'<figcaption class="bar"><button type="button" class="back" hidden>Back</button>'
            f'<button type="button" class="next" hidden>Run</button> <span class="step"></span>'
            f'<span class="files"><a href="examples/{job}.html">HTML</a> <a href="examples/{job}.pdf">PDF</a></span>'
            f'</figcaption></figure>\n\n')


class Links:
    """Where a link in a guide goes on the site; collects the ones that lead nowhere."""

    def __init__(self, decks):
        self.decks, self.anchors, self.used, self.bad = decks, {}, [], []

    def fix(self, md, html):
        def one(m):
            return f'{m[1]}="{escape(self.target(md, unescape(m[2])))}"'
        return re.sub(r'(?<=[ \n])(href|src)="([^"]*)"', one, html)

    def target(self, md, href):
        if re.match(r'[a-z]+:', href) or href.startswith('examples/'):   # the web, or an example of the page
            return href
        path, _, frag = href.partition('#')
        file = os.path.relpath((ROOT / md).parent / path, ROOT) if path else md
        if file in GUIDES:
            self.used.append((md, href, GUIDES[file], frag))
            return (GUIDES[file] + '.html' if path else '') + ('#' + frag if frag else '')
        for deck, tex in self.decks.items():      # an example deck: its place on the Examples page
            if file in (tex, os.path.dirname(tex)):
                return f'examples.html#{deck}'
        if not (ROOT / file).exists():
            self.bad.append(f'{md}: {href} (no such file)')
        kind = 'tree' if (ROOT / file).is_dir() else 'blob'
        return f'{GITHUB}/{kind}/main/{file}' + ('#' + frag if frag else '')

    def check(self):
        return self.bad + [f'{md}: {href} (no such heading)' for md, href, page, frag in self.used
                           if frag and frag not in self.anchors[page]]


def sections(html):
    """[(level, id, heading, text)]: a page's headings, each with the text up to the next one."""
    parts = re.split(r'<h([1-4]) id="([^"]*)">(.*?)</h\1>', html, flags=re.S)
    return [(int(parts[i]), parts[i + 1], text(parts[i + 2]), text(parts[i + 3])) for i in range(1, len(parts), 4)]


# ---------------------------------------------------------------- the Examples page
def deck_sources():
    """{name: path of its .tex} for every document and deck the gallery builds (editions.sh)."""
    lines = (HERE / 'editions.sh').read_text(encoding='utf-8')
    return dict(re.findall(r'^(\w[\w-]*) +(examples/\S+\.tex)', lines, re.M))


def examples_page(site, decks):
    catalog = json.loads((ROOT / 'docs/gallery/catalog.json').read_text(encoding='utf-8'))
    out = ['# Examples\n\nEvery deck and document here is built from its source in '
           f'[`examples/`]({GITHUB}/tree/main/examples) each time this site is. Step through a deck and read the '
           'LaTeX it is made from.\n\n## Slide decks\n']
    for e in catalog:
        if e['kind'] != 'Slides':
            continue
        out.append(f'### {e["title"]} {{#{e["id"]}}}\n\n{e["hint"]}\n\n<div class="pair">\n'
                   f'<figure class="live" data-deck="../{e["path"]}.html"><div class="screen"><a href="../{e["path"]}.html">'
                   f'<img src="../{e["path"]}-p1.jpg" alt="The first slide" loading="lazy"></a></div>'
                   '<figcaption class="bar"><button type="button" class="back" hidden>Back</button>'
                   '<button type="button" class="next" hidden>Run</button> <span class="step"></span>'
                   f'<span class="files"><a href="../{e["path"]}.html">HTML</a> <a href="../{e["path"]}.pdf">PDF</a> '
                   f'<a href="../{e["path"]}-handout.pdf">Handout</a></span></figcaption></figure>\n')
        stored = site / 'examples' / f'{e["id"]}.json'
        files = json.loads(stored.read_text(encoding='utf-8')) if stored.exists() else {
            Path(decks[e['id']]).name: (ROOT / decks[e['id']]).read_text(encoding='utf-8')}
        out.append('<div class="sources">\n')
        lang = {'.tex': 'latex', '.js': 'javascript', '.json': 'json', '.html': 'html', '.sty': 'latex', '.css': 'css'}
        for i, (name, source) in enumerate(files.items()):
            out.append(f'<details{"" if i else " open"}><summary><code>{escape(name)}</code></summary>\n\n'
                       f'````{lang.get(Path(name).suffix, "text")}\n{source.rstrip()}\n````\n\n</details>\n')
        out.append('</div></div>\n')
    out.append('## Papers, theses and books\n\nEach is a web edition with its PDF beside it.\n')
    for e in catalog:
        if e['kind'] == 'Documents' and e['id'] in decks:
            out.append(f'- **{e["title"]}** ({e["info"]}): [read it](../{e["path"]}.html), [PDF](../{e["path"]}.pdf), '
                       f'[source](../source/{e["id"]}.html). {e["hint"]}')
    out.append('\nA longer example, special relativity from lessons to a talk, is in '
               '[a repository of its own](https://github.com/TonyXTYan/demo_TeXCast_SRKit).\n')
    return '\n'.join(out)


# ---------------------------------------------------------------- the site
def page_html(name, title, body, heads, md, version, sha):
    nav = []
    for _, page, label in PAGES:
        if not page:
            nav.append(f'<h2>{label}</h2>')
            continue
        here = page == name
        nav.append(f'<a href="{page}.html"{" aria-current=page" if here else ""}>{label}</a>')
        subs = [(i, t) for lv, i, t, _ in heads if lv == 2] if here else []
        if subs:
            nav.append('<ul>' + ''.join(f'<li><a href="#{i}">{escape(t)}</a></li>' for i, t in subs) + '</ul>')
    nav.append('<h2>Project</h2>' + ''.join(f'<a href="{GITHUB}/blob/main/{f}">{t}</a>' for f, t in PROJECT))
    order = [(p, t) for _, p, t in PAGES if p]
    at = [p for p, _ in order].index(name)
    turn = ''
    if at:
        turn += f'<a rel="prev" href="{order[at - 1][0]}.html">← {order[at - 1][1]}</a>'
    if at + 1 < len(order):
        turn += f'<a rel="next" href="{order[at + 1][0]}.html">{order[at + 1][1]} →</a>'
    edit = f'<a href="{GITHUB}/blob/main/{md}">This page on GitHub</a> · ' if md else ''
    page = (HERE / 'docs.html').read_text(encoding='utf-8')
    for key, value in {'title': escape(title), 'nav': '\n'.join(nav), 'turn': turn, 'edit': edit, 'version': version,
                       'sha': sha, 'github': GITHUB, 'wide': ' class="wide"' if name == 'examples' else '', 'body': body}.items():
        page = page.replace('{{' + key + '}}', value)
    return page


def install(site, compile_examples=True):
    if not shutil.which('pandoc'):
        sys.exit('docs: pandoc is missing (apt-get install pandoc); an older branch needs main merged in, whose workflows install it')
    doc = site / 'doc'
    shutil.rmtree(doc, ignore_errors=True)
    (doc / 'examples').mkdir(parents=True)
    version = re.search(r'\\def\\texcast@version\{(.*?)\}', (ROOT / 'tex/texcast.sty').read_text(encoding='utf-8'))[1]
    sha = subprocess.run(['git', '-C', str(ROOT), 'rev-parse', '--short', 'HEAD'], capture_output=True, text=True).stdout.strip()
    decks = deck_sources()
    links = Links(decks)
    sources = {md: (ROOT / md).read_text(encoding='utf-8') for md in GUIDES}
    with tempfile.TemporaryDirectory() as tmp:
        work = Path(tmp)
        jobs = {md: examples(src, GUIDES[md], work) for md, src in sources.items()}
        shots = set()
        if compile_examples:
            examples((ROOT / 'README.md').read_text(encoding='utf-8'), 'README', work)
            tests = sorted(work.glob('*/*.tex'))
            tests = [t for t in tests if t.stem.rpartition('-')[0] == t.parent.name]
            with ThreadPoolExecutor(os.cpu_count()) as pool:
                wrong = [w for w in pool.map(lambda t: build(t, work / 'out' / t.stem), tests) if w]
            if wrong:
                sys.exit('docs: examples that do not build\n\n' + '\n'.join(wrong))
            print(f'docs: {len(tests)} examples in the guides build')
            for job in [j for page in jobs.values() for j, shown in page if shown]:
                out = work / 'out' / job
                for f in (f'{job}.html', f'{job}.pdf'):
                    shutil.copy(out / f, doc / 'examples' / f)
                subprocess.run(['pdftoppm', '-r', '120', '-png', out / f'{job}.pdf', out / 'shot'], check=True)
                pages = sorted(out.glob('shot-*.png'))
                shutil.copy(pages[-1], doc / 'examples' / f'{job}.png')
                shots.add(job)
        built = {}
        for md, name, title in PAGES:
            if not name:
                continue
            if md:
                src, names = sources[md], iter(jobs[md])
                out, last = [], 0
                for end, mark, _, lang, _ in blocks(src):
                    if lang == 'latex' and mark not in ('sketch', 'file'):
                        job, shown = next(names)
                        if job in shots:
                            out.append(src[last:end] + live(job))
                            last = end
                body = links.fix(md, pandoc(''.join(out) + src[last:]))
            else:
                body = pandoc_attributes(examples_page(site, decks))
            top, h2, rest = body.partition('<h2')
            body = re.sub(r'<ul>(?=\s*<li><a href="#)', '<ul class="toc">', top, count=1) + h2 + rest
            built[name] = (md, title, body, sections(body))
            links.anchors[name] = set(re.findall(r' id="([^"]+)"', body))
    if links.check():
        sys.exit('docs: links that lead nowhere\n  ' + '\n  '.join(links.check()))
    index = []
    for name, (md, title, body, heads) in built.items():
        (doc / f'{name}.html').write_text(page_html(name, title, body, heads, md, version, sha), encoding='utf-8')
        index += [[name, title, i if lv > 1 else '', head, words] for lv, i, head, words in heads]
    (doc / 'search.json').write_text(json.dumps(index, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    for f in ('docs.css', 'docs.js'):
        shutil.copy(HERE / f, doc / f)
    print(f'docs: {len(built)} pages, {len(index)} sections to search, {len(shots)} live examples')


def pandoc_attributes(md):
    """The Examples page gives its headings the names of the decks ({#deck}), which GitHub's Markdown cannot."""
    return re.sub(r'(<h3 id=")[^"]*(">.*?) \{#([\w-]+)\}(</h3>)', r'\1\3\2\4', pandoc(md))


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument('site', type=Path)
    p.add_argument('--no-build', action='store_true')
    a = p.parse_args()
    install(a.site.resolve(), not a.no_build)
