import { expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createWords } from '../../../src/words/words.ts'
import { compileWords as compileGameWords } from '../../../src/words/plugin.ts'
import { shellMessages } from '../../../src/words/built-in.ts'
import * as shell from '../../../compiled/messages.js'
import { compileWords } from '../../../scripts/compile-words.ts'

const root = join(import.meta.dir, '../../..')
// The screens and the content files: the controls (in config/) and the levels name no words.
const folders = ['screens', 'content'].map((folder) => join(root, 'tests/fixtures/test-game/public', folder))

/** Every word a screen, hud or flow file asks for, by message name. */
function wordsAsked(): string[] {
  const found = new Set<string>()
  const walk = (value: unknown, key = ''): void => {
    if (typeof value === 'string' && ['title', 'above', 'label', 'words', 'ask'].includes(key)) {
      found.add(value)
      if (key === 'ask') for (const extra of ['Body', 'Yes']) found.add(`${value}${extra}`)
    } else if (Array.isArray(value)) for (const v of value) walk(v, key === 'levels' ? 'label' : key)
    else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) walk(v, k)
  }
  for (const folder of folders)
    for (const name of readdirSync(folder).filter((f) => f.endsWith('.json') && f !== 'level.json')) {
      walk(JSON.parse(readFileSync(join(folder, name), 'utf8')))
    }
  return [...found].toSorted()
}

// Words that are the same in Spanish as in English.
const alike = new Set(['textNormal', 'contrastNormal', 'motionNormal'])

test('Spanish changes every word on every screen of the test game', async () => {
  const out = mkdtempSync(join(tmpdir(), 'shell-words-'))
  try {
    // The test game's words, compiled as the framework's Vite plugin compiles a game's.
    expect(await compileGameWords(join(root, 'tests/fixtures/test-game'), join(out, 'paraglide'))).toBe(true)
    const game = (await import(`${out}/paraglide/messages.js`)) as Record<string, unknown>
    const language = { value: 'en' }
    const words = createWords({ game, shell }, () => language.value)
    const asked = wordsAsked()
    expect(asked.length).toBeGreaterThan(30)
    const missing = asked.filter((name) => !words.has(name))
    expect(missing).toEqual([])
    const same: string[] = []
    for (const name of asked) {
      language.value = 'en'
      const english = words.word(name, { number: 1 })
      language.value = 'es'
      if (words.word(name, { number: 1 }) === english && !alike.has(name)) same.push(name)
    }
    expect(same).toEqual([])
  } finally {
    rmSync(out, { recursive: true, force: true })
  }
})

test('a word with no Spanish shows the English, and a name nobody wrote shows the plain text or the name', () => {
  const only = {
    hello: (_i?: unknown, o?: { locale?: string }) => (o?.locale === 'es' ? 'hello' : 'hello'),
  }
  const words = createWords({ shell: only, plain: { gameName: 'My Game' } }, () => 'es')
  expect(words.word('hello')).toBe('hello')
  expect(words.word('gameName')).toBe('My Game')
  expect(words.word('nothing')).toBe('nothing')
  expect(words.has('nothing')).toBe(false)
  expect(words.word('constructor')).toBe('constructor')
  expect(words.has('toString')).toBe(false)
})

test('the built-in packs match every compiled message, including English fallback and missing inputs', () => {
  const actual = createWords({ shell: shellMessages }, () => 'en')
  const compiled = createWords({ shell: shell.m }, () => 'en')
  expect(Object.keys(shellMessages).toSorted()).toEqual(Object.keys(shell.m).toSorted())
  const english = shellWords('en')
  for (const name of Object.keys(shell.m)) {
    const inputs = Object.fromEntries([...english[name]!.matchAll(/\{(\w+)\}/g)].map(([, key]) => [key, key]))
    for (const locale of ['en', 'es', 'ja']) {
      expect(actual.word(name, inputs, locale)).toBe(compiled.word(name, inputs, locale))
      expect(actual.word(name, {}, locale)).toBe(compiled.word(name, {}, locale))
    }
  }
})

test('the compiled shell words are the ones the words files now say', async () => {
  const out = mkdtempSync(join(tmpdir(), 'shell-compiled-'))
  try {
    await compileWords(out)
    for (const file of ['messages/en.js', 'messages/es.js', 'messages.js']) {
      expect(readFileSync(join(root, 'compiled', file), 'utf8')).toBe(readFileSync(join(out, file), 'utf8'))
    }
  } finally {
    rmSync(out, { recursive: true, force: true })
  }
}, 15_000)

test('review focus 5: a word missing in Spanish shows the English one, never a blank or a key', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'shell-missing-'))
  try {
    mkdirSync(join(dir, 'project.inlang'))
    mkdirSync(join(dir, 'messages'))
    writeFileSync(
      join(dir, 'project.inlang/settings.json'),
      JSON.stringify({
        baseLocale: 'en',
        locales: ['en', 'es'],
        modules: [join(root, 'node_modules/@inlang/plugin-message-format/dist/index.js')],
        'plugin.inlang.messageFormat': {
          pathPattern: './messages/{locale}.json',
        },
      }),
    )
    writeFileSync(join(dir, 'messages/en.json'), JSON.stringify({ hello: 'Hello', bye: 'Bye' }))
    writeFileSync(join(dir, 'messages/es.json'), JSON.stringify({ bye: 'Adiós' }))
    const { compile } = await import('@inlang/paraglide-js')
    await compile({
      project: join(dir, 'project.inlang'),
      outdir: join(dir, 'out'),
      outputStructure: 'locale-modules',
      strategy: ['globalVariable', 'baseLocale'],
    })
    const game = (await import(`${dir}/out/messages.js`)) as Record<string, unknown>
    const words = createWords({ game, shell }, () => 'es')
    expect(words.word('bye')).toBe('Adiós')
    expect(words.word('hello')).toBe('Hello')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}, 15_000)

