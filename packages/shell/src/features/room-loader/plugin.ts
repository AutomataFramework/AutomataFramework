import { readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import type { Plugin } from 'vite'

// Only put an import in the game's module graph when its manifest asks for that transport.
export function roomLoader(options: { root?: string }): Plugin {
  let folder = ''
  return {
    name: 'automata-rooms',
    configResolved(config) {
      folder = join(options.root ?? config.root, 'public')
    },
    transformIndexHtml: {
      order: 'pre',
      handler() {
        const path = join(folder, 'automata.json')
        if (!existsSync(path)) return
        const manifest = JSON.parse(readFileSync(path, 'utf8')) as { content?: { kind: string; path: string }[] }
        const entry = manifest.content?.find((one) => one.kind === 'online')
        if (!entry) return
        const target = join(folder, entry.path)
        if (!existsSync(target)) return
        const address = JSON.parse(readFileSync(target, 'utf8')) as { sameBrowser?: boolean }
        const loader = address.sameBrowser
          ? "demo:()=>import('@automataframework/rooms/same-browser')"
          : "connect:async server=>new (await import('@colyseus/sdk')).Client(server).joinOrCreate('rooms')"
        return [
          {
            tag: 'script',
            attrs: { type: 'module' },
            children: 'globalThis.__automataRooms={' + loader + '}',
            injectTo: 'head-prepend',
          },
        ]
      },
    },
  }
}
