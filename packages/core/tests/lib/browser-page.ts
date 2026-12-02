// Opens a page that can `import('/src/browser.ts')` straight from the package's source, with no bundler: each file is
// served with its types taken out (Node's own `stripTypeScriptTypes`), which is all the browser entry needs. The one
// package the source imports in the browser, koota (through the context), is served from its own build by an import map.
import { existsSync, readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Page } from '@playwright/test'

const src = fileURLToPath(new URL('../../src', import.meta.url))
const koota = join(fileURLToPath(new URL('../../node_modules/koota/package.json', import.meta.url)), '..', 'dist')
const page = `<!doctype html><title>core</title><script type="importmap">{"imports":{"koota":"/koota/index.js"}}</script><body></body>`

export async function openCorePage(browserPage: Page): Promise<void> {
  await browserPage.route('http://core.test/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path === '/') return route.fulfill({ contentType: 'text/html', body: page })
    if (path.startsWith('/koota/')) {
      const file = join(koota, path.replace(/^\/koota\//, ''))
      if (dirname(file) !== koota || !file.endsWith('.js') || !existsSync(file)) return route.fulfill({ status: 404 })
      return route.fulfill({ contentType: 'text/javascript', body: readFileSync(file, 'utf8') })
    }
    const file = join(src, path.replace(/^\/src\//, ''))
    if (!path.startsWith('/src/') || !file.endsWith('.ts') || !existsSync(file)) return route.fulfill({ status: 404 })
    return route.fulfill({ contentType: 'text/javascript', body: stripTypeScriptTypes(readFileSync(file, 'utf8')) })
  })
  await browserPage.goto('http://core.test/')
}
