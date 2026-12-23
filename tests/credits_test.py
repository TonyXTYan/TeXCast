#!/usr/bin/env python3
"""Tests for the credits: whatever TeXCast takes from someone else is named, and its notice is there.

    python3 -I tests/credits_test.py                # the repository (quick)
    python3 -I tests/credits_test.py --site DIR     # also a built site (tools/pages/gallery.py DIR); needs pdffonts

It reads the code for the LaTeX packages it loads, the workflows for the programs they install, and the
repository for pictures, PDFs, fonts and copyright lines. Each must have a name in docs/CREDITS.md or be known
here as our own. In a built site it looks at the fonts inside the PDFs, at the notices in the decks, and for
anything a page fetches from another address. When it fails, see "Other people's work" in CONTRIBUTING.md.
Part of TeXCast. LPPL 1.3c or later (see LICENSE).
"""
import re
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

root = Path(__file__).resolve().parents[1]
fail = 0


def check(name, missing):
    global fail
    missing = sorted(missing)
    print(f'FAIL  {name}: {", ".join(missing)}' if missing else f'ok    {name}')
    fail |= bool(missing)


def read(p):
    return (root / p).read_text(encoding='utf-8')


credits, notices = read('docs/CREDITS.md'), read('THIRD-PARTY-NOTICES.txt')
files = subprocess.run(['git', '-C', str(root), 'ls-files', '-z', '--cached', '--others', '--exclude-standard'],
                       check=True, capture_output=True, text=True).stdout.split('\0')
site = Path(sys.argv[sys.argv.index('--site') + 1]).resolve() if '--site' in sys.argv else None
files = [f for f in files if f and (root / f).is_file() and not (site and site in (root / f).resolve().parents)]


def named(word):
    return re.search(r'(?<![\w-])' + re.escape(word) + r'(?![\w-])', credits, re.I)


# LaTeX: every class and package that the package, its plugins, the examples and the tests load
PART_OF = {   # package: the name it is credited under
    'amssymb': 'Computer Modern', 'fontenc': 'LaTeX', 'article': 'LaTeX', 'book': 'LaTeX', 'lmodern': 'Latin Modern'}
load = re.compile(r'\\(?:RequirePackage|usepackage|documentclass|LoadClass)\s*(?:\[[^\]]*\])?\s*\{([^}]*)\}')
packages = {}
for f in files:
    if f.endswith(('.tex', '.sty', '.cls', '.lvt', '.rhai', '.ltxml')) and not f.startswith('docs/gallery/'):
        for m in load.finditer(re.sub(r'(?m)(?<!\\)%.*$', '', read(f))):
            for name in re.split(r'[\s,]+', m[1].strip()):
                if name and not name.startswith('texcast') and '#' not in name and '\\' not in name:
                    packages.setdefault(name, f)
check('every LaTeX class and package has a credit',
      {f'{p} ({f})' for p, f in packages.items() if not named(PART_OF.get(p, p))})

# programs: what the workflows install or fetch
TOOLS = {'texlive': 'TeX Live', 'tex-gyre': 'TeX Gyre', 'latexmk': 'latexmk', 'poppler-utils': 'Poppler', 'librsvg2-bin': 'librsvg',
         'python3-pypdf': 'pypdf', 'latexml': 'LaTeXML', 'pandoc': 'Pandoc', 'imagemagick': 'ImageMagick', 'ffmpeg': 'FFmpeg', 'zbar-tools': 'ZBar',
         'playwright': 'Playwright', 'playwright-core': 'Playwright', 'actions': 'GitHub Actions'}
workflows = '\n'.join(read(f).replace('\\\n', ' ') for f in files if f.startswith('.github/workflows/'))
tools = set()
for m in re.finditer(r'apt-get install([^\n|&>]*)', workflows):
    tools |= {re.sub(r'^texlive-.*', 'texlive', w) for w in m[1].split() if not w.startswith('-')}
for m in re.finditer(r'npm (?:install|i|ci)\b([^\n|&>]*)', workflows):
    tools |= {re.sub(r'(?<=.)@.*', '', w) for w in m[1].split() if not w.startswith('-')}
