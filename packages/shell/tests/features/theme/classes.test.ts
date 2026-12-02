// C18 of the full integration spec: the shell's screens are styled by Tailwind classes on the theme's tokens. No part in
// `screens/`, `parts/`, `loading/` or `access/` keeps a <style> block, and no rule of the shell's own CSS sets a look
// (anything but a token) on a class those parts use. The before-and-after shots are the other half of C18.
import { expect, test } from 'bun:test'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const features = join(import.meta.dir, '../../../src/features')
const folders = ['screens', 'parts', 'loading', 'access']
const parts = folders.flatMap((folder) =>
  readdirSync(join(features, folder))
    .filter((name) => name.endsWith('.svelte'))
    .map((name) => ({ name: `${folder}/${name}`, text: readFileSync(join(features, folder, name), 'utf8') })),
)
const styles = join(features, 'screens', 'styles')
const css = readdirSync(styles)
  .filter((name) => name.endsWith('.css'))
  .map((name) => ({ name, text: readFileSync(join(styles, name), 'utf8').replaceAll(/\/\*[\s\S]*?\*\//g, '') }))

/** Every class a part names as a word of its own in its markup: `class="a b {x}"`, `class:a`, and `'a'` in a list. */
function hooks(text: string): Set<string> {
  const found = new Set<string>()
  for (const [, value = ''] of text.matchAll(/class="([^"]*)"/g))
    for (const word of value.replaceAll(/\{[^}]*\}/g, ' ').split(/\s+/)) if (word) found.add(word)
  for (const [, word = ''] of text.matchAll(/class:([\w-]+)/g)) found.add(word)
  for (const [, list = ''] of text.matchAll(/class=\{\[([^\]]*)\]/g))
    for (const [, word = ''] of list.matchAll(/'([\w-]+)'/g)) found.add(word)
  return found
}

/** The rules of a stylesheet that set a look, not only tokens: each with the classes its selector names. */
function looks(text: string): { selector: string; classes: string[] }[] {
  return [...text.matchAll(/([^{}@;]+)\{([^{}]*)\}/g)]
    .filter(([, , body = '']) => body.split(';').some((line) => /^\s*[a-z-]+\s*:/.test(line) && !/^\s*--/.test(line)))
    .map(([, selector = '']) => ({
      selector: selector.trim(),
      classes: [...selector.matchAll(/\.([\w-]+)/g)].map((m) => m[1] ?? ''),
    }))
}

test('no screen part keeps a <style> block', () => {
  expect(parts.filter((part) => /<style[\s>]/.test(part.text)).map((part) => part.name)).toEqual([])
})

test("no rule of the shell's own CSS gives a look to a class a screen part uses", () => {
  const used = new Set<string>()
  for (const part of parts) for (const name of hooks(part.text)) used.add(name)
  used.delete('automata-shell')
  const problems = css.flatMap((sheet) =>
    looks(sheet.text)
      .filter((rule) => rule.classes.some((name) => used.has(name)))
      .map((rule) => `${sheet.name}: ${rule.selector}`),
  )
  expect(problems).toEqual([])
})

// knip cannot see a Svelte part's markup, so it skips `theme/classes.ts` (knip.json); this test keeps the check.
test('every look in theme/classes.ts is used by a part', async () => {
  const names = Object.keys(await import('../../../src/features/theme/classes.ts'))
  const markup = readdirSync(features, { recursive: true })
    .filter((name) => String(name).endsWith('.svelte'))
    .map((name) => readFileSync(join(features, String(name)), 'utf8'))
    .join('\n')
  expect(names.filter((name) => !new RegExp(`\\bui\\.${name}\\b`).test(markup))).toEqual([])
})

test('the check finds a look given to a part, and lets a token through', () => {
  expect(hooks('<div class="screen {ui.card}" class:panel><i class={[\'view\', x]}></i></div>')).toEqual(
    new Set(['screen', 'panel', 'view']),
  )
  expect(
    looks('.a .screen { padding: 1em; } .b > .layer { --scrim: red; } @container (x) { .c { color: red } }'),
  ).toEqual([
    { selector: '.a .screen', classes: ['a', 'screen'] },
    { selector: '.c', classes: ['c'] },
  ])
})
