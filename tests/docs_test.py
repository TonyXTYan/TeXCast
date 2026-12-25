#!/usr/bin/env python3
"""Tests for the documentation: nothing public is missing from the guides, and nothing in them is gone.

    python3 -I tests/docs_test.py           # the command list, build options, keys and address options (quick)
    python3 -I tests/docs_test.py --site    # also build the pages, with every example in the guides

docs/COMMANDS.md is compared with the code: every public command (\\tc.., \\TeXCast..), every
option of each command, and every short name. docs/BUILDING.md has every option of
tools/texcast, and docs/PRESENTING.md every address option of the player.
Part of TeXCast. LPPL 1.3c or later (see LICENSE).
"""
import re
import subprocess
import sys
import tempfile
from pathlib import Path

root = Path(__file__).resolve().parents[1]
fail = 0


def check(name, missing):
    global fail
    missing = sorted(missing)
    print(f'FAIL  {name}: {", ".join(missing)}' if missing else f'ok    {name}')
    fail |= bool(missing)


code = '\n'.join(re.sub(r'(?m)(?<!\\)%.*$', '', f.read_text(encoding='utf-8')) for f in sorted((root / 'tex').glob('*.*')))
commands_md = (root / 'docs/COMMANDS.md').read_text(encoding='utf-8')
building_md = (root / 'docs/BUILDING.md').read_text(encoding='utf-8')
presenting_md = (root / 'docs/PRESENTING.md').read_text(encoding='utf-8')
ticks = set(re.findall(r'`([^`\n]+)`', commands_md))
named = {c for t in ticks for c in re.findall(r'\\(?:tc|TeXCast)[A-Za-z]+', t)}
section = {m[1]: m[2] for m in re.finditer(r'^###? `?\\?([^`\n]+)`?\n(.*?)(?=^##|\Z)', commands_md, re.M | re.S)}

# commands: defined in the package, and listed
defined = set(re.findall(r'\\(?:NewDocumentCommand|newcommand|providecommand|def)\s*\{?(\\(?:tc|TeXCast)[A-Za-z]+)', code))
environments = set(re.findall(r'\\NewDocumentEnvironment\{(tc\w+)\}', code))
check('every command is in the list', defined - named - {'\\TeXCastComponentDir'})
check('every environment is in the list', environments - set(section))
plugin = (root / 'plugins/chsh-game/texcast-plugin-chsh-game.sty').read_text(encoding='utf-8')
outside = set(re.findall(r'\\tcChsh\w+', plugin)) | {'\\TeXCastMode', '\\TeXCastOnly', '\\TeXCastSamples', '\\TeXCastComponentDir'}
check('every command in the list exists', named - defined - outside)

# short names: in the table, and in the command's own section
short = dict(re.findall(r'\\texcast@addshort(\\[A-Za-z]+)(\\tc[A-Za-z]+)', code))
rows = dict((a, b) for a, b in re.findall(r'`(\\[A-Z][A-Za-z]*)` \| `(\\tc[A-Za-z]+)`', commands_md))
check('the short names match the code', {f'{a}={b}' for a, b in short.items() ^ rows.items()})
check("each short name is in its command's section", {a for a, b in short.items() if f'`{a}`' not in section.get(b[1:], '')})

# options: those that a command's keys define are in its section
families = {'slide': 'tcslide', 'put': 'tcPut', 'anim': 'tcAnim', 'note': 'tcNote', 'caption': 'tcCaption',
            'captions': 'tcSetCaptions', 'component': 'tcComponent', 'label': 'tcLabel', 'control': 'tcControl',
            'frames': 'tcFrames', 'embed': 'tcEmbed', 'plugin': 'tcPlugin', 'play': 'tcPlay', 'decimal': 'tcDecimal'}
other = {'tweenkey', 'cparam', 'ctype', 'pluginoptions'}   # key steps and the user's own names
keys = {}
for m in re.finditer(r'\\pgfkeys\{/texcast/(\w+)/', code):
    depth, i = 0, code.index('{', m.start())
    for i in range(i, len(code)):
        depth += {'{': 1, '}': -1}.get(code[i], 0) if code[i - 1] != '\\' else 0
        if not depth:
            break
    body = code[m.start():i]
    while re.search(r'\{[^{}]*\}', body[10:]):      # drop the keys' own code
        body = body[:10] + re.sub(r'\{[^{}]*\}', '', body[10:])
    keys.setdefault(m[1], set()).update(re.findall(r'(?:^|,|\.cd,)\s*([a-z][a-z _-]*)/\.(?:store in|code|is choice)', body))
check('every group of options is known to this test', set(keys) - set(families) - other)
for family, command in families.items():
    listed = section.get(command, '')
    here = {k for k in keys[family] if '_' not in k}
    check(f'\\{command}: its {len(here)} options are listed' if command != 'tcslide' else f'tcslide: its {len(here)} options are listed',
          {k for k in here if not re.search(r'[`,\[ ]' + re.escape(k) + r'(?:=|`)', listed)})
options = re.search(r'\\DeclareKeys\[texcast\]\{(.*?)\n\}', code, re.S)[1]
check('the package options are listed', {k for k in re.findall(r'^\s*([\w-]+)\.(?:store|if)', options, re.M)
                                        if not re.search(f'`{k}(=|`)', commands_md)})

# the build script and the player's address options
script = (root / 'tools/texcast').read_text(encoding='utf-8')
flags = set(re.search(r'getopts (\S+)', script)[1].replace(':', ''))
check('the options of tools/texcast are listed', {'-' + f for f in flags if not re.search(rf'^\| `-{f}[ `]', building_md, re.M)})
check('the options listed exist', {'-' + f for f in re.findall(r'^\| `-(\w)', building_md, re.M)} - {'-' + f for f in flags})
check("the build script's variables are listed", {v for v in re.findall(r'TEXCAST_\w+', script) if f'`{v}`' not in building_md})
player = ''.join((root / 'tools/html' / f).read_text(encoding='utf-8') for f in ('player.js', 'present.js', 'theme.js', 'motion.js', 'guide.js'))
asked = set(re.findall(r"(?:Q|params|searchParams)\.(?:get|has)\('(\w+)'\)", player)) - {'presenter', 'mirror'}   # its own windows
check('the address options are listed', {q for q in asked if f'`?{q}' not in presenting_md})

# the guides' JavaScript and JSON (their LaTeX is compiled when the pages are built)
wrong = set()
with tempfile.TemporaryDirectory() as tmp:
    for md in [*(root / 'docs').glob('*.md'), root / 'README.md']:
        for i, (lang, block) in enumerate(re.findall(r'^```(js|json)\n(.*?)^```$', md.read_text(encoding='utf-8'), re.M | re.S), 1):
            f = Path(tmp) / f'block.{lang}'
            f.write_text(block, encoding='utf-8')
            test = ['node', '--check', str(f)] if lang == 'js' else ['node', '-e', f'JSON.parse(require("fs").readFileSync({str(f)!r}))']
            if subprocess.run(test, capture_output=True).returncode:
                wrong.add(f'{md.name}, {lang} block {i}')
check("the guides' scripts and JSON can be read", wrong)

if '--site' in sys.argv:
    sys.dont_write_bytecode = True
    sys.path.insert(0, str(root / 'tools' / 'pages'))
    import docs
    with tempfile.TemporaryDirectory() as tmp:
        docs.install(Path(tmp))
sys.exit(fail)
