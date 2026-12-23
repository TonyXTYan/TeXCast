#!/bin/sh
# The branch previews of the Pages site (tools/pages/previews.sh): every branch gets an address of its own, ordinary names
# keep theirs, and the previews page and previews.json list them all. GitHub is stood in for by a small gh that answers
# from files, so this needs no network. Run from anywhere:  sh tests/previews.sh
# Part of TeXCast. LPPL 1.3c or later (see LICENSE).
set -eu
root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
fail=0
ok() { echo "ok    $1"; }
bad() { echo "FAIL  $1"; fail=1; }
mkdir -p "$tmp/bin" "$tmp/gh"
cat >"$tmp/bin/gh" <<'SH'
#!/bin/sh
# gh api <path> [--jq <filter>], from the files of $FAKE
case $2 in
  */branches\?*) jq -r "$4" "$FAKE/branches.json" ;;
  */artifacts\?*) cat "$FAKE/artifacts.json" ;;
  */artifacts/*/zip) id=${2%/zip}; cat "$FAKE/${id##*/}.zip" ;;
  *) echo "gh: not expected: $*" >&2; exit 1 ;;
esac
SH
chmod +x "$tmp/bin/gh"

# github BRANCH.. : each branch with one build, and the first with an older build too; a deleted branch has one as well
github() { python3 -I - "$tmp/gh" "$@" <<'PY'
import json, sys, zipfile
out, names = sys.argv[1], sys.argv[2:]
builds = [(b, f'2026-01-02T00:{i:02}:00Z', b) for i, b in enumerate(names)]
builds += [(names[0], '2026-01-01T00:00:00Z', 'older'), ('claude/dev/deleted', '2026-01-03T00:00:00Z', 'deleted')]
json.dump([{'name': n} for n in ['main', *names]], open(f'{out}/branches.json', 'w'))
json.dump({'artifacts': [{'id': i, 'name': 'gallery-preview', 'expired': False, 'created_at': at,
    'workflow_run': {'head_branch': b, 'head_sha': f'{i:07}abc'}} for i, (b, at, _) in enumerate(builds)]}, open(f'{out}/artifacts.json', 'w'))
for i, (_, _, text) in enumerate(builds):
    with zipfile.ZipFile(f'{out}/{i}.zip', 'w') as z: z.writestr('index.html', text)
PY
}
build() { rm -rf "$tmp/$1"; mkdir -p "$tmp/$1"
  (cd "$root" && PATH="$tmp/bin:$PATH" FAKE="$tmp/gh" GITHUB_REPOSITORY=someone/TeXCast sh "$root/tools/pages/previews.sh" "$tmp/$1") >"$tmp/$1.log" 2>&1; }
look() { name=$1; if python3 -I - "$tmp/$2" "$3" 2>"$tmp/why" <<'PY'
import json, os, re, sys
site, what = sys.argv[1:]
paths = {p['branch'].removeprefix('claude/dev/'): p['path'] for p in json.load(open(f'{site}/previews.json'))['previews']}
page = open(f'{site}/dev/index.html').read()
if what == 'ordinary':
    for n in ('docs-audit', 'v1.2_x', 'a-b'): assert paths[n] == f'dev/{n}/', paths
elif what == 'own':
    alike = ['a/b', 'a-b', 'a+b', 'a&b']
    assert len({paths[n] for n in alike}) == 4 and len(set(paths.values())) == len(paths) == 7, paths
    for n in ('a/b', 'a+b', 'a&b'): assert re.fullmatch(r'dev/a-b-[0-9a-f]{8}/', paths[n]), paths
    for n, p in paths.items(): assert open(f'{site}/{p}index.html').read() == 'claude/dev/' + n, (n, p)
elif what == 'listed':
    links = re.findall(r'<li><a href="([^"]*)">[^<]*</a>: branch <code>([^<]*)</code>', page)
    assert {n.replace('&amp;', '&').removeprefix('claude/dev/'): 'dev/' + p for p, n in links} == paths, links
    assert '<title>TeXCast previews</title>' in page
elif what == 'alone':
    assert list(paths) == ['a/b'] and paths == {k: v for k, v in json.load(open(site + '/../paths.json')).items() if k == 'a/b'}, paths
if what == 'own': json.dump(paths, open(site + '/../paths.json', 'w'))
PY
  then ok "$name"; else bad "$name"; cat "$tmp/why" "$tmp/$2.log"; fi; }

github claude/dev/docs-audit claude/dev/v1.2_x claude/dev/a/b claude/dev/a-b claude/dev/a+b 'claude/dev/a&b' claude/dev/index.html
build all || { cat "$tmp/all.log"; exit 1; }
look "ordinary names keep their address" all ordinary
look "names that look alike in an address each keep their own preview, the newest of its branch" all own
look "the previews page and previews.json list them all" all listed
github claude/dev/a/b
build alone || { cat "$tmp/alone.log"; exit 1; }
look "an address does not depend on the other branches" alone alone
# two branches that would still share an address stop the build: the second is named as the first one's address
github claude/dev/a/b "claude/dev/$(python3 -I -c 'import json,sys; print(json.load(open(sys.argv[1]))["a/b"][4:-1])' "$tmp/paths.json")"
if build clash; then bad "a clash stops the build and names the branch"; cat "$tmp/clash.log"
elif grep -q 'claude/dev/a.* and another branch both want dev/a-b-' "$tmp/clash.log"; then ok "a clash stops the build and names the branch"
else bad "a clash stops the build and names the branch"; cat "$tmp/clash.log"; fi
[ $fail = 0 ] && echo "All preview tests passed." || { echo "Preview tests failed."; exit 1; }
