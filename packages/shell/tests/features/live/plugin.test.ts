// Step 9 criterion 8: while a game runs with `npm run dev`, a changed content file of the game's own kind (or of no
// kind's shape) is sent to the page; a framework file loads the page again; a file the game does not list is ignored.
// And none of it is in a game's build (`apply: 'serve'`).
import { memorySync, kind } from '@automataframework/core'
import { z } from 'zod'
import { describe, expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { changeOf, frameworkKinds, liveContent, lookAgainAfter } from '../../../src/live/plugin.ts'
import { contentEvent } from '../../../src/live/event.ts'
import { shellKinds } from '../../../src/kinds.ts'

/** A game folder with a few files listed, and one that is not. */
function game(): string {
  const root = mkdtempSync(join(tmpdir(), 'live-plugin-'))
  for (const folder of ['public/content/kinds', 'public/screens', 'public/config'])
    mkdirSync(join(root, folder), { recursive: true })
  const listed = {
    format: 1,
    id: 'made',
    kinds: [{ kind: 'level', path: 'content/kinds/level.json' }],
    content: [
      { id: 'level', kind: 'level', path: 'content/level.json' },
      { id: 'tunes', kind: 'tunes', path: 'content/tunes.json' },
      { id: 'menu', kind: 'screen', path: 'screens/menu.json' },
      { id: 'controls', kind: 'controls', path: 'config/controls.json' },
      { id: 'page', kind: 'page', path: 'config/page.json' },
    ],
  }
  writeFileSync(join(root, 'public/automata.json'), JSON.stringify(listed))
  for (const path of ['content/level.json', 'content/tunes.json', 'content/notes.json', 'screens/menu.json'])
    writeFileSync(join(root, 'public', path), `{ "id": "${path}" }`)
  return root
}

/** A stand-in for Vite's dev server: what it is sent, and its watcher's listeners. */
function standIn() {
  const sent: unknown[] = []
  const listeners: Record<string, ((path: string) => void)[]> = {}
  return {
    sent,
    heard: (event: string, path: string) => listeners[event]?.forEach((listener) => listener(path)),
    server: {
      middlewares: { use() {} },
      ws: { send: (message: unknown) => sent.push(message) },
      watcher: { on: (event: string, listener: (path: string) => void) => (listeners[event] ??= []).push(listener) },
    },
  }
}

describe('what a changed file asks of the page', () => {
  const root = game()
  test("a file of the game's own kind, or of a kind with no shape, is sent with its id, path and text", () => {
    expect(changeOf(root, join(root, 'public/content/level.json'))).toEqual({
      send: { id: 'level', path: 'content/level.json', text: '{ "id": "content/level.json" }' },
    })
    expect(changeOf(root, join(root, 'public/content/tunes.json'))).toEqual({
      send: { id: 'tunes', path: 'content/tunes.json', text: '{ "id": "content/tunes.json" }' },
    })
  })
  test('a framework file, or a kind file, loads the page again', () => {
    for (const path of ['screens/menu.json', 'config/controls.json', 'config/page.json', 'content/kinds/level.json'])
      expect(changeOf(root, join(root, 'public', path))).toBe('reload')
  })
  test('held edits in the working folder do not reach the page', () => {
    expect(changeOf(root, join(root, '.automata/held/more-coins.json'))).toBeUndefined()
  })
  test('a file the game does not list, automata.json (the words plugin reloads for it) and a file outside public/ are ignored', () => {
    for (const path of ['public/content/notes.json', 'public/automata.json', 'src/game.ts'])
      expect(changeOf(root, join(root, path))).toBeUndefined()
  })
  // Written out in the plugin, which runs in Node at the dev server and so does not load the shell's schemas.
  test("the framework kinds it reloads for are the shell's and core's own, no more and no fewer", () => {
    const framework = new Set([...Object.keys(shellKinds), 'controls', 'episodes'])
    expect([...frameworkKinds].toSorted()).toEqual([...framework].toSorted())
  })
})

describe('the plugin on a stand-in server', () => {
  test('sends a content change as its event, loads the page for a framework file, and ignores the rest', () => {
    const root = game()
    const plugin = liveContent({ root })
    const { sent, heard, server } = standIn()
    ;(plugin.configureServer as (server: unknown) => void)(server)
    heard('change', join(root, 'public/content/level.json'))
    heard('add', join(root, 'public/screens/menu.json'))
    heard('change', join(root, 'public/content/notes.json'))
    expect(sent).toEqual([
      {
        type: 'custom',
        event: contentEvent,
        data: { id: 'level', path: 'content/level.json', text: '{ "id": "content/level.json" }' },
      },
      { type: 'full-reload' },
    ])
  })
  // Vite's watcher (chokidar) says nothing of a second change to a file within 50 ms of the first: an editor that saves
  // in two writes would leave the half file in the game. The plugin looks once more after that time.
  test('a second save the watcher says nothing of is sent too; a look that finds the same text sends nothing', async () => {
    const root = game()
    const plugin = liveContent({ root })
    const { sent, heard, server } = standIn()
    ;(plugin.configureServer as (server: unknown) => void)(server)
    const level = join(root, 'public/content/level.json')
    writeFileSync(level, '{ "id": ')
    heard('change', level)
    writeFileSync(level, '{ "id": "whole" }')
    await Bun.sleep(lookAgainAfter + 50)
    const notes = join(root, 'public/content/tunes.json')
    heard('change', notes)
    await Bun.sleep(lookAgainAfter + 50)
    expect(sent.map((message) => (message as { data: { text: string } }).data.text)).toEqual([
      '{ "id": ',
      '{ "id": "whole" }',
      '{ "id": "content/tunes.json" }',
    ])
  })
  test('a committed edit reaches the page once even if the file watcher also reports it', async () => {
    const root = game()
    const level = kind({ name: 'level', format: 1, path: 'content/{id}.json', schema: z.looseObject({}) })
    const screen = kind({ name: 'screen', format: 1, path: 'screens/{id}.json', schema: z.looseObject({}) })
    const port = memorySync(
      new Map([
        ['level', level],
        ['screen', screen],
      ]),
    )
    const plugin = liveContent({ root, sync: async () => port })
    const { sent, heard, server } = standIn()
    await (plugin.configureServer as (server: unknown) => Promise<void>)(server)
    const file = 'content/level.json'
    const value = { format: 1, id: 'level', kind: 'level', coins: 4 }
    const path = join(root, 'public', file)
    writeFileSync(path, JSON.stringify(value))
    await port.submit({
      id: 'one',
      base: 0,
      author: 'editor',
      label: 'Add level',
      ops: [{ op: 'createFile', file, value }],
    })
    expect(sent).toEqual([
      { type: 'custom', event: contentEvent, data: { id: 'level', path: file, text: JSON.stringify(value) } },
    ])
    heard('change', path)
    expect(sent).toHaveLength(1)
    const menu = 'screens/menu.json'
    await port.submit({
      id: 'two',
      base: 1,
      author: 'editor',
      label: 'Add menu',
      ops: [{ op: 'createFile', file: menu, value: { format: 1, id: 'menu', kind: 'screen' } }],
    })
    expect(sent.slice(1)).toEqual([{ type: 'full-reload' }])
    heard('change', join(root, 'public', menu))
    expect(sent).toHaveLength(2)
    await port.close()
  })

  test("runs only on the dev server, and adds the page's script that hands a change to the game", () => {
    const plugin = liveContent()
    expect(plugin.apply).toBe('serve')
    const handler = (plugin.transformIndexHtml as unknown as { handler: () => { children: string }[] }).handler
    const [script] = handler()
    expect(script?.children).toContain("from '@automataframework/shell/live'")
    expect(script?.children).toContain('import.meta.hot')
  })
})
