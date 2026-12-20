// Criterion 13: no generated content and no boilerplate in the packages. Art, sound and font files, and message
// (words) files, do not belong in `packages/`. The exceptions are the shell's own words in English and Spanish, those
// words compiled (`packages/shell/compiled/`), the shell's test game, whose words are test words, and the starter's one
// English words file, which tells a new player what to do (owner, 2026-12-02: "Yes, allow that one file"). Step 7
// adds the shell's own words in four more languages (owner, D2, 2026-12-09: "The framework ships them") and its one
// font, Noto Sans, in `packages/shell/fonts/` (owner, D6, 2026-12-09: "Yes one font").
import { execFileSync } from 'node:child_process'
import { expect, test } from 'bun:test'
import { readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const forbidden = /\.(png|jpe?g|gif|webp|avif|svg|ico|bmp|mp3|ogg|wav|flac|m4a|aac|opus|mid|ttf|otf|woff2?|eot)$/i
const words = /(^|\/)(messages|locales|i18n|translations)\/|\.(po|xlf|ftl)$/i
const allowed = new Set([
  'packages/shell/messages/en.json',
  'packages/shell/messages/es.json',
  'packages/shell/messages/pt.json',
  'packages/shell/messages/ja.json',
  'packages/shell/messages/zh.json',
  'packages/shell/messages/ko.json',
  'packages/create-automata/template/messages/en.json',
  'packages/create-automata/template-3d/messages/en.json',
])
const allowedFolders = [
  'packages/sample-3d/messages/',
  'packages/shell/compiled/',
  'packages/shell/fonts/',
  'packages/shell/tests/fixtures/test-game/',
]

/** Which of these paths (relative to the repo, with `/`) do not belong in `packages/`. */
export function contentProblems(paths: string[]): string[] {
  return paths.filter(
    (p) => !allowed.has(p) && !allowedFolders.some((f) => p.startsWith(f)) && (forbidden.test(p) || words.test(p)),
  )
}

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    if (['node_modules', 'dist'].includes(name)) return []
    const path = join(dir, name)
    return statSync(path).isDirectory() ? walk(path) : [path]
  })
}

test('no art, sound, font or words file sits under packages/', () => {
  const root = join(import.meta.dir, '..')
  const files = walk(join(root, 'packages')).map((p) => relative(root, p).split('\\').join('/'))
  // The sample build leaves its ignored output beside the sources. A forced git add still fails here.
  const folder = 'packages/sample-3d/public/sounds/'
  const generated = new Set(
    ['checkpoint', 'quay', 'hall', 'yard', 'step', 'call', 'gate', 'dawn'].map((name) => folder + name + '.wav'),
  )
  const tracked = execFileSync('git', ['ls-files', folder], { cwd: root, encoding: 'utf8' })
  expect(tracked).toBe('')
  expect(contentProblems(files.filter((file) => !generated.has(file)))).toEqual([])
})

test('planted files are caught, and the shell words are let through', () => {
  const bad = ['packages/sample-3d/public/sounds/step.wav', 'packages/3d/messages/en.json']
  expect(contentProblems(['packages/sample-3d/messages/ko.json', ...bad])).toEqual(bad)
  const planted = [
    'packages/create-automata/template-3d/hero.png',
    'packages/core/src/hero.png',
    'packages/2d/sound/jump.ogg',
    'packages/tools/fonts/a.woff2',
    'packages/shell/messages/fr.json',
    'packages/create-automata/template/messages/es.json',
    'packages/shell/messages/en.json',
    'packages/shell/messages/es.json',
    'packages/create-automata/template/messages/en.json',
    'packages/create-automata/template-3d/messages/en.json',
    'packages/shell/compiled/messages/en.js',
    'packages/shell/fonts/noto-sans-latin.woff2',
    'packages/shell/messages/pt.json',
    'packages/shell/tests/fixtures/test-game/messages/en.json',
    'packages/shell/src/hero.png',
    'packages/core/src/index.ts',
  ]
  expect(contentProblems(planted)).toEqual([...planted.slice(0, 6), 'packages/shell/src/hero.png'])
})
