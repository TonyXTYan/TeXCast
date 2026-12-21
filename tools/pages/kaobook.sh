#!/bin/sh
# Fetches kaobook, which the gallery's kaobook documents need and Ubuntu's TeX Live lacks:
#   sh tools/pages/kaobook.sh DEST
# The same commit every time (KAOBOOK_COMMIT), from its own repository. kaobook is LPPL 1.3c;
# it is not stored in this repository.
# Part of TeXCast. LPPL 1.3c or later (see LICENSE).
set -eu
KAOBOOK_COMMIT=22225a174f1b667a50c0a80afb48c498e8126dc1
dest=$1
rm -rf "$dest"; mkdir -p "$dest"
git -C "$dest" init -q
git -C "$dest" fetch -q --depth 1 https://github.com/fmarotta/kaobook "$KAOBOOK_COMMIT"
git -C "$dest" -c advice.detachedHead=false checkout -q FETCH_HEAD
[ -f "$dest/kaobook.cls" ] || { echo "kaobook: no kaobook.cls in $dest" >&2; exit 1; }
echo "kaobook at $(git -C "$dest" rev-parse --short HEAD)"
