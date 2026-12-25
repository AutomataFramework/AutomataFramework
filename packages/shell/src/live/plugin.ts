import { readFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import type { SyncPort } from '@automataframework/core'
import type { Plugin } from 'vite'
import { deviceReports, type Preview } from './device/reports.ts'
import { findFile } from './find-file.ts'
import { type Change, contentEvent } from './event.ts'

/**
 * The framework's kinds (the shell's and core's): the shell builds its screens from these files once at the start, so
 * a change to one loads the page again. Written out, as this runs in Node and does not load the schemas.
 */
export const frameworkKinds = new Set([
  'screen',
  'select',
  'hud',
  'flow',
  'online',
  'theme',
  'credits',
  'page',
  'controls',
  'episodes',
])

/** How long after a change the plugin looks at the file once more (Vite's watcher keeps quiet for 50 ms after one). */
export const lookAgainAfter = 100

type Listed = {
  content?: { id: string; kind: string; path: string }[]
  kinds?: Record<string, string> | { path: string }[]
}

/**
 * What a change to `file` asks of the page: a content file of the game's own kind (or of a kind with no shape) is sent
 * as it is; a framework file or a kind file loads the page again; anything else is not this plugin's business
 * (`automata.json` is the words plugin's, which loads the page for it).
 */
export function changeOf(root: string, file: string): { send: Change } | 'reload' | undefined {
  const folder = join(root, 'public')
  const path = relative(folder, file).split(sep).join('/')
  if (path.startsWith('..') || path === 'automata.json') return undefined
  try {
    const listed = JSON.parse(readFileSync(join(folder, 'automata.json'), 'utf8')) as Listed
    // Format 1 listed the game's own kinds, and format 2 names each one's file.
    if (Object.values(listed.kinds ?? {}).some((own) => (typeof own === 'string' ? own : own.path) === path))
      return 'reload'
    const entry = listed.content?.find((one) => one.path === path)
    if (!entry) return undefined
    if (frameworkKinds.has(entry.kind)) return 'reload'
    return { send: { id: entry.id, path, text: readFileSync(file, 'utf8') } }
  } catch {
    // A list that is not JSON yet, or a file gone as it was read: the next save says what to do.
    return undefined
  }
}

/** What the plugin adds to the page: hands each change to the game (`@automataframework/shell/live`). */
const pageScript = `import { startLive } from '@automataframework/shell/live'\nif (import.meta.hot) startLive(import.meta.hot)`

/**
 * The live change (a Plugin, and an Adapter from the dev server's file watch to the game's `changeContent` port): while
 * a game runs with `npm run dev`, and only then, a saved content file shows in the running game with no page load, and a
 * file with a mistake shows a card over the game. Never in a game's build.
 */
export function liveContent(options: { root?: string; sync?: (root: string) => Promise<SyncPort> } = {}): Plugin {
  let root = options.root ?? process.cwd()
  let preview: Preview | undefined
  return {
    name: 'automata-live',
    apply: 'serve',
    configResolved(config) {
      root = options.root ?? config.root
    },
    configureServer(server) {
      preview = (server.httpServer as { automataPreview?: Preview } | null)?.automataPreview
      if (preview) server.ws.on('automata:report', deviceReports(preview, setTimeout))
      const last = new Map<string, string>()
      function send(change: Change) {
        if (last.get(change.path) === change.text) return
        last.set(change.path, change.text)
        server.ws.send({ type: 'custom', event: contentEvent, data: change })
      }
      server.middlewares.use('/__automata/locate', (request, response, next) => {
        if (preview && !preview.guard(request, 'read')) {
          response.writeHead(403).end('Open the current address from the terminal.')
          return
        }
        const uid = new URL(request.url ?? '/', 'http://localhost').searchParams.get('uid')
        const lookup = uid?.startsWith('uid://') ? findFile(join(root, 'public'), uid) : Promise.resolve(undefined)
        void lookup
          .then((key) => {
            response.setHeader('Cache-Control', 'no-store')
            response.setHeader('Content-Type', 'application/json')
            response.end(JSON.stringify(key ?? null))
          })
          .catch(next)
      })
      function reload(file: string) {
        try {
          const text = readFileSync(file, 'utf8')
          if (last.get(file) === text) return
          last.set(file, text)
        } catch {
          last.delete(file)
        }
        server.ws.send({ type: 'full-reload' })
      }
      const heard = (file: string): void => {
        const change = changeOf(root, file)
        if (change === 'reload') return reload(file)
        if (!change) return
        send(change.send)
        // The watcher says nothing of a second save within 50 ms of this one (an editor's second write): look once more.
        setTimeout(() => {
          const again = changeOf(root, file)
          if (again && again !== 'reload' && again.send.text !== change.send.text) send(again.send)
        }, lookAgainAfter)
      }
      server.watcher.on('add', heard)
      server.watcher.on('change', heard)
      // The file watcher also sends incomplete saves so the page can explain a parse error.
      if (options.sync)
        return options.sync(root).then(async (port) => {
          server.httpServer?.once('close', () => {
            void port.close()
          })
          await port.open(root)
          port.subscribe((event) => {
            if (event.type !== 'committed') return
            const paths = new Set(
              event.committed.transaction.ops.flatMap((op) => (op.op === 'renameFile' ? [op.file, op.to] : [op.file])),
            )
            for (const path of paths) {
              const file = join(root, 'public', path)
              const change = changeOf(root, file)
              if (change === 'reload') reload(file)
              else if (change) send(change.send)
            }
          })
        })
    },
    transformIndexHtml: {
      order: 'pre',
      handler: () => [
        { tag: 'script', attrs: { type: 'module' }, children: pageScript, injectTo: 'head' },
        {
          tag: 'script',
          children:
            "globalThis.__automataLocate = async uid => (await (await fetch('/__automata/locate?uid=' + encodeURIComponent(uid))).json()) ?? undefined",
          injectTo: 'head-prepend',
        },
        { tag: 'meta', attrs: { name: 'automata-dev', content: preview ? 'preview' : 'true' }, injectTo: 'head' },
      ],
    },
  }
}
