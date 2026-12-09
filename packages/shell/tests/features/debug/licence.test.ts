// Criterion 21 (N10): a game's build keeps the debug library's licence line atop each chunk that holds it. A game from
// npm gets the library from the shell's dist/ chunks, whose ids say nothing of "jsimgui": there the line atop the
// chunk is the only sign, so these cases drive the plugin's two hooks with both kinds of module.
import { expect, test } from 'bun:test'
import { debugLicence, keepDebugLicence } from '../../../src/features/debug/licence.ts'

type Chunk = { type: 'chunk'; code: string; moduleIds: string[] }

/** Runs the plugin over modules as a build would, then over one chunk per module, and gives back each chunk's code. */
function built(modules: Record<string, string>): string[] {
  const plugin = keepDebugLicence()
  const transform = plugin.transform as (code: string, id: string) => void
  const generateBundle = plugin.generateBundle as (options: unknown, bundle: Record<string, Chunk>) => void
  for (const [id, code] of Object.entries(modules)) transform(code, id)
  const bundle: Record<string, Chunk> = {}
  // The minifier has dropped every comment by now.
  for (const [id, code] of Object.entries(modules))
    bundle[id] = { type: 'chunk', code: code.replace(debugLicence, '').trimStart(), moduleIds: [id] }
  generateBundle({}, bundle)
  return Object.values(bundle).map((chunk) => chunk.code)
}

test("from npm: a shell dist/ chunk that starts with the line, its id naming no 'jsimgui', keeps the line", () => {
  const [chunk] = built({
    '/game/node_modules/@automataframework/shell/dist/chunk-a1b2.js': `${debugLicence}\nvar G=1`,
  })
  expect(chunk?.startsWith(debugLicence)).toBe(true)
})

test('from source: a module of the library itself keeps the line', () => {
  const [chunk] = built({ '/repo/node_modules/jsimgui/mod.js': 'export const ImGui = {}' })
  expect(chunk?.startsWith(debugLicence)).toBe(true)
})

test("a chunk with none of the library's code gets no line", () => {
  const [chunk] = built({ '/game/src/main.ts': 'console.log(1)' })
  expect(chunk).toBe('console.log(1)')
})

test('a chunk that already starts with a kept comment does not get the line twice', () => {
  const plugin = keepDebugLicence()
  ;(plugin.transform as (code: string, id: string) => void)('x', '/repo/node_modules/jsimgui/mod.js')
  const bundle = { a: { type: 'chunk', code: `${debugLicence}\nx`, moduleIds: ['/repo/node_modules/jsimgui/mod.js'] } }
  ;(plugin.generateBundle as (options: unknown, bundle: Record<string, Chunk>) => void)({}, bundle as never)
  expect(bundle.a.code.split(debugLicence).length - 1).toBe(1)
})
