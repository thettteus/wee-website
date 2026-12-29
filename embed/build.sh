#!/usr/bin/env bash
# Builds the wee web app as a page that needs no server, to be served from /app/.
# usage: build.sh <wee checkout> <fixtures.json> <out dir>
# It writes only in the out dir. The checkout stays as it is.
set -euo pipefail
[ $# -eq 3 ] || { echo "usage: $0 <wee checkout> <fixtures.json> <out dir>" >&2; exit 2; }
demo=$(cd "$(dirname "$0")" && pwd)
wee=$(cd "$1" && pwd -P)
fixtures=$(cd "$(dirname "$2")" && pwd)/$(basename "$2")
[ -f "$fixtures" ] || { echo "No fixtures at $fixtures. Make them with: node $demo/capture.mjs <server url> $fixtures" >&2; exit 1; }
[ -d "$wee/ui/node_modules/vite" ] || { echo "The checkout has no dependencies. Run: cd $wee/ui && npx pnpm install --frozen-lockfile" >&2; exit 1; }
mkdir -p "$3"
out=$(cd "$3" && pwd -P)
if [ -n "$(ls -A "$out")" ] && [ ! -f "$out/shim.js" ]; then
  echo "$out has files that are not a build of this demo. Give an empty folder." >&2
  exit 1
fi

cd "$out"
WEE="$wee" OUT="$out" node --input-type=module - <<'JS'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'

const { WEE, OUT } = process.env
const load = (name) => import(pathToFileURL(createRequire(`${WEE}/ui/package.json`).resolve(name)))
const { build } = await load('vite')
const { default: react } = await load('@vitejs/plugin-react')
const { default: tailwindcss } = await load('@tailwindcss/vite')

// The only changes to the app's source, made while it is read. Each one must be found once, or the build stops.
const changes = {
  // The demo loads its data and opens a workflow before the first paint, and can open another one later.
  'src/main.tsx': [
    ['import App from', `import { useLive } from './liveStore'\nimport { leavePage } from './sessions'\nimport { openLibraryDocument } from './workspacePersistence'\nimport App from`],
    ['createRoot(document', 'await window.weeDemo.start({ useLive, leavePage, openLibraryDocument })\ncreateRoot(document'],
  ],
}
// The page around the app: its guide marks the button to press, and its scroll goes on where a list of the app ends.
const style = `
  [data-guide='run'] .workflow-actions .btn-primary, [data-guide='review'] .review-panel .btn-primary { box-shadow: 0 0 0 3px var(--color-surface), 0 0 0 6px var(--color-accent), 0 0 0 7px var(--color-border-strong); }
  .review-panel-actions { row-gap: 14px; }
  * { overscroll-behavior: auto !important; }
  /* The panel under the canvas would hold the wheel of someone on the way down the page. Enlarged, it scrolls. */
  @media (width >= 720px) {
    .timeline-dock:not(.flex-1, [data-maximized='true']) .activity-content { overflow: hidden !important; }
  }
`
const left = new Set(Object.keys(changes))
await build({
  configFile: false,
  root: `${WEE}/ui`,
  base: './',
  cacheDir: `${OUT}/.cache`,
  logLevel: 'warn',
  resolve: { alias: { '@schemas': `${WEE}/schemas` } },
  build: { outDir: OUT, emptyOutDir: true, reportCompressedSize: false, chunkSizeWarningLimit: 4000 },
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'wee-demo',
      enforce: 'pre',
      transform(code, id) {
        const file = Object.keys(changes).find((name) => id === `${WEE}/ui/${name}`)
        if (!file) return
        for (const [from, to] of changes[file]) {
          if (code.split(from).length !== 2) this.error(`${file} changed: "${from}" is not there once. Update build.sh.`)
          code = code.replace(from, () => to)
        }
        left.delete(file)
        return code
      },
      transformIndexHtml: () => [
        { tag: 'script', attrs: { src: './shim.js' }, injectTo: 'head-prepend' },
        { tag: 'style', children: style, injectTo: 'body-prepend' },
      ],
    },
  ],
})
if (left.size) throw new Error(`Not part of the app any more: ${[...left].join(', ')}. Update build.sh.`)
JS
rm -rf "$out/.cache"
cp "$demo/shim.js" "$out/shim.js"
cp "$demo/../app/icon.svg" "$out/favicon.svg" # the mark of the site
cp "$fixtures" "$out/fixtures.json"

echo "Built in $out"
find "$out" -type f | sort | while read -r file; do
  printf '%8d KB %6d KB gzip  %s\n' $(($(wc -c <"$file") / 1024)) $(($(gzip -9c "$file" | wc -c) / 1024)) "${file#"$out"/}"
done | awk '{ raw += $1; zip += $3; print } END { printf "%8d KB %6d KB gzip  total\n", raw, zip }'