tools |= {m[1] for m in re.finditer(r'uses: +([\w-]+)/', workflows)}
check('every program the workflows install has a credit', {t for t in tools if t not in TOOLS or not named(TOOLS[t])})
fetched = {m[1] for f in files if f.startswith(('.github/', 'tools/')) and f.endswith(('.yml', '.sh'))
           for m in re.finditer(r'github\.com/([\w.-]+/[\w.-]+)', read(f)) if not m[1].startswith('TonyXTYan/')}
check('every repository the build fetches has a credit', {r for r in fetched if r.removesuffix('.git').lower() not in credits.lower()})

# pictures, PDFs, fonts and media in the repository: whose they are ('own', or words that CREDITS.md must have)
MEDIA = [(r'docs/gallery/examples/manual/', 'Federico Marotta'), (r'docs/gallery/thumbs/manual\.jpg', 'Bushra Feroz'),
         (r'docs/gallery/examples/relativity\.pdf|docs/gallery/assets/sr-(light|showcase)\.jpg|docs/gallery/thumbs/relativity\.jpg',
          'demo_TeXCast_SRKit'),
         (r'docs/demo\.gif', 'own'),
         (r'docs/gallery/thumbs/(kaobook|journal|article)(-figures)?\.jpg', 'own'),
         (r'docs/gallery/thumbs/(thesis(-koma|-memoir|-classicthesis)?|backdrop|deck|demo|media|morph|tween)\.jpg', 'own')]
unknown = set()
for f in files:
    if re.search(r'\.(png|jpe?g|gif|webp|avif|svg|ico|pdf|e?ps|ttf|otf|woff2?|pf[ab]|mp[34]|m4a|wav|ogg|webm|mov|zip|gz|wasm|csv|bib)$', f, re.I):
        whose = next((w for pattern, w in MEDIA if re.match(pattern, f)), None)
        if whose is None or (whose != 'own' and whose not in credits):
            unknown.add(f)
check('every picture, PDF and font is known as our own or has a credit', unknown)

# code: ours says so at its head; a file that does not is somebody else's until it is credited by name
unmarked = {f for f in files if f.endswith(('.py', '.js', '.mjs', '.css', '.sty', '.sh', '.ltxml', '.rhai', '.cls'))
            and 'TeXCast' not in read(f)[:2500]}
OWN = {'docs/gallery/index.js', 'docs/gallery/tools.js', 'docs/gallery/style.css'}   # written for the gallery, with no header
check('every code file is marked as part of TeXCast, or credited', {f for f in unmarked - OWN if Path(f).name not in credits})
OURS = re.compile(r'TonyXTYan|TeXCast', re.I)
texts = {f: read(f) for f in files if not f.startswith('docs/gallery/examples/')
         and f.endswith(('.py', '.js', '.mjs', '.css', '.sty', '.tex', '.sh', '.ltxml', '.rhai', '.html', '.lua')) and f != 'tests/credits_test.py'}
holders = {}
for f, s in texts.items():
    for m in re.finditer(r'copyright (?:\(c\)|©) *([0-9, -]*[0-9]),? *(?:the )?([^\n.]*)', s, re.I):
        if not OURS.search(m[2]):
            holders[re.split(r' and copyright|, all rights', m[2])[0].strip()] = f
check('every copyright holder named in the code has a notice', {f'{h} ({f})' for h, f in holders.items() if h not in notices})

# adapted code keeps its notice, which the player copies into every deck that uses it
MIT = ('Permission is hereby granted, free of charge', 'THE SOFTWARE IS PROVIDED "AS IS"')
NOTICE = ('3Blue1Brown LLC', 'Manim Community', 'Robert Penner') + MIT
squash = lambda s: ' '.join(s.split())   # noqa: E731
check("play.js has the notices of Manim and of Robert Penner's equations", {w for w in NOTICE if w not in squash(read('tools/html/play.js'))})
check('THIRD-PARTY-NOTICES.txt has them too', {w for w in NOTICE + ('Bushra Feroz', 'CC BY-SA 4.0', 'Federico Marotta') if w not in squash(notices)})
check('the front page, the README and the manual page lead to the credits',
      {p for p, w in {'docs/site-index.html': 'doc/credits.html', 'README.md': 'docs/CREDITS.md',
                      'docs/gallery/examples/manual/main.html': 'doc/credits.html'}.items() if w not in read(p)})
