#!/usr/bin/env bash
#
# Installs a headless Chromium that scripts/check-placement.mjs can drive,
# without the Playwright CDN. `playwright install` downloads from
# cdn.playwright.dev, which is unreachable from a restricted network; the
# @sparticuz/chromium npm package ships the same browser *inside* the tarball,
# so the whole install goes through the npm registry instead.
#
#   bash scripts/setup-chromium.sh            # install into /tmp/vpl-chromium
#   CHROMIUM_CACHE=/path bash scripts/setup-chromium.sh
#
# Then run the audit with the paths the script prints, or just:
#
#   CHROMIUM_PATH=/tmp/vpl-chromium/chromium \
#   LD_LIBRARY_PATH=/tmp/vpl-chromium/al2023/lib \
#   FONTCONFIG_PATH=/tmp/vpl-chromium/fonts npm run audit
#
set -euo pipefail

CACHE="${CHROMIUM_CACHE:-/tmp/vpl-chromium}"
PKG="$CACHE/pkg"
BIN="$CACHE/chromium"

if [ -x "$BIN" ] && [ -d "$CACHE/al2023/lib" ] && [ -d "$CACHE/fonts" ]; then
  echo "Chromium already installed at $CACHE"
else
  echo "Installing @sparticuz/chromium …"
  mkdir -p "$PKG"
  npm install --prefix "$PKG" --no-save --no-audit --no-fund @sparticuz/chromium >/dev/null

  echo "Unpacking the browser, its libraries and fonts …"
  node --input-type=module - "$PKG" "$CACHE" <<'NODE'
import { readFileSync, writeFileSync, mkdirSync, chmodSync } from 'node:fs';
import { brotliDecompressSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const [pkg, cache] = process.argv.slice(2);
const bin = join(pkg, 'node_modules/@sparticuz/chromium/bin');

// The browser binary is brotli-compressed on its own; the rest are tarballs.
writeFileSync(join(cache, 'chromium'), brotliDecompressSync(readFileSync(join(bin, 'chromium.br'))));
chmodSync(join(cache, 'chromium'), 0o755);

for (const [archive, out] of [
  ['al2023.tar.br', 'al2023'],
  ['fonts.tar.br', 'fonts']
]) {
  const tar = join(cache, `${out}.tar`);
  writeFileSync(tar, brotliDecompressSync(readFileSync(join(bin, archive))));
  mkdirSync(join(cache, out), { recursive: true });
  execFileSync('tar', ['-xf', tar, '-C', join(cache, out)]);
  execFileSync('rm', ['-f', tar]);
}
NODE
  rm -rf "$PKG"
fi

# The bundled fonts.conf lists Lambda-only directories (/var/task/fonts, …),
# so fontconfig finds no font at all and the browser renders every glyph as
# blank. Point it at the directory the tarball actually extracted to.
node --input-type=module - "$CACHE" <<'NODE'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const [cache] = process.argv.slice(2);
const conf = join(cache, 'fonts', 'fonts.conf');
const fonts = join(cache, 'fonts', 'fonts');
mkdirSync('/tmp/fonts-cache', { recursive: true });
writeFileSync(
  conf,
  readFileSync(conf, 'utf8').replace(
    /<dir>.*?<\/dir>/g,
    `<dir>${fonts}</dir>`
  ).replace(/<cachedir>.*?<\/cachedir>/g, '<cachedir>/tmp/fonts-cache/</cachedir>')
);
NODE

echo
echo "Chromium $(LD_LIBRARY_PATH="$CACHE/al2023/lib" "$CACHE/chromium" --version 2>/dev/null | head -1)"
echo
echo "Run the audit with:"
echo "  CHROMIUM_PATH=$CACHE/chromium \\"
echo "  LD_LIBRARY_PATH=$CACHE/al2023/lib \\"
echo "  FONTCONFIG_PATH=$CACHE/fonts npm run audit"
