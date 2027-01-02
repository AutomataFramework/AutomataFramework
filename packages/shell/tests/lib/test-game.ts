// The test game, built the way a game's own `npm run build` builds it, and served on this computer only.
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { type Server, createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { dirname, extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import tailwindcss from '@tailwindcss/vite'
import { build, type Alias, type Plugin } from 'vite'
import { unifyBuild } from '../../../../scripts/characterization/unify-build.ts'
import { debugAliases } from '../../vite.config.ts'
import { automata } from '../../src/vite.ts'

const packages = fileURLToPath(new URL('../../../', import.meta.url))
export const gameDir = fileURLToPath(new URL('../fixtures/test-game/', import.meta.url))
/**
 * Held while one worker builds the test game. The build writes the game's words into its own folder's node_modules, so
 * two workers building at once read each other's half-written files.
 */
export const lockPath = join(gameDir, 'node_modules', '.automata-build-lock')
/** A lock older than this was left by a worker that died: no build of the test game takes so long. */
const staleAfter = 5 * 60_000

/** Runs `job` while holding the lock folder `lock`, so jobs in other workers (other processes) wait their turn. */
export async function oneAtATime<Result>(lock: string, job: () => Promise<Result>): Promise<Result> {
  mkdirSync(dirname(lock), { recursive: true })
  for (;;) {
    try {
      mkdirSync(lock)
      break
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
      const age = Date.now() - (statSync(lock, { throwIfNoEntry: false })?.mtimeMs ?? Date.now())
      if (age > staleAfter) rmSync(lock, { recursive: true, force: true })
      // oxlint-disable-next-line no-await-in-loop -- waiting for the other worker is the point
      else await new Promise((done) => setTimeout(done, 50))
    }
  }
  try {
    return await job()
  } finally {
    rmSync(lock, { recursive: true, force: true })
  }
}

const at = (path: string): string => join(packages, path)

export const buildGameAliases = [
  ...['base-figures', 'characters', 'worlds', 'physics'].map((name) => ({
    find: new RegExp('^@automataframework/' + name + '$'),
    replacement: at(name + '/src/index.ts'),
  })),
  { find: /^@automataframework\/characters\/draw$/, replacement: at('characters/src/draw.ts') },
  { find: '@automataframework/extensions', replacement: at('extensions/src/entries') },
  { find: '@automataframework/shell/kit', replacement: at('shell/src/kit.ts') },
  { find: /^@automataframework\/core\/browser$/, replacement: at('core/src/browser.ts') },
  { find: /^@automataframework\/core\/render$/, replacement: at('core/src/render.ts') },
  { find: /^@automataframework\/core$/, replacement: at('core/src/index.ts') },
  { find: /^@automataframework\/2d\/shaders$/, replacement: at('2d/src/shaders.ts') },
  { find: /^@automataframework\/2d$/, replacement: at('2d/src/index.ts') },
  { find: /^@automataframework\/3d\/(scene|look)$/, replacement: at('3d/src/$1.ts') },
  { find: /^@automataframework\/3d$/, replacement: at('3d/src/index.ts') },
  { find: /^@automataframework\/rooms\/same-browser$/, replacement: at('rooms/src/same-browser.ts') },
  { find: /^@automataframework\/shell$/, replacement: at('shell/src/index.ts') },
]

const types: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
}

/** Builds the test game into a new folder and returns it. The packages are read from their source, not from `dist/`. */
export async function buildTestGame(): Promise<string> {
  const outDir = join(mkdtempSync(join(tmpdir(), 'shell-game-')), 'dist')
  await oneAtATime(lockPath, () => buildGame(gameDir, outDir, join(gameDir, 'vite.config.ts')))
  return outDir
}

/**
 * Builds a game folder into `outDir` as its own `npm run build` does, with the packages read from their source. With no
 * config file it takes the starter's own: relative paths and `automata()`.
 */
export async function buildGame(
  root: string,
  outDir: string,
  configFile?: string,
  aliases: Alias[] = [],
  modules?: Set<string>,
): Promise<void> {
  await build({
    root,
    configFile: configFile ?? false,
    ...(process.env.TEST_WORKER_INDEX && { mode: 'test' }),
    ...(configFile ? {} : { base: './' }),
    logLevel: 'silent',
    plugins: [
      tailwindcss(),
      modules && {
        name: 'starter-modules',
        generateBundle(_, chunks) {
          for (const chunk of Object.values(chunks)) {
            if (chunk.type === 'chunk') for (const id of chunk.moduleIds) modules.add(id.replaceAll('\\', '/'))
          }
          // Tree shaking can remove the math entry that identifies its original importer.
          for (const id of this.getModuleIds()) {
            if (!id.replaceAll('\\', '/').includes('/node_modules/math/')) continue
            const info = this.getModuleInfo(id)!
            for (const importer of [...info.importers, ...info.dynamicImporters])
              if (!/\/node_modules\/(math|@pmndrs\/klipp\/dist\/core)\//.test(importer.replaceAll('\\', '/')))
                throw Error('Unexpected starter import of math from ' + importer)
          }
        },
      },
      ...(configFile ? [] : [svelte(), automata()]),
      process.env.AUTOMATA_CHARACTERIZE === '1' && characterization,
      process.env.AUTOMATA_UNIFY === '1' && { name: 'unify', enforce: 'pre', transform: unifyBuild },
    ],
    resolve: {
      alias: [...debugAliases, ...aliases, ...buildGameAliases],
    },
    build: { outDir, emptyOutDir: true },
  })
}

// Only the recorder's private build hands the loaded game to a fixed tick driver before the shell starts its loop.
export const characterization = {
  name: 'characterization',
  enforce: 'pre',
  transform(this: void, source, id) {
    if (id.split('?')[0]!.endsWith('/3d/src/look.ts')) {
      const anchor = 'ready?.({'
      if (!source.includes(anchor)) throw Error('Missing look controls')
      return source.replace(anchor, 'if (physical) window.activeQuality = state.activeQuality; ' + anchor)
    }
    if (id.endsWith('/3d/src/look-engine/physical/look.ts')) {
      const call = 'physicalStages(owner, passes, settings, scene, false, assets,'
      if (!source.includes(call)) throw Error('Cannot select the Modern candidate')
      return source.replace(call, call.replace('false', "new URLSearchParams(location.search).has('candidate')"))
    }
    // The recorder must discover the stage's list from cold draws, independent of the previous recording.
    if (id.endsWith('/2d/src/renderer/cards.ts')) {
      const entries = '...gpu.quadPipelines.entries'
      if (!source.includes(entries)) throw Error('Cannot disable 2D stage pipeline warmup for cold characterization')
      return source.replace(entries, "...(location.search.includes('cold') ? [] : gpu.quadPipelines.entries)")
    }
    if (!id.endsWith('/shell/src/start/start.ts')) return
    const anchor = 'const play = Object.assign(hosts, await wirePlay(hosts))'
    if (!source.includes(anchor)) throw Error('Cannot find the loaded stage for characterization')
    return (
      `import { gameStore, simulationOf as activeRun, newState, step, recordPlay, replayPlay, hashState } from '@automataframework/core'\n` +
      source.replace(
        anchor,
        `
      Object.assign(window, { corpus: { game: hosts.game, stage: hosts.stage, first,
        restoreRenderer() {
          return new Promise((resolve, reject) => {
            hosts.recover({ pause() {}, resume() {} }, resolve, () => false, reject)
            hosts.stage.canvas.dispatchEvent(new Event('automata-device-lost'))
          })
        },
        listen() {
          const simulation = activeRun(setup.own)
          for (const name of Object.keys(simulation.game)) gameStore(simulation, name)?.listen(() => {})
        },
        newState: (game, start) => newState(game, start, setup.own), step, recordPlay: (game, start, about) => recordPlay(game, start, about, setup.own), replayPlay: (game, play) => replayPlay(game, play, setup.own), hashState } })
      return
      ${anchor}`,
      )
    )
  },
} satisfies Plugin

/** Only journey copies get long rounds. The preview plays the original levels, and live edits need formatted JSON. */
export function setRoundSeconds(dir: string, seconds = 120): void {
  for (const file of ['level.json', 'level-2.json']) {
    const path = join(dir, 'content', file)
    const level = JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>
    writeFileSync(path, `${JSON.stringify({ ...level, seconds }, null, 2)}\n`)
  }
}

/** A copy of a built game, so a test can change its files without touching the others. */
export function copyOf(dir: string): string {
  const to = join(mkdtempSync(join(tmpdir(), 'shell-copy-')), 'dist')
  mkdirSync(to, { recursive: true })
  cpSync(dir, to, { recursive: true })
  return to
}

export const readIn = (dir: string, file: string): string => readFileSync(join(dir, file), 'utf8')

/** Serves a folder on this computer only. */
export function serve(dir: string): Promise<{ url: string; close(): Promise<void> }> {
  const server: Server = createServer((request, response) => {
    const path = normalize(decodeURIComponent(new URL(request.url ?? '/', 'http://x').pathname)).replace(
      /^(\.\.[/\\])+/,
      '',
    )
    let file = join(dir, path)
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html')
    if (!existsSync(file)) return void response.writeHead(404).end()
    response.writeHead(200, {
      'content-type': types[extname(file)] ?? 'application/octet-stream',
      'cache-control': 'no-store',
    })
    response.end(readFileSync(file))
  })
  return new Promise((done) =>
    server.listen(0, '127.0.0.1', () =>
      done({
        url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/`,
        // The browser may keep a connection open for later; closing the server must not wait for it.
        close: () =>
          new Promise((closed) => {
            server.close(() => closed())
            server.closeAllConnections()
          }),
      }),
    ),
  )
}
