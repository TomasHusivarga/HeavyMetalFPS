import { build } from 'esbuild'

const result = await build({
  entryPoints: ['demo/main.ts'],
  bundle: true,
  format: 'iife',
  target: 'es2022',
  write: false,
  metafile: true,
  logOverride: { 'direct-eval': 'error' },
})
const graph = result.metafile.inputs
const seen = new Set()
function visit(path, stack = []) {
  if (stack.includes(path)) throw new Error(`Circular dependency ${[...stack, path].join(' -> ')}`)
  if (seen.has(path)) return
  seen.add(path)
  for (const edge of graph[path].imports) {
    if (!edge.path.startsWith('demo/'))
      throw new Error(`Unexpected runtime dependency ${edge.path}`)
    if (path.startsWith('demo/simulation/') && !edge.path.startsWith('demo/simulation/'))
      throw new Error(`Simulation imported ${edge.path}`)
    visit(edge.path, [...stack, path])
  }
}
visit('demo/main.ts')
const bundle = result.outputFiles[0]
if (bundle.contents.length > 32768)
  throw new Error('Duel JavaScript exceeded 32 KiB. Check the bundle before changing the budget.')
process.stdout.write(bundle.contents)
