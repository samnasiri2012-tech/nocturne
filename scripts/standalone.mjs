// Run after Vite. The hosted dist/ directory remains untouched.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'

const dist = new URL('../dist/', import.meta.url)
const output = new URL('../offline/', import.meta.url)
const read = (path, encoding) => readFileSync(new URL(path, dist), encoding)
const inline = (path, mime) => 'data:' + mime + ';base64,' + read(path, 'base64')

const media = { './moon.svg': ['image/svg+xml', read('./moon.svg', 'base64')] }
for (const name of readdirSync(new URL('scenes/', dist)).sort()) {
  if (!name.endsWith('.webp')) continue
  const path = './scenes/' + name
  media[path] = ['image/webp', read(path, 'base64')]
}
for (let index = 0; index < 8; index++) {
  for (const suffix of ['.webp', '-sm.webp']) {
    const path = './scenes/' + index + suffix
    if (!media[path]) throw new Error('Missing artwork in dist: ' + path)
  }
}

// This function runs in the browser. Decode an image only when first
// requested and reuse its short blob URL across the UI and the renderer.
function installMedia(files, preload) {
  const catalog = Object.create(null)
  for (const [path, [mime, data]] of Object.entries(files)) {
    Object.defineProperty(catalog, path, {
      configurable: true,
      enumerable: true,
      get() {
        const raw = atob(data)
        const bytes = new Uint8Array(raw.length)
        for (let i = 0; i < bytes.length; i++) bytes[i] = raw.charCodeAt(i)
        const url = URL.createObjectURL(new Blob([bytes], { type: mime }))
        Object.defineProperty(catalog, path, { value: url, configurable: false })
        return url
      },
    })
  }
  window.__nocturneAssets = catalog
  const link = document.createElement('link')
  link.rel = 'preload'
  link.as = 'image'
  link.fetchPriority = 'high'
  link.href = catalog[preload]
  document.head.append(link)
  document.currentScript?.remove()
}

let html = read('index.html', 'utf8')
const logo = inline('./moon.svg', 'image/svg+xml')
html = html.replaceAll('"./moon.svg"', '"' + logo + '"')

// Keep the entry module deferred. A data URL also preserves literal HTML
// terminators inside framework strings without rewriting the JavaScript.
const modules = readdirSync(new URL('assets/', dist)).filter((name) => name.endsWith('.js'))
if (modules.length !== 1) throw new Error('The offline edition expects a single Vite entry module.')
const entry = './assets/' + modules[0]
if (!read(entry, 'utf8').includes('__nocturneAssets')) {
  throw new Error('The asset resolver is absent. Rebuild the site before packaging.')
}
const script = /<script\b[^>]*\bsrc="([^"]+)"[^>]*><\/script>/
const stylesheet = /<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/
const preload = /<link\b[^>]*rel="preload"[^>]*href="([^"]+)"[^>]*>/
const first = html.match(preload)?.[1]
if (!first || !media[first] || html.match(script)?.[1] !== entry || !stylesheet.test(html)) {
  throw new Error('Unexpected dist/index.html. Check its image preload, module and stylesheet.')
}
html = html.replace(
  script,
  () => '<script type="module" src="' + inline(entry, 'text/javascript;charset=utf-8') + '"></script>',
)
html = html.replace(stylesheet, (_, path) => {
  const css = read(path, 'utf8').replace(/url\(\s*["']?([^'")\s]+)["']?\s*\)/g, (original, ref) => {
    if (ref.startsWith('data:')) return original
    if (!ref.endsWith('.woff2')) throw new Error('Unexpected CSS asset: ' + ref)
    const file = new URL(ref, new URL(path, dist))
    return 'url("' + inline(file, 'font/woff2') + '")'
  })
  return '<style>' + css.replace(/<\/style/gi, '<\\/style') + '</style>'
})
const payload = JSON.stringify(media).replaceAll('<', '\\u003c')
html = html.replace(
  preload,
  () => '<script>(' + installMedia.toString() + ')(' + payload + ',' + JSON.stringify(first) + ')</script>',
)
const notices = read('THIRD-PARTY-NOTICES.txt', 'utf8')
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
html = html.replace(
  '</body>',
  () => '<template id="third-party-notices"><pre>' + notices + '</pre></template>\n</body>',
)

mkdirSync(output, { recursive: true })
writeFileSync(new URL('NOCTURNE.html', output), html, 'utf8')
console.log('Created offline/NOCTURNE.html (' + (Buffer.byteLength(html) / 1048576).toFixed(2) + ' MiB)')
