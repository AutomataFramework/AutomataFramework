// I4 and C8 of the full integration spec, at the build: the framework's Vite plugin compiles a game's own words from
// `messages/` (split by area too) in exactly the languages `automata.json` lists, with no Paraglide project and no import
// line in the game's folder, and puts them on the page before the game's code runs.
import { expect, test } from 'bun:test'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { build } from 'vite'
import { automata } from '../../../src/vite.ts'
import { compileWords } from '../../../src/words/plugin.ts'
import { wordsGlobal } from '../../../src/words/words.ts'

const repo = join(import.meta.dir, '../../../../..')

const write = (dir: string, file: string, value: unknown): void => {
  mkdirSync(join(dir, file, '..'), { recursive: true })
  writeFileSync(join(dir, file), typeof value === 'string' ? value : JSON.stringify(value, null, 2))
}

/** A game folder with only what a game writes: its list of languages, its words and a page that shows one. */
function gameFolder(languages: string[]): string {
  const root = join(repo, 'node_modules', '.cache', 'automata-tests')
  mkdirSync(root, { recursive: true })
  const dir = mkdtempSync(join(root, 'words-'))
  write(dir, 'public/automata.json', { languages })
  write(dir, 'index.html', '<!doctype html><body><script type="module" src="/main.js"></script></body>')
  write(dir, 'main.js', "document.body.dataset.ready = 'yes'\n")
  return dir
}

async function built(dir: string): Promise<string> {
  await build({ root: dir, configFile: false, logLevel: 'silent', plugins: [automata()] })
  const assets = join(dir, 'dist', 'assets')
  return readdirSync(assets)
    .filter((name) => name.endsWith('.js'))
    .map((name) => readFileSync(join(assets, name), 'utf8'))
    .join('\n')
}

test("C8: a game's own words in English and Spanish ship, from one file per language, with no setup", async () => {
  const dir = gameFolder(['en', 'es'])
  write(dir, 'messages/en.json', { reachedIt: 'You reached the yellow square!' })
  write(dir, 'messages/es.json', { reachedIt: '¡Llegaste al cuadrado amarillo!' })
  const code = await built(dir)
  expect(code).toContain('You reached the yellow square!')
  expect(code).toContain('¡Llegaste al cuadrado amarillo!')
  expect(code).toContain(wordsGlobal)
  // Nothing Paraglide needs is left in the game's own folder: no project and no compiled words beside its code.
  expect(existsSync(join(dir, 'project.inlang'))).toBe(false)
  expect(existsSync(join(dir, 'src', 'paraglide'))).toBe(false)
})

test('I4: words split by area are all compiled, and only the languages automata.json lists ship', async () => {
  const dir = gameFolder(['en', 'es'])
  write(dir, 'messages/menus/en.json', { start: 'Start here' })
  write(dir, 'messages/menus/es.json', { start: 'Empieza aquí' })
  write(dir, 'messages/level-1/en.json', { boss: 'The big boss' })
  write(dir, 'messages/level-1/es.json', { boss: 'El gran jefe' })
  write(dir, 'messages/level-1/fr.json', { boss: 'Le grand patron' })
  const code = await built(dir)
  for (const words of ['Start here', 'Empieza aquí', 'The big boss', 'El gran jefe']) expect(code).toContain(words)
  expect(code).not.toContain('Le grand patron')
})

test('notes for translators change no compiled word, beside a language file or alone in a folder', async () => {
  const dir = gameFolder(['en', 'es'])
  write(dir, 'messages/shop/en.json', { open: 'Open' })
  write(dir, 'messages/shop/es.json', { open: 'Abrir' })
  const own = join(dir, 'node_modules', '.automata')
  async function compiled() {
    rmSync(own, { recursive: true, force: true })
    await compileWords(dir, join(own, 'paraglide'))
    const files = readdirSync(own, { recursive: true, encoding: 'utf8' }).filter((path) => /\.(js|json)$/.test(path))
    return Object.fromEntries(files.toSorted().map((path) => [path, readFileSync(join(own, path), 'utf8')]))
  }
  const before = await compiled()
  const notes = { format: 1, id: 'notes', kind: 'messageNotes', texts: { open: { context: 'A verb' } } }
  for (const path of ['messages/notes.json', 'messages/shop/notes.json', 'messages/town/notes.json'])
    write(dir, path, notes)
  expect(await compiled()).toEqual(before)
})

test('I4: a word missing in Spanish falls back to English', async () => {
  const dir = gameFolder(['en', 'es'])
  write(dir, 'messages/en.json', { onlyEnglish: 'Only in English' })
  write(dir, 'messages/es.json', {})
  const page = join(dir, 'node_modules', '.automata', 'paraglide', 'messages.js')
  await built(dir)
  const messages = (await import(page)) as Record<string, (inputs: object, options: object) => string>
  expect(messages.onlyEnglish?.({}, { locale: 'es' })).toBe('Only in English')
})

test("I4: a game with no messages folder builds, and gets the shell's words alone", async () => {
  const dir = gameFolder(['en'])
  const code = await built(dir)
  expect(code).toContain(wordsGlobal)
  expect(existsSync(join(dir, 'node_modules', '.automata', 'project.inlang'))).toBe(false)
})
