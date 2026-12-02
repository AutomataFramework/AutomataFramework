// Criterion 12 of the stack move: the built shell is one `dist/index.js` with its look inside (no .css file), and
// none of the runtime packages' code is in it: a game installs each one. The splash moves are anime.js's (owner,
// 2026-12-01), so GSAP is gone: nothing imports it and its licence text is nowhere in the file.
import { describe, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'

const shell = fileURLToPath(new URL('../', import.meta.url))
const runtime = ['animejs', 'koota', 'nanostores', '@nanostores/persistent', 'mitt', 'smol-toml', 'zod', 'svelte']

describe('the built shell', async () => {
  const outDir = join(mkdtempSync(join(tmpdir(), 'shell-build-')), 'dist')
  await build({ root: shell, configFile: join(shell, 'vite.config.ts'), logLevel: 'silent', build: { outDir } })
  const files = readdirSync(outDir, { recursive: true }).map(String)
  const read = (file: string): string => readFileSync(join(outDir, file), 'utf8')
  const code = read('index.js')

  test('has no .css file: the look is carried inside index.js', () => {
    expect(files.filter((file) => file.endsWith('.css'))).toEqual([])
    expect(code.includes('.automata-shell')).toBe(true)
    expect(code.includes('tailwindcss v4')).toBe(true)
  })

  test('carries no code from a package: each is imported, none is copied in', () => {
    expect(code.includes('node_modules')).toBe(false)
    expect(/GreenSock|gsap\.com\/standard-license/i.test(code)).toBe(false)
    const imported = [...code.matchAll(/^import .*?["']([^"']+)["'];?$/gm)].map((m) => m[1] ?? '')
    const from = (name: string): boolean => imported.some((spec) => spec === name || spec.startsWith(`${name}/`))
    expect(imported.some((spec) => spec === 'gsap' || spec.startsWith('gsap/'))).toBe(false)
    for (const name of ['animejs', 'nanostores', '@nanostores/persistent', 'mitt', 'svelte', 'zod'])
      expect(from(name)).toBe(true)
    for (const spec of imported)
      expect(
        runtime.some((name) => spec === name || spec.startsWith(`${name}/`)) || spec.startsWith('@automataframework/'),
      ).toBe(true)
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
})
