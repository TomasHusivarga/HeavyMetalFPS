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
  roadieBody: read('roadie/Roadie.glb'),
  cannon: read('roadie/jawbreaker.glb'),
  canyon: read('concepts/house-lights/rebuild-01/ash-sky.png'),
  material: read('concepts/house-lights/material.png'),
  model: read('pit-razor-hd/Pit-Razor-web.glb'),
  riff: read('roadie/sound/score.mp3'),
  boots: read('roadie/sound/boots.mp3'),
}
for (const id of ['shot', 'crash', 'iron', 'roar', 'scrape'])
  files[id] = read(`black-mass/motion/foley/source/${id}.wav`)
const license = readFileSync(resolve(dir, '../node_modules/@babylonjs/core/license.md'), 'utf8')
const style = readFileSync(resolve(dir, 'hud.css'), 'utf8')
  .replace('FONT_DATA', read('roadie/stage-iron.woff2'))
  .replace('WEAR_DATA', read('roadie/trim.webp'))
const source = readFileSync(resolve(dir, 'index.html'), 'utf8').replace('/*IRON*/', () => style)
const html = source.replace(
  '/*BUILD*/',
  () =>
    `/*! Babylon.js\n${license}\n*/\nwindow.house=${JSON.stringify(files)};${bundle.outputFiles[0].text.replaceAll('</script', '<\\/script')}`,
)
writeFileSync(resolve(dest, 'House-Lights.html'), html)
