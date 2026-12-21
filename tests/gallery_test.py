#!/usr/bin/env python3
"""Tests for the Pages gallery installer (tools/pages/gallery.py): pages stay light and titled.

    python3 -I tests/gallery_test.py           # unit tests
    python3 -I tests/gallery_test.py --site    # also install the whole gallery into a temporary folder (needs pdftoppm)

Part of TeXCast. LPPL 1.3c or later (see LICENSE).
"""
import base64
import re
import sys
import tempfile
from pathlib import Path

root = Path(__file__).resolve().parents[1]
sys.dont_write_bytecode = True
sys.path.insert(0, str(root / 'tools' / 'pages'))
import gallery  # noqa: E402

fail = 0


def check(name, cond):
    global fail
    print(('ok    ' if cond else 'FAIL  ') + name)
    fail |= not cond


with tempfile.TemporaryDirectory() as tmp:
    d = Path(tmp)
    pdf = base64.b64encode(b'%PDF-1.7 made up').decode()
    (d / 'book.pdf').write_bytes(b'%PDF-1.7 made up')
    (d / 'book.html').write_text(f'<title>book</title><a download="book.pdf" href="data:application/pdf;base64,{pdf}">PDF</a>')
    changed = gallery.tidy(d / 'book.html', 'A book & more')
    page = (d / 'book.html').read_text()
    check('embedded PDF becomes a link to the PDF beside the page', 'href="book.pdf"' in page and 'data:application/pdf' not in page)
    check('page titled with its file name takes the catalogue title', '<title>A book &amp; more</title>' in page)
    check('tidy reports both changes', changed == ['pdf link', 'title'])
    check('tidy is idempotent', gallery.tidy(d / 'book.html', 'A book & more') == [])

    (d / 'paper.html').write_text(f'<title>Real title</title><a href="data:application/pdf;base64,{pdf}">PDF</a>')
    gallery.tidy(d / 'paper.html', 'Catalogue')
    page = (d / 'paper.html').read_text()
    check('without a PDF beside it, the embedded PDF stays', 'data:application/pdf' in page)
    check('a page with its own title keeps it', '<title>Real title</title>' in page)

if '--site' in sys.argv:
    with tempfile.TemporaryDirectory() as tmp:
        site = Path(tmp)
        gallery.install(site)
        pages = sorted(site.rglob('*.html'))
        heavy = [str(p.relative_to(site)) for p in pages if gallery.EMBEDDED_PDF.search(p.read_text(encoding='utf-8'))]
        check('no installed page embeds its PDF', not heavy)
        stems = [str(p.relative_to(site)) for p in pages if p.parent.name == 'examples'
                 and re.search(r'<title>\s*' + re.escape(p.stem) + r'\s*</title>', p.read_text(encoding='utf-8'))]
        check('no example page is titled with its file name', not stems)
        size = (site / 'examples' / 'relativity.html').stat().st_size
        check(f'the textbook page is under 1.5 MB ({size // 1000} kB)', size < 1_500_000)

sys.exit(fail)