manual = read('docs/gallery/examples/manual/main.html')
check('the manual page names its author, its photographer and their licences',
      {w for w in ('Federico Marotta (<a href="https://creativecommons.org/publicdomain/zero/1.0/"', 'Bushra Feroz, <a href="https://creativecommons.org/licenses/by-sa/4.0/"')
       if w not in manual})

if site:
    pages = {str(p.relative_to(site)): p.read_text(encoding='utf-8') for p in sorted(site.rglob('*.html'))}
    check('the site has the notices', set() if (site / 'assets/THIRD-PARTY-NOTICES.txt').is_file() else {'assets/THIRD-PARTY-NOTICES.txt'})
    decks = {p: s for p, s in pages.items() if 'TeXCastPlay' in s and 'function waveOf' in s}
    check(f'every page that carries play.js has its notices ({len(decks)} pages)',
          {p for p, s in decks.items() if any(w not in squash(s) for w in NOTICE)} or (set() if decks else {'no page has it'}))
    # what a page loads by itself from another address: scripts, styles, fonts, pictures, frames
    LOADS = re.compile(r'<(?:script|img|iframe|source|audio|video|embed)\b[^>]*?\ssrc="(https?:)?//([^/"]+)|<link\b(?=[^>]*rel="?(?:stylesheet|preload|icon|modulepreload))[^>]*?href="(?:https?:)?//([^/"]+)'
                       r'|@import\s+(?:url\()?["\']?(?:https?:)?//([^/"\')]+)|url\(["\']?(?:https?:)?//([^/"\')]+)|\bimport\s*\(?["\']https?://([^/"\']+)')
    check('no page loads anything from another site',
          {f'{p} ({next(g for g in m.groups()[1:] if g)})' for p, s in pages.items() for m in LOADS.finditer(re.sub(r'<pre\b.*?</pre>', '', s, flags=re.S))})
    # the fonts inside the PDFs
    FONTS = [(r'LM[A-Z]|LatinModern', 'Latin Modern'), (r'TeXGyre|TeXGyrePagellaX', 'TeX Gyre'), (r'(CM|MS[AB]M|EU[FRSX]|LINE|LCIRCLE)\w*\d', 'Computer Modern'),
             (r'SF[A-Z]{2}\d', 'Computer Modern'), (r'NewPX|px|tx|NewTX|ntx', 'New PX'), (r'Bera', 'Bera'), (r'Boondox', 'Boondox'), (r'Liberation', 'Liberation Sans'),
             (r'DejaVu', 'DejaVu Sans'), (r'Noto', 'Noto Sans'), (r'Inter', 'Inter'), (r'(URW|TeX)Palladio', 'URW Palladio'), (r'PazoMath', 'Pazo Math'),
             (r'F\d+$', 'Computer Modern')]   # F42: a bitmap font that TeX made from Computer Modern's source
    pdfs = sorted(site.rglob('*.pdf'))

    def fonts(pdf):
        out = subprocess.run(['pdffonts', str(pdf)], check=True, capture_output=True, text=True).stdout.splitlines()[2:]
        return {re.sub(r'^[A-Z]{6}\+', '', line.split()[0]): str(pdf.relative_to(site)) for line in out if line.strip()}
    with ThreadPoolExecutor() as pool:
        used = {k: v for d in pool.map(fonts, pdfs) for k, v in d.items()}
    lost = {f'{n} ({f})' for n, f in used.items() if not any(re.match(p, n) and w in credits for p, w in FONTS)}
    check(f'every font in the {len(pdfs)} PDFs has a credit', lost)

sys.exit(fail)
