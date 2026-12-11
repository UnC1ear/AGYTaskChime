#!/usr/bin/env sh
set -eu

REPO_SLUG="UnC1ear/AGYTaskChime"
PLUGIN_NAME="task-chime"
PLUGINS_DIR="${AGY_PLUGINS_DIR:-$HOME/.gemini/config/plugins}"
DEST_DIR="$PLUGINS_DIR/$PLUGIN_NAME"

if ! command -v curl >/dev/null 2>&1; then
  echo "Error: curl is required to install $PLUGIN_NAME." >&2
  exit 1
fi

TMP_ROOT="$(mktemp -d 2>/dev/null || mktemp -d -t task-chime-install)"
cleanup() {
  rm -rf "$TMP_ROOT"
}
trap cleanup EXIT INT TERM

RELEASE_URL=""
if command -v unzip >/dev/null 2>&1; then
  RELEASE_URL="$(curl -fsSL -H 'User-Agent: AGYTaskChime-Installer' "https://api.github.com/repos/$REPO_SLUG/releases/latest" 2>/dev/null \
    | tr ',' '\n' \
    | sed -n 's/.*"browser_download_url"[[:space:]]*:[[:space:]]*"\([^"]*task-chime-[^"]*\.zip\)".*/\1/p' \
    | head -n 1 || true)"
fi

EXTRACT_DIR="$TMP_ROOT/extract"
mkdir -p "$EXTRACT_DIR"

if [ -n "$RELEASE_URL" ] && command -v unzip >/dev/null 2>&1; then
  echo "Downloading $RELEASE_URL ..."
  curl -fsSL "$RELEASE_URL" -o "$TMP_ROOT/bundle.zip"
  unzip -q "$TMP_ROOT/bundle.zip" -d "$EXTRACT_DIR"
else
  TAR_URL="https://github.com/$REPO_SLUG/archive/refs/heads/main.tar.gz"
  echo "Downloading $TAR_URL ..."
  curl -fsSL "$TAR_URL" -o "$TMP_ROOT/bundle.tar.gz"
  tar -xzf "$TMP_ROOT/bundle.tar.gz" -C "$EXTRACT_DIR"
fi

SOURCE_ROOT=""
if [ -f "$EXTRACT_DIR/$PLUGIN_NAME/plugin.json" ]; then
  SOURCE_ROOT="$EXTRACT_DIR/$PLUGIN_NAME"
else
  MANIFEST_PATH="$(find "$EXTRACT_DIR" -maxdepth 3 -name plugin.json 2>/dev/null | head -n 1 || true)"
  if [ -n "$MANIFEST_PATH" ]; then
    SOURCE_ROOT="$(dirname "$MANIFEST_PATH")"
  fi
fi

if [ -z "$SOURCE_ROOT" ] || [ ! -f "$SOURCE_ROOT/plugin.json" ]; then
  echo "Error: could not locate plugin.json inside downloaded archive." >&2
  exit 1
fi

mkdir -p "$PLUGINS_DIR"
rm -rf "$DEST_DIR"
mkdir -p "$DEST_DIR"

for entry in plugin.json hooks.json assets scripts README.md README_ZH.md LICENSE; do
  if [ -e "$SOURCE_ROOT/$entry" ]; then
    cp -R "$SOURCE_ROOT/$entry" "$DEST_DIR/$entry"
  fi
done

chmod +x "$DEST_DIR/scripts/ctl.mjs" 2>/dev/null || true

echo "Installed $PLUGIN_NAME to $DEST_DIR"
echo "Personal settings in ~/.gemini/antigravity/plugin_data/task-chime are preserved."

if command -v node >/dev/null 2>&1; then
  echo ""
  node "$DEST_DIR/scripts/ctl.mjs" doctor || true
else
  echo "Warning: Node.js >= 18 was not found in PATH. Install Node.js so Antigravity hooks can execute scripts/hook.mjs." >&2
fi
