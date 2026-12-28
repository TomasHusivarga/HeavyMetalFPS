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
const files = {
  arch: read('concepts/house-lights/rebuild-01/iron-arch.png'),
  panels: read('concepts/house-lights/rebuild-01/panels.png'),
  crowd: read('concepts/house-lights/rebuild-01/apparition.png'),
  cannon: read('jawbreaker/jawbreaker.glb'),
  canyon: read('concepts/house-lights/rebuild-01/ash-sky.png'),
  material: read('concepts/house-lights/material.png'),
  model: read('pit-razor-hd/Pit-Razor-web.glb'),
  riff: read('black-mass/motion/music/recoil/music-6s-e187aa1a8d5e.wav'),
}
for (const id of ['shot', 'crash', 'iron', 'roar', 'scrape'])
  files[id] = read(`black-mass/motion/foley/source/${id}.wav`)
const license = readFileSync(resolve(dir, '../node_modules/@babylonjs/core/license.md'), 'utf8')
const source = readFileSync(resolve(dir, 'index.html'), 'utf8')
const html = source.replace(
  '/*BUILD*/',
  () =>
    `/*! Babylon.js\n${license}\n*/\nwindow.house=${JSON.stringify(files)};${bundle.outputFiles[0].text.replaceAll('</script', '<\\/script')}`,
)
writeFileSync(resolve(dest, 'House-Lights.html'), html)
