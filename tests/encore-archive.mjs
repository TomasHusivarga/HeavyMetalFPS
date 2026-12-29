import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

export const archiveRoot = 'https://offline.invalid/HeavyMetalFPS/'
export const catalog = JSON.parse(readFileSync('scripts/model-review/tour/catalog.json', 'utf8'))
const assets = new Set(
  Object.entries(catalog).map(([id, spec]) => 'media/' + id + (spec.kind ? '.mp3' : '.glb')),
)
const media = JSON.parse(readFileSync('scripts/model-review/house/media.json', 'utf8'))
for (const [id, file] of Object.entries(media))
  assets.add('stage/' + id + file.slice(file.lastIndexOf('.')))
for (const name of [
  'game.js',
  'index.html',
  'House-Lights.html',
  'Pit-Razor.glb',
  'Dakka-Showcase.html',
  'showcase.js',
  'Black-Mass.glb',
])
  assets.add(name)
const types = {
  js: 'text/javascript; charset=utf-8',
  html: 'text/html; charset=utf-8',
  png: 'image/png',
  jpg: 'image/jpeg',
  wav: 'audio/wav',
  mp3: 'audio/mpeg',
  glb: 'model/gltf-binary',
}

export function archiveReader() {
  const skins = new Map()
  return (path) => {
    const shared = /^media\/skin-[0-9a-f]{20}\.jpg$/.test(path)
    if (!assets.has(path) && !shared) return
    if (skins.has(path)) return skins.get(path)
    const body = execFileSync(
      'python',
      [
        '-B',
        '-c',
        "import sys, zipfile; sys.stdout.buffer.write(zipfile.ZipFile('outputs/showcase.zip').read(sys.argv[1]))",
        path,
      ],
      { maxBuffer: 96 * 1024 * 1024, windowsHide: true },
    )
    const member = { body, contentType: types[path.split('.').pop()] }
    if (shared) skins.set(path, member)
    return member
  }
}

export async function serveArchive(page, intercept = () => false) {
  const origin = new URL(archiveRoot)
  const read = archiveReader()
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url())
    const path = url.pathname.slice(origin.pathname.length) || 'index.html'
    if (
      url.origin !== origin.origin ||
      !url.pathname.startsWith(origin.pathname) ||
      intercept(path)
    )
      return route.abort()
    const member = read(path)
    return member ? route.fulfill(member) : route.abort()
  })
}
