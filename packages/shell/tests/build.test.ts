// Criterion 12 of the stack move: the built shell is one `dist/index.js` with its look inside (no .css file), and
// none of the runtime packages' code is in it: a game installs each one. The splash moves are anime.js's (owner,
// 2026-12-01), so GSAP is gone: nothing imports it and its licence text is nowhere in the file.
import { describe, expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdtempSync, readFileSync, readdirSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'
import { liveLanguages, liveWord } from '../src/live/words.ts'
import { buildTestGame } from './lib/test-game.ts'

const shell = fileURLToPath(new URL('../', import.meta.url))
const runtime = ['animejs', 'koota', 'nanostores', '@nanostores/persistent', 'mitt', 'zod', 'svelte', 'mediabunny']

describe('the built shell', async () => {
  const outDir = join(mkdtempSync(join(tmpdir(), 'shell-build-')), 'dist')
  await build({ root: shell, configFile: join(shell, 'vite.config.ts'), logLevel: 'silent', build: { outDir } })
  const files = readdirSync(outDir, { recursive: true }).map(String)
  const read = (file: string): string => readFileSync(join(outDir, file), 'utf8')
  const code = read('index.js')
  /** The packages a built file imports, with those of the shell's own chunks it imports (`./name.js`) followed in. */
  const packagesOf = (file: string, seen = new Set<string>()): string[] => {
    if (seen.has(file)) return []
    seen.add(file)
    const specs = [...read(file).matchAll(/^(?:import|export) .*?["']([^"']+)["'];?$/gm)].map((m) => m[1] ?? '')
    return specs.flatMap((spec) => (spec.startsWith('./') ? packagesOf(spec.slice(2), seen) : [spec]))
  }

  test('E27 · Node resolves the kit without loading browser components', () => {
    const cwd = join(outDir, '..')
    copyFileSync(join(shell, 'package.json'), join(cwd, 'package.json'))
    symlinkSync(join(shell, 'node_modules'), join(cwd, 'node_modules'), 'junction')
    // The unit suite runs before the workspace build. Resolve core to its Node-safe source.
    const core = new URL('../../core/src/index.ts', import.meta.url).href
    const script = `
      import { registerHooks } from 'node:module'
      registerHooks({ resolve(name, context, next) {
        return next(name === '@automataframework/core' ? ${JSON.stringify(core)} : name, context)
      } })
      const kit = await import('@automataframework/shell/kit')
      console.log(kit.sidesFrom2D().top)
    `
    expect(execFileSync('node', ['--input-type=module', '-e', script], { cwd, encoding: 'utf8' }).trim()).toBe('1')
  })

  test('the shell receives its stage without depending on the 2D package', () => {
    const manifest = JSON.parse(readFileSync(join(shell, 'package.json'), 'utf8'))
    expect(manifest.dependencies).not.toHaveProperty('@automataframework/2d')
    for (const file of files.filter((name) => name.endsWith('.js') && name !== 'vite.js'))
      expect(read(file), file).not.toContain('@automataframework/2d')
  })

  test('installing and importing the shell does not require rooms', () => {
    const manifest = JSON.parse(readFileSync(join(shell, 'package.json'), 'utf8'))
    const rooms = '@automataframework/rooms'
    for (const field of ['dependencies', 'peerDependencies', 'optionalDependencies'])
      expect(Object.keys(manifest[field] ?? {})).not.toContain(rooms)
    expect(packagesOf('index.js').some((name) => name === rooms || name.startsWith(rooms + '/'))).toBe(false)
  })

  test('a consumer bundler sees no room transport imports in any browser chunk', () => {
    for (const file of files.filter((name) => name.endsWith('.js') && name !== 'vite.js')) {
      expect(read(file), file).not.toMatch(
        /import\s*\(\s*['"]@(?:colyseus\/sdk|automataframework\/rooms\/same-browser)['"]/,
      )
    }
  })

  test('has no .css file: the look is carried inside index.js', () => {
    expect(files.filter((file) => file.endsWith('.css'))).toEqual([])
    expect(code.includes('.automata-shell')).toBe(true)
    expect(code.includes('tailwindcss v4')).toBe(true)
  })

  // Step 10a, edge case "a slow or failed network": the helpers and hints add no picture or font a player waits on. The
  // built files' pictures and fonts are the ones written here; a new one fails until it is added on purpose.
  test('carries only the pictures and fonts it carried before step 10a', () => {
    const media = files.filter((file) => /\.(png|jpe?g|gif|webp|avif|svg|ico|bmp|woff2?|ttf|otf|eot)$/i.test(file))
    expect(media.toSorted()).toEqual([])
  })

  // C13 of the full integration spec: every move of a shell part is on anime.js, so the look moves nothing by itself.
  test('has no CSS move in its look: no keyframes, no animation and no transition', () => {
    expect(code).not.toContain('@keyframes')
    expect(code.match(/[{;\s](animation|transition)(-[a-z]+)*\s*:/g) ?? []).toEqual([])
  })

  test('carries no code from a package: each is imported, none is copied in', () => {
    expect(code.includes('node_modules')).toBe(false)
    expect(/GreenSock|gsap\.com\/standard-license/i.test(code)).toBe(false)
    // Followed into the shell's own chunks: step 9's `kinds` entry shares `formats` with index.js as a chunk.
    const imported = packagesOf('index.js')
    const from = (name: string): boolean => imported.some((spec) => spec === name || spec.startsWith(`${name}/`))
    expect(imported.some((spec) => spec === 'gsap' || spec.startsWith('gsap/'))).toBe(false)
    for (const name of ['animejs', 'nanostores', '@nanostores/persistent', 'mitt', 'svelte', 'zod'])
      expect(from(name)).toBe(true)
    for (const spec of imported)
      expect(
        runtime.some((name) => spec === name || spec.startsWith(`${name}/`)) || spec.startsWith('@automataframework/'),
      ).toBe(true)
  })

  // Step 9 criterion 6: `automata check` reads the shell's kinds in Node, so `kinds.js` and every chunk it imports
  // reach only core and Zod, never Svelte or a screen.
  test('builds dist/kinds.js, which reaches only core and Zod, so it runs in Node', () => {
    expect(files).toContain('kinds.js')
    expect(files).toContain('live.js')
    const reached = packagesOf('kinds.js')
    expect(reached).toContain('zod')
    for (const name of reached) expect(['@automataframework/core', 'zod']).toContain(name)
  })

  test('carries the ?debug library in chunks of its own, never in index.js, and only its plain loader', () => {
    const chunks = files.filter((file) => file.endsWith('.js') && file !== 'index.js' && !file.includes('/'))
    // A line only the library's own code has.
    const library = 'jsimgui: 2D canvas context is not supported.'
    expect(code.includes(library)).toBe(false)
    expect(chunks.some((file) => read(file).includes(library))).toBe(true)
    // One loader with the library's WebAssembly inside it; the FreeType and extension ones are stand-ins.
    expect(chunks.filter((file) => file.startsWith('loader-'))).toHaveLength(1)
    // Each of those is over a megabyte; only the plain one may be here.
    expect(chunks.filter((file) => read(file).length > 1_000_000)).toHaveLength(1)
  })

  // Review finding 6 (#68): jsimgui and the Dear ImGui inside it are MIT, which asks that the notice go with every copy.
  test('ships the ?debug library with its licence: a notices file in the package, and a line atop each of its chunks', () => {
    const notices = readFileSync(join(shell, 'THIRD_PARTY_NOTICES.md'), 'utf8')
    const { files: shipped } = JSON.parse(readFileSync(join(shell, 'package.json'), 'utf8')) as { files: string[] }
    expect(shipped).toContain('THIRD_PARTY_NOTICES.md')
    for (const holder of ['Copyright (c) 2025 Mori', 'Omar Cornut']) expect(notices).toContain(holder)
    expect(notices).toContain('The above copyright notice and this permission notice shall be included')
    // `vite.js` is the Node plugin, which holds the licence line to put back in a game's build (PG-f N10), not the library.
    const library = files.filter(
      (file) =>
        file.endsWith('.js') && !['index.js', 'vite.js'].includes(file) && /jsimgui|Dear ImGui/.test(read(file)),
    )
    expect(library.length).toBeGreaterThanOrEqual(2)
    for (const file of library) expect(read(file).slice(0, 300)).toMatch(/MIT.*THIRD_PARTY_NOTICES\.md/s)
    expect(code.slice(0, 300)).not.toContain('THIRD_PARTY_NOTICES')
  })
})

// Step 9 criterion 8: the live change's page script and its card are for a game being made. A game's build carries
// neither: not the dev server's event name, not the card's words, not `live.js`. The shell itself ships `live.js`.
describe('a game built with the shell', async () => {
  const built = await buildTestGame()
  const files = readdirSync(built, { recursive: true }).map(String)
  const code = files
    .filter((file) => /\.(js|html)$/.test(file))
    .map((file) => readFileSync(join(built, file), 'utf8'))
    .join('\n')

  test('carries no live change: no event name, no card words, no live.js', () => {
    expect(code.includes('automata:content')).toBe(false)
    expect(code.includes('@automataframework/shell/live')).toBe(false)
    for (const language of liveLanguages)
      for (const name of ['fileHasMistake', 'keepsLastGoodFile'] as const)
        expect(code.includes(liveWord(language, name))).toBe(false)
    expect(files.some((file) => file.endsWith('live.js'))).toBe(false)
  })

  test('a game without online content carries no Colyseus client', () => {
    expect(code).not.toContain('@colyseus/sdk')
    expect(code).not.toContain('joinOrCreate')
  })

  test('the game is still built whole: its page and its code are there', () => {
    expect(files).toContain('index.html')
    expect(code.includes('__automata')).toBe(true)
  })
})
