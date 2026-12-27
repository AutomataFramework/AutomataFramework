// The test game run the way a person making a game runs it, `npm run dev` (Vite's dev server), on a copy of its folder
// so a journey can change its files. The packages are read from their source, as `buildGame` reads them.
import { cpSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { createServer as createHttpServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import tailwindcss from '@tailwindcss/vite'
import { createServer } from 'vite'
import { debugAliases } from '../../vite.config.ts'
import { automata } from '../../src/vite.ts'
import { gameDir, setRoundSeconds } from './test-game.ts'

const packages = fileURLToPath(new URL('../../../', import.meta.url))
const shellDir = join(packages, 'shell')
const at = (path: string): string => join(packages, path)

export const liveGameAliases = [
  { find: '@automataframework/extensions', replacement: at('extensions/src/entries') },
  { find: '@automataframework/shell/kit', replacement: at('shell/src/kit.ts') },
  { find: /^@automataframework\/core\/browser$/, replacement: at('core/src/browser.ts') },
  { find: /^@automataframework\/core\/render$/, replacement: at('core/src/render.ts') },
  { find: /^@automataframework\/core$/, replacement: at('core/src/index.ts') },
  { find: /^@automataframework\/2d$/, replacement: at('2d/src/index.ts') },
  { find: /^@automataframework\/rooms\/same-browser$/, replacement: at('rooms/src/same-browser.ts') },
  { find: /^@automataframework\/shell\/live$/, replacement: at('shell/src/live.ts') },
  { find: /^@automataframework\/shell$/, replacement: at('shell/src/index.ts') },
]

/** Starts the dev server on a fresh copy of the test game. `dir` is the copy, whose `public/` a journey may change. */
export async function devGame(
  prepare?: (dir: string) => void,
): Promise<{ dir: string; url: string; close(): Promise<void> }> {
  // Under the shell, so the copy finds the same packages the test game does, but not in a node_modules folder, whose
  // files Vite's watcher never looks at. `dist/` keeps it out of git.
  const copies = join(shellDir, 'tests', 'fixtures', 'dist')
  mkdirSync(copies, { recursive: true })
  const dir = mkdtempSync(join(copies, 'live-game-'))
  cpSync(gameDir, dir, { recursive: true, filter: (path) => !path.includes('node_modules') })
  setRoundSeconds(join(dir, 'public'))
  prepare?.(dir)
  // The page's server is bound here, on a port the system gives at once. Vite's own `port: 0` first asks the system for
  // a free port, lets it go and binds it a moment later, and another worker can take it in that moment
  // (docs/superpowers/flaky/2026-12-17-live-content-port-taken.md). Vite answers pages and live updates through it.
  const page = createHttpServer()
  await new Promise<void>((resolve) => page.listen(0, '127.0.0.1', resolve))
  const server = await createServer({
    root: dir,
    // Two workers can prepare different entry points. Each server needs its own optimized dependencies.
    cacheDir: join(dir, '.vite'),
    configFile: false,
    // A previous Vite build can leave NODE_ENV=production in this worker, disabling development systems.
    define: { 'import.meta.env.DEV': true, 'import.meta.env.PROD': false },
    logLevel: 'silent',
    plugins: [tailwindcss(), svelte(), automata()],
    resolve: {
      alias: [...debugAliases, ...liveGameAliases],
    },
    // The debug library's stand-in loaders are aliases, which the dependency optimizer does not apply: it is left out.
    optimizeDeps: { exclude: ['@mori2003/jsimgui'] },
    server: { middlewareMode: true, hmr: { server: page } },
    appType: 'spa',
  })
  page.on('request', server.middlewares)
  const url = `http://127.0.0.1:${(page.address() as AddressInfo).port}/`
  return {
    dir,
    url,
    close: async () => {
      await server.close()
      await new Promise<void>((resolve) => page.close(() => resolve()))
      rmSync(dir, { recursive: true, force: true })
    },
  }
}