/** The shell's own words in one language, as written. */
const shellWords = (code: string): Record<string, string> => {
  const { $schema: _, ...words } = JSON.parse(readFileSync(join(root, `messages/${code}.json`), 'utf8')) as Record<
    string,
    string
  >
  return words
}

test('every shell word is written in English and in Spanish, none empty, and the page parts words differ', () => {
  const en = shellWords('en')
  const es = shellWords('es')
  expect(Object.keys(es).toSorted()).toEqual(Object.keys(en).toSorted())
  expect(Object.entries({ ...en, ...es }).filter(([, word]) => word.trim() === '')).toEqual([])
  const pageWords = [
    'pickLanguage',
    'goOn',
    'flashingTitle',
    'flashingBody',
    'flashingOk',
    'newVersion',
    'getNewVersion',
    'mayRunSlowly',
    'ok',
    'turnSideways',
    'turnSidewaysBody',
    'playUpright',
    'fullscreen',
    'graphics',
    'graphicsLow',
    'graphicsMedium',
    'graphicsHigh',
    'buzz',
    'loading',
    'close',
  ]
  expect(pageWords.filter((name) => en[name] === undefined || en[name] === es[name])).toEqual([])
})

// Step 10a S10a-1d: the slow-device page's words, one line with no reason ("graphics card" is jargon), in all six.
test('the slow-device page says it may run slowly in all six languages, and the old graphics-card words are gone', () => {
  const written = {
    en: ['This game may run slowly on this device', 'OK'],
    es: ['El juego puede ir lento en este aparato', 'Vale'],
    pt: ['O jogo pode ficar lento neste aparelho', 'Ok'],
    ja: ['この端末ではゲームの動きが遅くなることがあります', 'OK'],
    zh: ['游戏在这台设备上可能会比较慢', '好的'],
    ko: ['이 기기에서는 게임이 느릴 수 있어요', '확인'],
  }
  for (const [language, [mayRunSlowly, ok]] of Object.entries(written)) {
    const file = JSON.parse(readFileSync(join(root, `messages/${language}.json`), 'utf8')) as Record<string, string>
    expect({ language, mayRunSlowly: file.mayRunSlowly, ok: file.ok, old: file.noGraphicsCard }).toEqual({
      language,
      mayRunSlowly,
      ok,
      old: undefined,
    })
  }
})

test('the words fit every device: the sideways prompt shows on a tablet too, and the splash is skipped by keys too', () => {
  const en = JSON.parse(readFileSync(join(root, 'messages/en.json'), 'utf8')) as Record<string, string>
  const es = JSON.parse(readFileSync(join(root, 'messages/es.json'), 'utf8')) as Record<string, string>
  expect(en.turnSideways).not.toMatch(/phone/i)
  expect(es.turnSideways).not.toMatch(/tel[eé]fono/i)
  expect(en.skip).toMatch(/key/i)
  expect(es.skip).toMatch(/tecla/i)
})

test("the lookup order: the game's word, then the language's pack, then the shell's built-in words, then the plain text", () => {
  const language = { value: 'pt' }
  const packs: Record<string, Record<string, string>> = {
    pt: { settings: 'Configurações', paused: 'Pausado' },
  }
  const game = {
    paused: (_inputs: unknown, options?: { locale?: string }) => `game paused (${options?.locale})`,
  }
  const words = createWords(
    { game, shell, plain: { gameName: 'Jogo' } },
    () => language.value,
    (code) => packs[code],
  )
  expect(words.word('paused')).toBe('game paused (pt)')
  expect(words.word('settings')).toBe('Configurações')
  // A word the pack lacks: the shell's own, in English, as for any language it has no words in.
  expect(words.word('resume')).toBe('Resume')
  expect(words.word('gameName')).toBe('Jogo')
  expect(words.has('settings')).toBe(true)
})

test("a pack's word fills its {name} places, and a language with no pack yet shows the shell's English", () => {
  const packs: Record<string, Record<string, string>> = {
    ja: { keepLanguage: '{language}のままにしますか？' },
  }
  const language = { value: 'ja' }
  const words = createWords(
    { shell },
    () => language.value,
    (code) => packs[code],
  )
  expect(words.word('keepLanguage', { language: '日本語' })).toBe('日本語のままにしますか？')
  language.value = 'ko'
  expect(words.word('keepLanguage', { language: '한국어' })).toBe('Keep 한국어?')
})

test('a word in a named language, not the one on: the way back is written in the language the player came from', () => {
  const packs: Record<string, Record<string, string>> = {
    ja: { keepLanguageBack: '{before}に戻る' },
  }
  const words = createWords(
    { shell },
    () => 'es',
    (code) => packs[code],
  )
  expect(words.word('keepLanguageBack', { before: 'English' }, 'en')).toBe('Back to English')
  expect(words.word('keepLanguageBack', { before: 'Español' }, 'es')).toBe('Volver a Español')
  expect(words.word('keepLanguageBack', { before: '日本語' }, 'ja')).toBe('日本語に戻る')
})
