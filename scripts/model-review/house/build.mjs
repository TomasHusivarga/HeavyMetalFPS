import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { build } from 'esbuild'

const dir = import.meta.dirname
const outputs = resolve(dir, '../../../outputs')
const dest = resolve(outputs, 'browser-demo')
mkdirSync(dest, { recursive: true })
const bundle = await build({
  entryPoints: [resolve(dir, 'main.ts')],
  bundle: true,
  format: 'iife',
  write: false,
  minify: true,
  legalComments: 'inline',
})
const read = (path) => readFileSync(resolve(outputs, path)).toString('base64')
const catalog = JSON.parse(readFileSync(resolve(dir, '../tour/catalog.json'), 'utf8'))
const rack = {}
const sounds = {}
for (const [id, { path, kind, title }] of Object.entries(catalog)) {
  const mime = kind ? 'audio/mpeg' : 'model/gltf-binary'
  rack[id] = `data:${mime};base64,${read(path)}`
  if (kind) sounds[id] = { kind, title }
}
const media = JSON.parse(readFileSync(resolve(dir, 'media.json'), 'utf8'))
const files = { model: read('pit-razor-hd/Pit-Razor-web.glb') }
for (const [id, path] of Object.entries(media)) files[id] = read(path)
const license = readFileSync(resolve(dir, '../node_modules/@babylonjs/core/license.md'), 'utf8')
const style = [
  'hud.css',
  '../tour/menu.css',
  '../tour/bindings.css',
  '../tour/workshop.css',
  '../tour/locker/locker.css',
  '../survival/readout.css',
  '../survival/chart.css',
]
  .map((path) => readFileSync(resolve(dir, path), 'utf8'))
  .join('\n')
  .replace('FONT_DATA', read('roadie/stage-iron.woff2'))
  .replace('WEAR_DATA', read('roadie/trim.webp'))
const source = readFileSync(resolve(dir, 'index.html'), 'utf8').replace('/*IRON*/', () => style)
const html = source
  .replace(
    '/*ASSETS*/',
    () =>
      `window.rack=${JSON.stringify(rack)};window.sounds=${JSON.stringify(sounds).replaceAll('<', '\\u003c')};window.house=${JSON.stringify(files)};`,
  )
  .replace(
    '/*BUILD*/',
    () =>
      `/*! Babylon.js\n${license}\n*/\n${bundle.outputFiles[0].text.replaceAll('</script', '<\\/script')}`,
  )
writeFileSync(resolve(dest, 'House-Lights.html'), html)
