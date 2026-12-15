// The test game run the way a person making a game runs it, `npm run dev` (Vite's dev server), on a copy of its folder
// so a journey can change its files. The packages are read from their source, as `buildGame` reads them.
import { cpSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import tailwindcss from '@tailwindcss/vite'
import { createServer } from 'vite'
import { debugAliases } from '../../vite.config.ts'
import { automata } from '../../src/vite.ts'
import { gameDir } from './test-game.ts'

const packages = fileURLToPath(new URL('../../../', import.meta.url))
const shellDir = join(packages, 'shell')
const at = (path: string): string => join(packages, path)

/** Starts the dev server on a fresh copy of the test game. `dir` is the copy, whose `public/` a journey may change. */
export async function devGame(): Promise<{ dir: string; url: string; close(): Promise<void> }> {
  // Under the shell, so the copy finds the same packages the test game does, but not in a node_modules folder, whose
  // files Vite's watcher never looks at. `dist/` keeps it out of git.
  const copies = join(shellDir, 'tests', 'fixtures', 'dist')
  mkdirSync(copies, { recursive: true })
  const dir = mkdtempSync(join(copies, 'live-game-'))
  cpSync(gameDir, dir, { recursive: true, filter: (path) => !path.includes('node_modules') })
  const server = await createServer({
    root: dir,
    configFile: false,
    logLevel: 'silent',
    plugins: [tailwindcss(), svelte(), automata()],
    resolve: {
      alias: [
        ...debugAliases,
        { find: /^@automataframework\/core\/browser$/, replacement: at('core/src/browser.ts') },
        { find: /^@automataframework\/core$/, replacement: at('core/src/index.ts') },
        { find: /^@automataframework\/2d$/, replacement: at('2d/src/index.ts') },
        { find: /^@automataframework\/shell\/live$/, replacement: at('shell/src/live.ts') },
        { find: /^@automataframework\/shell$/, replacement: at('shell/src/index.ts') },
      ],
    },
    // The debug library's stand-in loaders are aliases, which the dependency optimizer does not apply: it is left out.
    optimizeDeps: { exclude: ['@mori2003/jsimgui'] },
    server: { host: '127.0.0.1', port: 0, strictPort: false },
  })
  await server.listen()
  const url = server.resolvedUrls?.local[0] ?? ''
  return {
    dir,
    url,
    close: async () => {
      await server.close()
      rmSync(dir, { recursive: true, force: true })
    },
  }
}
