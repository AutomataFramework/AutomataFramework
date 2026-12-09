import { expect, test } from 'bun:test'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fontLetters } from '../scripts/font-letters.ts'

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

test('the folder holds the files fonts.json names, the licence and the letters files, and nothing else', () => {
  const expected = [...list().map((font) => font.file), 'OFL.txt', 'fonts.json']
  for (const language of languages) expected.push(`letters-${language}.txt`)
  expect(readdirSync(fonts).toSorted()).toEqual(expected.toSorted())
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

const lettersOf = (language: string): Set<string> =>
  new Set(readFileSync(join(fonts, `letters-${language}.txt`), 'utf8').replaceAll('\n', ''))

test('the font reader reads what a cut holds: Latin has A and no あ, Japanese has both', () => {
  const latin = fontLetters(readFileSync(join(fonts, 'noto-sans-latin.woff2')))
  const japanese = fontLetters(readFileSync(join(fonts, 'noto-sans-ja-400.woff2')))
  expect([latin.has(0x41), latin.has(0x3042), japanese.has(0x41), japanese.has(0x3042)]).toEqual([
    true,
    false,
    true,
    true,
  ])
})

test.each(languages)("%s's letters file lists exactly the letters each of its two cut files holds", (language) => {
  const listed = [...lettersOf(language)].map((letter) => letter.codePointAt(0) ?? 0).toSorted((a, b) => a - b)
  for (const font of list().filter((file) => file.language === language)) {
    const held = [...fontLetters(readFileSync(join(fonts, font.file)))]
      .filter((point) => point >= 0x20)
      .toSorted((a, b) => a - b)
    const notHeld = listed.filter((point) => !held.includes(point)).map((point) => point.toString(16))
    const notListed = held.filter((point) => !listed.includes(point)).map((point) => point.toString(16))
    expect({ file: font.file, notHeld, notListed }).toEqual({ file: font.file, notHeld: [], notListed: [] })
  }
})

test.each(languages)("%s's letters file holds its standard list and every letter of the shell's pack", (language) => {
  const letters = lettersOf(language)
  expect(letters.size).toBeGreaterThanOrEqual(atLeast[language])
  // The pack itself is checked by tests/features/words/packs.test.ts; here only its letters. A missing pack fails.
  const pack = JSON.parse(readFileSync(join(root, 'messages', `${language}.json`), 'utf8')) as Record<string, string>
  const words = Object.entries(pack)
    .filter(([name]) => !name.startsWith('$'))
    .map(([, word]) => word)
  const missing = [...new Set(words.join(''))].filter((letter) => letter.trim() && !letters.has(letter))
  expect(missing).toEqual([])
})
