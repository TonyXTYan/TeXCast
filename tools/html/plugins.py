"""TeXCast plugins for the HTML player: find them, check them, and put them in the page.
Part of TeXCast. Copyright (C) 2026 TonyXTYan and the TeXCast contributors.
Distributed under the LaTeX Project Public License 1.3c or later (see LICENSE).

steps2html.py imports this only for a deck that uses plugins (\\tcUsePlugin). A plugin is a
folder plugins/<name>/ with a plugin.json (docs/PLUGINS.md). It is looked for beside the deck,
then in the folders of TEXCAST_PLUGINS, then in TeXCast's own plugins/. Its scripts and styles
become one small document that the player (plugins.js) runs in a sandboxed frame with an origin of
its own. The document's content security policy allows the plugin's own scripts, by their
hashes, and a connection to the hosts that the deck's options name, and nothing else.
"""
import base64, hashlib, html, json, os, re
from urllib.parse import urlsplit

HERE = os.path.dirname(os.path.abspath(__file__))
API = 1
NAME = re.compile(r'^[a-z0-9][a-z0-9-]*$')
FIELDS = {'name', 'title', 'version', 'api', 'license', 'author', 'description', 'scripts', 'styles',
          'views', 'options', 'connect', 'start', 'keep'}
TYPES = {'string', 'number', 'boolean', 'choice', 'url'}


class PluginError(Exception):
    pass


def records(manifest):
    """The deck's plugins {name: {options, colors}} and their places {slide: [record]}."""
    used, views = {}, {}
    with open(manifest, encoding='utf-8') as f:
        for line in f:
            if line.startswith('{"plugin"'):
                rec = json.loads(line)
                used[rec['plugin']] = rec
            elif line.startswith('{"pluginview"'):
                rec = json.loads(line)
                views.setdefault(rec['slide'], []).append(rec)
    return used, views


def find(name, srcdir):
    if not NAME.match(name):
        raise PluginError(f'"{name}" is not a plugin name (lower-case letters, digits and -)')
    where = [os.path.join(srcdir, 'plugins')]
    where += [p for p in os.environ.get('TEXCAST_PLUGINS', '').split(os.pathsep) if p]
    where.append(os.path.join(HERE, '..', '..', 'plugins'))
    for d in where:
        if os.path.isfile(os.path.join(d, name, 'plugin.json')):
            return os.path.normpath(os.path.join(d, name))
    raise PluginError(f'no plugin "{name}": looked for {name}/plugin.json in ' + ', '.join(os.path.normpath(d) for d in where))


def load(name, srcdir):
    """A plugin's folder and its checked plugin.json."""
    folder = find(name, srcdir)

    def bad(what):
        raise PluginError(f'plugin {name}: {what} ({os.path.join(folder, "plugin.json")})')

    try:
        with open(os.path.join(folder, 'plugin.json'), encoding='utf-8') as f:
            spec = json.load(f)
    except ValueError as e:
        bad(f'plugin.json is not valid JSON: {e}')
    if not isinstance(spec, dict):
        bad('plugin.json is not an object')
    for k in spec:
        if k not in FIELDS:
            bad(f'unknown field "{k}"')
    if spec.get('name') != name:
        bad(f'its name is "{spec.get("name")}"')
    if spec.get('api') != API:
        bad(f'it asks for plugin interface {spec.get("api")}, and this TeXCast has {API}')
    if not spec.get('scripts'):
        bad('it lists no scripts')
    for f in list(spec['scripts']) + list(spec.get('styles', [])):
        path = os.path.realpath(os.path.join(folder, f))
        if not path.startswith(os.path.realpath(folder) + os.sep) or not os.path.isfile(path):
            bad(f'no file "{f}" in its folder')
    for k, o in spec.get('options', {}).items():
        if o.get('type', 'string') not in TYPES:
            bad(f'option {k} has the unknown type "{o.get("type")}"')
        if o.get('type') == 'choice' and not o.get('choices'):
            bad(f'option {k} lists no choices')
    for c in spec.get('connect', []):
        m = re.match(r'^\{(.+)\}$', c)
        if not m or spec.get('options', {}).get(m.group(1), {}).get('type') != 'url':
            bad(f'connect: "{c}" is not {{option}}, an option of type url')
    if spec.get('start', 'press') not in ('press', 'show'):
        bad('start is press or show')
    if spec.get('keep', 'deck') not in ('deck', 'slide'):
        bad('keep is deck or slide')
    return folder, spec


def origin(url):
    """The origins an http(s) address stands for: itself and its WebSocket twin."""
    try:
        u = urlsplit(url)
        host, port = u.hostname, u.port
    except ValueError:
        host = None
    if not host or u.scheme not in ('http', 'https') or u.username or u.password \
            or not re.match(r'^[A-Za-z0-9.-]+$|^[0-9a-fA-F:]+$', host):
        raise PluginError(f'"{url}" is not a plain http or https address')
    host = f'[{host}]' if ':' in host else host
    at = host + (f':{port}' if port else '')
    return [f'{u.scheme}://{at}', f'{"wss" if u.scheme == "https" else "ws"}://{at}']


