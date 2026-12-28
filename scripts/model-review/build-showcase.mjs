import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const root = fileURLToPath(new URL('../..', import.meta.url))
const output = resolve(root, 'outputs/browser-demo')
mkdirSync(output, { recursive: true })
const bundle = await build({
  entryPoints: [resolve(root, 'scripts/model-review/showcase.ts')],
  bundle: true,
  format: 'iife',
  write: false,
  minify: true,
  legalComments: 'inline',
})
const web = resolve(root, 'outputs/showcase-pages')
mkdirSync(web, { recursive: true })
const names = ['Pit-Razor', 'Black-Mass']
const models = names.map((name) =>
  readFileSync(resolve(root, 'outputs', `${name.toLowerCase()}-hd`, `${name}-web.glb`)),
)
const license = readFileSync(
  resolve(root, 'scripts/model-review/node_modules/@babylonjs/core/license.md'),
  'utf8',
)
const html = readFileSync(resolve(root, 'scripts/model-review/showcase.html'), 'utf8')
const code = bundle.outputFiles[0].text
const notice = `/*! Babylon.js • https://www.babylonjs.com/\n${license}\n*/\n`
const offline = html.replace(
  '/*BUILD*/',
  () =>
    `${notice}window.assets=${JSON.stringify(models.map((m) => m.toString('base64')))};${code.replaceAll('</script', '<\\/script')}`,
)
writeFileSync(resolve(output, 'Dakka-Showcase.html'), offline)
const files = names.map((name) => `${name}.glb`)
models.forEach((model, i) => {
  writeFileSync(resolve(web, files[i]), model)
})
const version = (data) => createHash('sha256').update(data).digest('hex').slice(0, 12)
const urls = files.map((name, i) => `${name}?v=${version(models[i])}`)
const script = `${notice}window.assets=${JSON.stringify(urls)};${code}`
writeFileSync(resolve(web, 'showcase.js'), script)
writeFileSync(
  resolve(web, 'index.html'),
  html.replace(
    '<script>/*BUILD*/</script>',
    `<script src="./showcase.js?v=${version(script)}"></script>`,
  ),
)
