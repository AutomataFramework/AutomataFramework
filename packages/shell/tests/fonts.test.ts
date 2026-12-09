import { expect, test } from 'bun:test'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

// The shell's one font, Noto Sans, in the files `scripts/make-fonts.mjs` made (step 7, criterion 6).
const root = join(import.meta.dir, '..')
const fonts = join(root, 'fonts')

interface FontFile {
  file: string
  family: string
  weight: string
  language?: string
  unicodeRange?: string
  bytes: number
  sha256: string
}

const list = (): FontFile[] => JSON.parse(readFileSync(join(fonts, 'fonts.json'), 'utf8')) as FontFile[]
const cut = {
  ja: 'Noto Sans JP',
  zh: 'Noto Sans SC',
  ko: 'Noto Sans KR',
} as const
const languages = Object.keys(cut) as (keyof typeof cut)[]

test('every font file is the one fonts.json names, byte for byte', () => {
  expect(list().length).toBe(8)
  for (const font of list()) {
    const bytes = readFileSync(join(fonts, font.file))
    expect({ file: font.file, bytes: bytes.length }).toEqual({
      file: font.file,
      bytes: font.bytes,
    })
    expect({
      file: font.file,
      sha256: createHash('sha256').update(bytes).digest('hex'),
    }).toEqual({
      file: font.file,
      sha256: font.sha256,
    })
  }
})

test('the licence text sits beside the fonts', () => {
  expect(readFileSync(join(fonts, 'OFL.txt'), 'utf8')).toContain('SIL OPEN FONT LICENSE')
})

test('the Latin letters are two files of Noto Sans, under 250,000 bytes together', () => {
  const latin = list().filter((font) => font.language === undefined)
  expect(latin.map((font) => font.family)).toEqual(['Noto Sans', 'Noto Sans'])
  for (const font of latin) expect(font.unicodeRange).toMatch(/^U\+/)
  expect(latin.reduce((sum, font) => sum + font.bytes, 0)).toBeLessThanOrEqual(250_000)
})

test.each(languages)('%s is two weights of its own family, under 1,500,000 bytes together', (language) => {
  const files = list().filter((font) => font.language === language)
  expect(files.map((font) => [font.family, font.weight])).toEqual([
    [cut[language], '400'],
    [cut[language], '700'],
  ])
  expect(files.reduce((sum, font) => sum + font.bytes, 0)).toBeLessThanOrEqual(1_500_000)
})

// The standard lists' sizes, so a cut that lost its rows fails here and not on a player's screen.
const atLeast = { ja: 2_965, zh: 3_755, ko: 2_350 }

test.each(languages)("%s's letters file holds its standard list and every letter of the shell's pack", (language) => {
  const letters = new Set(readFileSync(join(fonts, `letters-${language}.txt`), 'utf8').replaceAll('\n', ''))
  expect(letters.size).toBeGreaterThanOrEqual(atLeast[language])
  const pack = join(root, 'messages', `${language}.json`)
  // The pack itself is checked by tests/features/words/packs.test.ts; here only its letters.
  if (!existsSync(pack)) return
  const words = Object.entries(JSON.parse(readFileSync(pack, 'utf8')) as Record<string, string>)
    .filter(([name]) => !name.startsWith('$'))
    .map(([, word]) => word)
  const missing = [...new Set(words.join(''))].filter((letter) => letter.trim() && !letters.has(letter))
  expect(missing).toEqual([])
})