def options(name, spec, given, whole):
    """The options given, checked and with their types. whole: the deck's own set, with the
    plugin's defaults and nothing required left out; otherwise only what one place changes."""
    known, out = spec.get('options', {}), {}
    if whole:
        out = {k: o['default'] for k, o in known.items() if 'default' in o}
    for k, v in given.items():
        if k not in known:
            raise PluginError(f'plugin {name} has no option "{k}" (it has: {", ".join(sorted(known)) or "none"})')
        t, v = known[k].get('type', 'string'), str(v).strip()
        if v == '':
            out.pop(k, None)
            continue
        if t == 'number':
            try:
                v = float(v)
            except ValueError:
                raise PluginError(f'plugin {name}: option {k} is a number, not "{v}"')
            v = int(v) if v == int(v) else v
        elif t == 'boolean':
            if v not in ('true', 'false'):
                raise PluginError(f'plugin {name}: option {k} is true or false, not "{v}"')
            v = v == 'true'
        elif t == 'choice' and v not in known[k]['choices']:
            raise PluginError(f'plugin {name}: option {k} is one of {", ".join(known[k]["choices"])}, not "{v}"')
        elif t == 'url':
            origin(v)
        out[k] = v
    for k, o in known.items():
        if whole and o.get('required') and k not in out:
            raise PluginError(f'plugin {name} needs its option "{k}"')
    return out


def read(path):
    with open(path, encoding='utf-8') as f:
        return f.read().replace('\r\n', '\n')


def document(name, folder, spec):
    """The frame's document, with %CONNECT% where the player puts the hosts it may reach."""
    scripts = [read(os.path.join(HERE, 'plugin-frame.js'))] + [read(os.path.join(folder, f)) for f in spec['scripts']]
    scripts = [s.replace('</script', '<\\/script').replace('<!--', '<\\!--') for s in scripts]
    css = read(os.path.join(HERE, 'plugin-frame.css')) + ''.join(read(os.path.join(folder, f)) for f in spec.get('styles', []))
    css = css.replace('</style', '<\\/style')
    hashes = ' '.join("'sha256-" + base64.b64encode(hashlib.sha256(s.encode('utf-8')).digest()).decode('ascii') + "'"
                      for s in scripts)
    policy = (f"default-src 'none'; script-src {hashes}; style-src 'unsafe-inline'; img-src data: blob:; "
              f"font-src data:; media-src data: blob:; connect-src %CONNECT%; base-uri 'none'; form-action 'none'")
    return (f'<!doctype html><html lang="en"><head><meta charset="utf-8">'
            f'<meta http-equiv="Content-Security-Policy" content="{policy}">'
            f'<title>{html.escape(spec.get("title", name))}</title>'
            f'<style>{css}</style></head><body>'
            + ''.join(f'<script>{s}</script>' for s in scripts) + '</body></html>')


def build(manifest, srcdir, host):
    """What steps2html.py needs for a deck's plugins: (data for the page, {slide: its places}),
    or None for a deck without any. host: the speaker's copy, whose host controls work."""
    used, views = records(manifest)
    if not views:
        return None
    data, out, hosts = {}, {}, {}
    for slide, recs in views.items():
        for r in recs:
            name = r['plugin']
            if name not in used:
                raise PluginError(f'slide {slide} has the plugin {name}, but the preamble has no \\tcUsePlugin{{{name}}}')
            if name not in data:
                folder, spec = load(name, srcdir)
                deck = options(name, spec, used[name].get('options', {}), True)
                reach = []
                for c in spec.get('connect', []):
                    if deck.get(c[1:-1]):
                        reach += [o for o in origin(deck[c[1:-1]]) if o not in reach]
                hosts[name] = (spec, reach)
                data[name] = {'title': spec.get('title', name), 'version': spec.get('version', ''), 'options': deck,
                              'reach': reach, 'colors': used[name].get('colors', {}), 'html': document(name, folder, spec)}
            spec, reach = hosts[name]
            if spec.get('views') and r['view'] and r['view'] not in spec['views']:
                raise PluginError(f'plugin {name} has no view "{r["view"]}" (it has: {", ".join(spec["views"])})')
            fixed = [c[1:-1] for c in spec.get('connect', []) if c[1:-1] in r.get('options', {})]
            if fixed:
                raise PluginError(f'plugin {name}: {fixed[0]} is set for the whole deck, in \\tcUsePlugin')
            here = options(name, spec, r.get('options', {}), False)
            start = r.get('start') or spec.get('start') or ('press' if reach else 'show')
            keep = r.get('keep') or spec.get('keep') or 'deck'
            if start not in ('press', 'show') or keep not in ('deck', 'slide'):
                raise PluginError(f'slide {slide}: start is press or show, and keep is deck or slide')
            v = {'id': r['pluginview'], 'plugin': name, 'session': r.get('session') or name, 'start': start, 'keep': keep,
                 'title': r.get('title') or spec.get('title', name), 'from': r['from'], 'until': r['until'], 'options': here,
                 'view': r['view'] or (spec.get('views') or [''])[0],
                 'x': r['x'], 'y': r['y'], 'w': r['w'], 'h': r['h'], 'canvas': r['canvas']}
            for other in out.get(slide, []):
                if other['session'] == v['session'] and v['from'] <= (other['until'] or 9999) and other['from'] <= (v['until'] or 9999):
                    raise PluginError(f'slide {slide} shows the plugin session "{v["session"]}" twice on the same step: '
                                      'a session is one running copy, so give one of them its own session=')
            for other in (o for l in out.values() for o in l):
                if other['session'] == v['session'] and other['plugin'] != name:
                    raise PluginError(f'the session "{v["session"]}" belongs to two plugins, {other["plugin"]} and {name}')
            out.setdefault(slide, []).append(v)
    return {'host': bool(host), 'plugins': data}, out
