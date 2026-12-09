// Makes the shell's one font, Noto Sans, into `fonts/`: the Latin letters whole, and Japanese, Chinese and Korean
// each cut to that language's everyday letters, two weights each. Run by hand, with Node 24 (its text decoders know
// the three old encodings, and it reads `font-letters.ts` as it is): `node packages/shell/scripts/make-fonts.mjs`. It fetches its tool and its sources by
// exact version into a folder outside the repo, so no package of ours depends on them; the files it makes are kept
// in git, and `tests/fonts.test.ts` fails when one differs from `fonts/fonts.json`.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { fontLetters } from './font-letters.ts'

const tools = {
  'subset-font': '2.10.0',
  '@fontsource-variable/noto-sans': '5.3.1',
  '@expo-google-fonts/noto-sans-jp': '0.4.4',
  '@expo-google-fonts/noto-sans-sc': '0.4.4',
  '@expo-google-fonts/noto-sans-kr': '0.4.4',
}

// Each country's own first list of everyday letters, as rows of its old two-byte encoding (EUC: the row and the
// cell each plus 0xA0): the signs and kana or Hangul rows, then the letters' rows.
const languages = {
  ja: {
    family: 'Noto Sans JP',
    source: 'noto-sans-jp',
    file: 'NotoSansJP',
    encoding: 'euc-jp',
    rows: [
      [1, 5],
      [16, 47],
    ],
  },
  zh: {
    family: 'Noto Sans SC',
    source: 'noto-sans-sc',
    file: 'NotoSansSC',
    encoding: 'gb2312',
    rows: [
      [1, 9],
      [16, 55],
    ],
  },
  ko: {
    family: 'Noto Sans KR',
    source: 'noto-sans-kr',
    file: 'NotoSansKR',
    encoding: 'euc-kr',
    rows: [
      [1, 9],
      [16, 40],
    ],
  },
}
const weights = { 400: 'Regular', 700: 'Bold' }

const shell = fileURLToPath(new URL('..', import.meta.url))
const out = join(shell, 'fonts')
const work = join(tmpdir(), 'automata-make-fonts')

/** Every letter of a standard list, decoded from its rows by Node's own decoder. */
function standardLetters({ encoding, rows }) {
  const decoder = new TextDecoder(encoding, { fatal: true })
  const letters = []
  for (const [first, last] of rows)
    for (let row = first; row <= last; row++)
      for (let cell = 1; cell <= 94; cell++) {
        try {
          const letter = decoder.decode(new Uint8Array([0xa0 + row, 0xa0 + cell]))
          if (letter !== '�') letters.push(letter)
        } catch {
          // An empty cell of the table.
        }
      }
  return letters
}

/** The letters a language's cut is asked for: its standard list, plain ASCII, and every letter of the shell's pack. */
function lettersOf(code, language) {
  const ascii = Array.from({ length: 0x7f - 0x20 }, (_, index) => String.fromCodePoint(0x20 + index))
  const packFile = join(shell, 'messages', `${code}.json`)
  const pack = existsSync(packFile) ? Object.values(JSON.parse(readFileSync(packFile, 'utf8'))).join('') : ''
  const letters = new Set([...standardLetters(language), ...ascii, ...pack])
  letters.delete('\n')
  return [...letters].toSorted((a, b) => a.codePointAt(0) - b.codePointAt(0))
}

/**
 * What a language's two cut files really hold, one line per 64 letters so the file reads in a diff. A letter asked
 * for that the source font lacks is not held, so it is not listed; the two weights must hold the same letters.
 */
function heldLines(code) {
  const [regular, bold] = Object.keys(weights).map((weight) =>
    [...fontLetters(readFileSync(join(out, `noto-sans-${code}-${weight}.woff2`)))]
      .filter((point) => point >= 0x20)
      .toSorted((a, b) => a - b),
  )
  if (regular.join() !== bold.join()) throw new Error(`The two ${code} cuts hold different letters.`)
  const letters = regular.map((point) => String.fromCodePoint(point))
  const rows = []
  for (let index = 0; index < letters.length; index += 64) rows.push(letters.slice(index, index + 64).join(''))
  return `${rows.join('\n')}\n`
}

function describe(file, entry) {
  const bytes = readFileSync(join(out, file))
  return {
    file,
    ...entry,
    bytes: bytes.length,
    sha256: createHash('sha256').update(bytes).digest('hex'),
  }
}

mkdirSync(work, { recursive: true })
const pins = Object.entries(tools).map(([name, version]) => `${name}@${version}`)
execFileSync('npm', ['install', '--prefix', work, '--no-save', '--no-package-lock', '--ignore-scripts', ...pins], {
  stdio: 'inherit',
})
const modules = join(work, 'node_modules')
const subsetFont = createRequire(join(work, 'index.js'))('subset-font')

mkdirSync(out, { recursive: true })
const fonts = []

// The Latin letters, whole: the upright variable file's two ranges.
const latin = join(modules, '@fontsource-variable/noto-sans')
const ranges = JSON.parse(readFileSync(join(latin, 'unicode.json'), 'utf8'))
for (const range of ['latin', 'latin-ext']) {
  const file = `noto-sans-${range}.woff2`
  copyFileSync(join(latin, 'files', `noto-sans-${range}-wght-normal.woff2`), join(out, file))
  fonts.push(
    describe(file, {
      family: 'Noto Sans',
      weight: '100 900',
      unicodeRange: ranges[range],
    }),
  )
}

/** Cuts one weight of a language's family to its letters and writes it. */
async function cut(code, language, letters, weight, name) {
  const source = readFileSync(
    join(modules, '@expo-google-fonts', language.source, `${weight}${name}`, `${language.file}_${weight}${name}.ttf`),
  )
  const file = `noto-sans-${code}-${weight}.woff2`
  writeFileSync(join(out, file), await subsetFont(source, letters.join(''), { targetFormat: 'woff2' }))
  return describe(file, { family: language.family, weight, language: code })
}

const cuts = Object.entries(languages).flatMap(([code, language]) => {
  const letters = lettersOf(code, language)
  return Object.entries(weights).map(([weight, name]) => cut(code, language, letters, weight, name))
})
fonts.push(...(await Promise.all(cuts)))
for (const code of Object.keys(languages)) writeFileSync(join(out, `letters-${code}.txt`), heldLines(code))

// One licence, OFL 1.1, with each source's own copyright line above it.
const licence = (file) => readFileSync(file, 'utf8').trimEnd()
writeFileSync(
  join(out, 'OFL.txt'),
  [
    'Noto Sans (the Latin files), from @fontsource-variable/noto-sans 5.3.1:',
    '',
    licence(join(latin, 'LICENSE')),
    '',
    '===========================================================',
    '',
    'Noto Sans JP, SC and KR (the Japanese, Chinese and Korean files, cut), from @expo-google-fonts 0.4.4:',
    '',
    licence(join(modules, '@expo-google-fonts/noto-sans-jp/LICENSE_FONT')),
    '',
  ].join('\n'),
)
writeFileSync(join(out, 'fonts.json'), `${JSON.stringify(fonts, null, 2)}\n`)
for (const font of fonts) console.log(`${font.file}\t${font.bytes}`)
