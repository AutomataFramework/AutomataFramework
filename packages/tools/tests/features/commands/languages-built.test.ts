// Step 7, criterion 6: a game built with the starter's own build carries each of the shell's font files and each of
// its four packs as a file of its own, so a player in English never downloads Japanese, and the page's first files
// hold no Japanese word of the shell's and no font's bytes.
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'bun:test'
import fonts from '../../../../shell/fonts/fonts.json' with { type: 'json' }
import { builtTemplate } from '../../lib/built-game.ts'

const shell = join(import.meta.dir, '..', '..', '..', '..', 'shell')
const read = (code: string): Record<string, string> =>
  JSON.parse(readFileSync(join(shell, 'messages', `${code}.json`), 'utf8'))
// English and Spanish are built into the shell's own code; the other four are packs.
const builtIn = new Set([...Object.values(read('en')), ...Object.values(read('es'))])
const packs = ['pt', 'ja', 'zh', 'ko'].map((code) => {
  // A pack's own words: those no built-in language has, and long enough to be its own.
  const own = Object.values(read(code)).filter((word) => !builtIn.has(word) && word.length > 6)
  return { code, own }
})
/** The word as a built file may hold it: as written, or with each letter past ASCII written as `\uXXXX`. */
const held = (code: string, word: string): boolean =>
  code.includes(word) ||
  code.includes(word.replace(/[^\0-\x7f]/g, (letter) => `\\u${letter.charCodeAt(0).toString(16).padStart(4, '0')}`))

test('each font and each pack of a built game is a file of its own, and the first files hold neither', async () => {
  const dir = join(await builtTemplate(), 'dist')
  const assets = readdirSync(join(dir, 'assets'))
  const sums = new Map(
    assets.map((name) => [
      createHash('sha256')
        .update(readFileSync(join(dir, 'assets', name)))
        .digest('hex'),
      name,
    ]),
  )
  for (const font of fonts) expect(sums.get(font.sha256), font.file).toBeDefined()

  const scripts = assets.filter((name) => name.endsWith('.js'))
  const code = new Map(scripts.map((name) => [name, readFileSync(join(dir, 'assets', name), 'utf8')]))
  const homes = packs.map(({ code: language, own }) => {
    // A file is a pack's home when it holds most of the pack's own words, not one that a longer word happens to hold.
    const home = scripts.filter(
      (name) => own.filter((word) => held(code.get(name) ?? '', word)).length > own.length / 2,
    )
    expect(home, language).toHaveLength(1)
    return home[0]
  })
  expect(new Set(homes).size).toBe(packs.length)

  // The files the page loads first: its scripts, its preloads and its styles, as index.html names them.
  const page = readFileSync(join(dir, 'index.html'), 'utf8')
  const first = [...page.matchAll(/(?:src|href)="\/?(?:\.\/)?assets\/([^"]+)"/g)].map((found) => found[1] ?? '')
  expect(first.some((name) => name.endsWith('.js'))).toBe(true)
  const japanese = packs.find((pack) => pack.code === 'ja')?.own ?? []
  for (const name of first) {
    expect(homes, name).not.toContain(name)
    const text = readFileSync(join(dir, 'assets', name), 'utf8')
    expect(
      japanese.filter((word) => held(text, word)),
      name,
    ).toEqual([])
    expect(text, name).not.toContain('data:font')
    expect(name).not.toEndWith('.woff2')
  }
}, 180_000)
