#!/bin/sh
# dshgo-pntview installer
# Usage: curl -fsSL https://raw.githubusercontent.com/xqe-bkflda/dshgo-pntview/main/install.sh | sh
set -e

REPO="dshgo-pntview"
DIR_NAME="dshgo-pntview"
BRANCH="main"

log()  { printf '\033[36m[pntview]\033[0m %s\n' "$1"; }
warn() { printf '\033[33m[pntview]\033[0m %s\n' "$1" >&2; }
die()  { printf '\033[31m[pntview]\033[0m %s\n' "$1" >&2; exit 1; }

log "installing $REPO"

if [ -z "$DSH_HOME" ]; then
  for c in "$HOME/.dsh" "/root/.dsh"; do
    [ -d "$c" ] && DSH_HOME="$c" && break
  done
fi
[ -n "$DSH_HOME" ] || die "cannot find DSH_HOME; export it and retry"
log "DSH_HOME = $DSH_HOME"

PLUGIN_DIR="$DSH_HOME/dsh-go/plugins"
[ -d "$PLUGIN_DIR" ] || die "$PLUGIN_DIR not found — is DSH Go installed?"
mkdir -p "$PLUGIN_DIR"

TARGET="$PLUGIN_DIR/$DIR_NAME"
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

URL="https://codeload.github.com/xqe-bkflda/$REPO/tar.gz/refs/heads/$BRANCH"
log "downloading $URL"
if command -v curl >/dev/null 2>&1; then
  curl -fsSL "$URL" -o "$TMP/repo.tar.gz" || die "download failed"
else
  wget -qO "$TMP/repo.tar.gz" "$URL" || die "download failed"
fi

tar xzf "$TMP/repo.tar.gz" -C "$TMP" || die "extract failed"
SRC=$(find "$TMP" -maxdepth 1 -type d -name "$REPO-*" | head -1)
[ -n "$SRC" ] || die "unexpected archive layout"

rm -rf "$TARGET"
mv "$SRC" "$TARGET"
log "installed to $TARGET"

if command -v dsh >/dev/null 2>&1; then
  log "registering with dsh (profile: web)"
  dsh plugin --profile web add "$TARGET" || warn "dsh plugin add failed — add it manually from the app"
else
  warn "dsh CLI not found — add it from the app's plugin manager by hand"
fi

log "done. Restart the engine in DSH Go (Engine page) to load pnt_* tools."
