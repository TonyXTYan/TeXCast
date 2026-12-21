"""Install the rendered gallery and generate its print views and source downloads."""
# Part of TeXCast. LPPL 1.3c or later (see LICENSE).
import json
import re
import shutil
import subprocess
import sys
from html import escape
from pathlib import Path


def render(pdf, scale):
    """Render all print pages, keeping filenames independent of zero padding."""
    subprocess.run(['pdftoppm', '-scale-to', str(scale), '-jpeg', '-jpegopt', 'quality=86',
                    pdf, pdf.with_suffix('')], check=True)
    pages = sorted(pdf.parent.glob(pdf.stem + '-[0-9]*.jpg'))
    for i, page in enumerate(pages, 1):
        page.rename(pdf.with_name(f'{pdf.stem}-p{i}.jpg'))
    return len(pages)


def source_page(root, key, title, stem):
    source = root / "source"
    files = json.loads((root / 'examples' / (key + '.json')).read_text())
    body = [f'''<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title} source — TeXCast</title>
<link href="../style.css" rel="stylesheet">
<main class="index"><a href="../" target="_top">TeXCast</a> / <a href="../{stem}.html" target="_top">{title}</a>
<h1>Source files</h1>''']
    if key == 'relativity':
        body.append('<p><a href="https://github.com/TonyXTYan/demo_TeXCast_SRKit/tree/main/textbook">Full textbook source and original SR Kit figures</a></p>')
    if key != 'manual':
        body.append(f'<p><a href="../{stem}.texcast.jsonl" download>Download TeXCast manifest</a></p>')
    for i,(name,txt) in enumerate(files.items()):
        path = f'{key}-{i}.txt'
        (source / path).write_text(txt)
        body.append(f'<details{" open" if not i else ""}><summary>{escape(name)}</summary>'
                    f'<a href="{path}" download="{escape(Path(name).name)}">Download file</a>'
                    f'<pre>{escape(txt)}</pre></details>')
    (source / (key+'.html')).write_text('\n'.join(body+['</main></html>']))


EMBEDDED_PDF = re.compile(r'href="data:application/pdf;base64,[A-Za-z0-9+/=]+"')


def tidy(page, title):
    """Make one installed page lighter and easier to find: a PDF download embedded in the page
    (data: address) becomes a link to the PDF beside it, which the site already serves, and a
    page titled only with its file name takes the catalogue's title. Returns what changed."""
    text = page.read_text(encoding='utf-8')
    changed = []
    pdf = page.with_suffix('.pdf')
    if pdf.exists() and EMBEDDED_PDF.search(text):
        text = EMBEDDED_PDF.sub(f'href="{pdf.name}"', text)
        changed.append('pdf link')
    m = re.search(r'<title>([^<]*)</title>', text)
    if m and m.group(1).strip() == page.stem:
        text = text[:m.start(1)] + escape(title) + text[m.end(1):]
        changed.append('title')
    if changed:
        page.write_text(text, encoding='utf-8')
    return changed


def install(root):
    gallery = Path(__file__).resolve().parents[2] / 'docs/gallery'
    shutil.copytree(gallery, root, dirs_exist_ok=True)
    (root / 'source').mkdir(exist_ok=True)
    for entry in json.loads((gallery / 'catalog.json').read_text()):
        stem = entry['path']
        tidy(root / (stem + '.html'), entry['title'])
        source_page(root, entry['id'], escape(entry['title']), stem)
        outputs = [('.pdf', 1700, entry['pages'])]
        if entry['kind'] == 'Slides':
            outputs.append(('-handout.pdf', 1600, entry['slides']))
        for suffix, scale, expected in outputs:
            pdf = root / (stem + suffix)
            count = render(pdf, scale)
            if count != expected:
                raise ValueError(f'{pdf}: expected {expected} pages, rendered {count}')


if __name__ == '__main__':
    install(Path(sys.argv[1]).resolve())
