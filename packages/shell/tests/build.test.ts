// Criterion 12 of the stack move: the built shell is one `dist/index.js` with its look inside (no .css file), and
// none of the runtime packages' code is in it: a game installs each one, and GSAP's own licence stays out of this file.
import { describe, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'

const shell = fileURLToPath(new URL('../', import.meta.url))
const runtime = ['gsap', 'koota', 'nanostores', '@nanostores/persistent', 'mitt', 'smol-toml', 'zod', 'svelte']

describe('the built shell', async () => {
  const outDir = join(mkdtempSync(join(tmpdir(), 'shell-build-')), 'dist')
  await build({ root: shell, configFile: join(shell, 'vite.config.ts'), logLevel: 'silent', build: { outDir } })
  const files = readdirSync(outDir, { recursive: true }).map(String)
  const code = readFileSync(join(outDir, 'index.js'), 'utf8')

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
    for (const name of ['gsap', 'nanostores', '@nanostores/persistent', 'mitt', 'svelte', 'zod'])
      expect(from(name)).toBe(true)
    for (const spec of imported)
      expect(
        runtime.some((name) => spec === name || spec.startsWith(`${name}/`)) || spec.startsWith('@automataframework/'),
      ).toBe(true)
  })
})
