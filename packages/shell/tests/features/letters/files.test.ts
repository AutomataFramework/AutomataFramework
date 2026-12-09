// The font files' addresses are written out in `letters/files.ts`, so a game's build sees each file: the list there must
// name exactly the files `fonts.json` lists, each imported from its own file, no more and no fewer.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'bun:test'
import list from '../../../fonts/fonts.json' with { type: 'json' }

const source = readFileSync(join(import.meta.dir, '../../../src/features/letters/files.ts'), 'utf8')

test("files.ts imports and maps exactly the font files fonts.json lists, each key to its own file's import", () => {
  const listed = list.map((font) => font.file).toSorted()
  const imported = new Map(
    [...source.matchAll(/^import (\w+) from '@automataframework\/shell\/fonts\/([\w-]+\.woff2)\?url'$/gm)].map(
      ([, name, file]) => [file, name],
    ),
  )
  const mapped = new Map(
    [...source.matchAll(/^ {2}'([\w-]+\.woff2)': (\w+),$/gm)].map(([, file, name]) => [file, name]),
  )
  expect([...imported.keys()].toSorted()).toEqual(listed)
  expect([...mapped.keys()].toSorted()).toEqual(listed)
  for (const file of listed) expect(mapped.get(file), file).toBe(imported.get(file))
})
