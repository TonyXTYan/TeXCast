#!/bin/sh
# Fetches latexml-oxide, the converter the web editions use (tools/texcast -W, decision 64):
#   sh tools/pages/latexml-oxide.sh DEST      # then put DEST on your PATH
# The same release every time (OXIDE_VERSION), from its own repository, checked against the
# SHA-256 below. Linux only; on a Mac: brew install dginev/tap/latexml-oxide. latexml-oxide is in the public
# domain (CC0); it is not stored in this repository.
# Part of TeXCast. LPPL 1.3c or later (see LICENSE).
set -eu
OXIDE_VERSION=0.8.0
case "$(uname -s)-$(uname -m)" in
  Linux-x86_64) arch=x86_64-unknown-linux-gnu
    sum=2f806c737c063c744fb0c5c3a8e33200dd873c72dc7f998da56e86d8b0f718a2;;
  *) echo "latexml-oxide: no build pinned here for $(uname -s) $(uname -m): see VERSIONS.md" >&2; exit 1;;
esac
dest=$1; mkdir -p "$dest"
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
name=latexml-oxide-$OXIDE_VERSION-$arch
curl -fsSL --retry 3 -o "$tmp/oxide.tar.gz" "https://github.com/dginev/latexml-oxide/releases/download/$OXIDE_VERSION/$name.tar.gz"
echo "$sum  $tmp/oxide.tar.gz" | sha256sum -c - >/dev/null || { echo "latexml-oxide: wrong checksum" >&2; exit 1; }
tar -xzf "$tmp/oxide.tar.gz" -C "$tmp" "$name/latexml_oxide"
install -m 755 "$tmp/$name/latexml_oxide" "$dest/latexml_oxide"
"$dest/latexml_oxide" --version
