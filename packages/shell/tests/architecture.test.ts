import { expect, test } from 'bun:test'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'

/** Every file of the shell's `src` that `entry` reaches through its imports, itself included. */
function reached(entry: string, seen = new Set<string>()): Set<string> {
  if (seen.has(entry) || !existsSync(entry)) return seen
  seen.add(entry)
  for (const [, spec = ''] of readFileSync(entry, 'utf8').matchAll(/(?:from|import) '(\.[^']*)'/g))
    reached(resolve(dirname(entry), spec), seen)
  return seen
}

// Step 9 criterion 8: the card and its words reach the page only through `live.js`, which only the dev server's script
// imports. A game's own build, which starts from `index.ts`, never carries them.
test("shell: nothing index.ts imports reaches the live change's page script, its card or the card's words", () => {
  const src = `${import.meta.dir}/../src`
  const fromIndex = [...reached(resolve(src, 'index.ts'))].map((file) => relative(src, file).replaceAll('\\', '/'))
  for (const devOnly of ['live/place.ts', 'live/client.ts', 'live/MistakeCard.svelte', 'live/words.ts'])
    expect(fromIndex).not.toContain(devOnly)
  expect([...reached(resolve(src, 'live.ts'))].map((file) => relative(src, file).replaceAll('\\', '/'))).toContain(
    'live/MistakeCard.svelte',
  )
})
