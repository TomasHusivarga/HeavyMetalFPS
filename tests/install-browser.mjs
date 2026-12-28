import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const cli = fileURLToPath(new URL('../node_modules/playwright-core/cli.js', import.meta.url))
execFileSync(process.execPath, [cli, 'install', 'chromium', '--only-shell', '--no-remove'], {
  stdio: 'inherit',
  env: {
    ...process.env,
    PLAYWRIGHT_BROWSERS_PATH: fileURLToPath(new URL('../.runtime/playwright', import.meta.url)),
  },
})
