#!/bin/sh
# Put every current branch preview into a built Pages site, and write the previews page and previews.json.
#
#   GH_TOKEN=... GITHUB_REPOSITORY=owner/repo sh tools/pages/previews.sh SITE
#
# A preview is the newest unexpired Actions artifact whose name ends in "-preview" (the compatibility workflow's
# is "compat-preview") from a branch named claude/dev/<name> that still exists. It goes to SITE/dev/<name>/.
# A name with characters that do not belong in an address (another "/", "+", ..) has them turned into "-" and gets
# the start of a hash of the branch's name after it, so two branches never share an address (decision 73).
# Deleting the branch, or the artifact expiring, drops the preview at the next deploy. Needs gh, jq and unzip,
# and a token that can read Actions artifacts. SITE/dev/index.html lists the previews and asks not to be
# indexed; previews.json (schema 1, tools/pages/previews_manifest.py) lets an index of the account's sites
# find them.
# Part of TeXCast. LPPL 1.3c or later (see LICENSE).
set -eu
site=${1:?usage: previews.sh SITE}
repo=${GITHUB_REPOSITORY:?set GITHUB_REPOSITORY=owner/repo}
here=$(cd "$(dirname "$0")" && pwd)
tmp=$(mktemp -d)
mkdir -p "$site/dev"

# Load the gallery from the same main checkout as site/index.html, even on preview runs.
if [ -f "$site/../docs/gallery/catalog.json" ]; then
  python3 -I "$site/../tools/pages/gallery.py" "$site"
fi

# a failed call stops the deploy rather than publishing the site without its previews
: >"$tmp/all"
page=1
while :; do                                     # every branch, a page at a time
  gh api "repos/$repo/branches?per_page=100&page=$page" --jq '.[].name' >"$tmp/p"
  cat "$tmp/p" >>"$tmp/all"
  [ "$(wc -l <"$tmp/p")" -eq 100 ] || break
  page=$((page+1))
done
grep '^claude/dev/' "$tmp/all" >"$tmp/branches" || true
# newest first: id, branch, short sha, date
: >"$tmp/list"
page=1
while :; do                                     # every unexpired artifact, a page at a time
  gh api "repos/$repo/actions/artifacts?per_page=100&page=$page" >"$tmp/p"
  jq -r '.artifacts[] | select(.expired | not) | select(.name | endswith("-preview"))
         | [.id, .workflow_run.head_branch, (.workflow_run.head_sha[0:7]), .created_at] | @tsv' "$tmp/p" >>"$tmp/list"
  [ "$(jq '.artifacts | length' "$tmp/p")" -eq 100 ] || break
  page=$((page+1))
done
sort -t "$(printf '\t')" -k4,4r -k1,1nr "$tmp/list" >"$tmp/artifacts"

# where a branch's preview goes: its own name, or, when that has to be changed for an address, the changed name and a hash of the
# branch's. It depends on nothing but the branch, so an address stays the same whichever other branches come and go
address() {
  short=${1#claude/dev/}
  safe=$(printf '%s' "$short" | LC_ALL=C tr -c 'A-Za-z0-9._-' '-')
  if [ "$safe" = "$short" ] && [ "$safe" != index.html ]; then printf '%s' "$safe"; return; fi   # (index.html is the list of previews)
  printf '%s-%s' "$safe" "$(printf '%s' "$1" | git hash-object --stdin | cut -c1-8)"
}
text() { printf '%s' "$1" | sed 's/&/\&amp;/g;s/</\&lt;/g;s/>/\&gt;/g'; }

set --
rows=
: >"$tmp/done"
while IFS="$(printf '\t')" read -r id branch sha date; do
  grep -qxF "$branch" "$tmp/branches" || continue
  grep -qxF "$branch" "$tmp/done" && continue    # an older artifact from the same branch
  printf '%s\n' "$branch" >>"$tmp/done"
  name=$(address "$branch")
  if [ -e "$site/dev/$name" ]; then echo "previews: $branch and another branch both want dev/$name/" >&2; exit 1; fi
  gh api "repos/$repo/actions/artifacts/$id/zip" >"$tmp/a.zip"
  mkdir -p "$site/dev/$name" && unzip -q "$tmp/a.zip" -d "$site/dev/$name"
  echo "preview: $branch at $sha ($date) -> dev/$name/"
  set -- "$@" --preview "$branch" "dev/$name/" "$sha"
  rows="$rows  <li><a href=\"$name/\">$name</a>: branch <code>$(text "$branch")</code> at <code>$sha</code>, built $(printf '%s' "$date" | cut -c1-16 | tr T ' ') UTC</li>
"
done <"$tmp/artifacts"
rm -rf "$tmp"

[ -n "$rows" ] || rows='  <li>None right now.</li>
'
cat >"$site/dev/index.html" <<HTML
<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>TeXCast previews</title>
<style>
  body { font: 16px/1.5 system-ui, sans-serif; max-width: 40rem; margin: 3rem auto; padding: 0 1rem; color: #13232c; }
  a { color: #1f5fbf; }
</style>
<h1>TeXCast previews</h1>
<p>Work in progress, built from development branches. Each preview stays until its branch is deleted.</p>
<ul>
$rows</ul>
<p><a href="../">Back to the TeXCast examples</a></p>
</html>
HTML
python3 -I "$here/previews_manifest.py" "$site" --visibility public "$@"
