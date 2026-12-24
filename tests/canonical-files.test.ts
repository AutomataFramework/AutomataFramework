// Spec A, section 4.5: every content file of the repository is in the one form that the tools write.
import { expect, test } from 'bun:test'
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { canonicalFiles, contentHash, contentValue, writeContent } from '@automataframework/core'
import { contentIn, filesOf, kindOf, text } from './lib/content-files.ts'
import { contentKinds } from './lib/content-kinds.ts'
import { all } from './lib/schema-places.ts'
import { tracked } from './lib/tracked-files.ts'

for (const path of tracked.filter((file) => file.endsWith('public/automata.json')))
  test(`${dirname(path)} is in the standard form`, () => {
    const folder = dirname(path)
    const { content, kinds } = JSON.parse(text(path)) as { content: { path: string }[]; kinds?: Record<string, string> }
    const listed = ['automata.json', ...content.map((row) => row.path), ...Object.values(kinds ?? {})]
    const texts = Object.fromEntries(
      listed.filter((file) => existsSync(join(folder, file))).map((file) => [file, text(join(folder, file))]),
    )
    expect(Object.keys(canonicalFiles(texts, contentKinds))).toEqual([])
  })

test('every other content file of the repository is in the standard form', () => {
  const loose = contentIn(tracked.filter((path) => !path.includes('/public/')))
  expect(loose.length).toBeGreaterThan(10)
  const others = loose.filter(({ path, name, file }) => text(path) !== writeContent(kindOf(name), file))
  expect(others.map(({ path }) => path)).toEqual([])
})

test.each(Object.keys(contentKinds))(
  'a %s file that is read and written twice keeps its bytes and its hash',
  (name) => {
    const own = kindOf(name)
    const values = filesOf(name)
    expect(values).not.toEqual([])
    for (const file of values) {
      // Reading fills the defaults in, so this also holds that writing takes each of them out again.
      const read = contentValue(own, file)
      const written = writeContent(own, file)
      const again = contentValue(own, JSON.parse(written))
      expect(again).toEqual(read)
      expect(writeContent(own, JSON.parse(written))).toBe(written)
      // Reading a manifest leaves out what its schema does not know, such as the `class` of a texture. The file keeps it.
      if (name !== 'manifest') expect(writeContent(own, again)).toBe(written)
      expect(contentHash(own, JSON.parse(written))).toBe(contentHash(own, file))
    }
  },
)

test('a default never changes by accident, because every file that leaves it out would change with it', () => {
  const defaults = all.flatMap(({ path, schema }) => {
    const { type, defaultValue } = schema.def as unknown as { type: string; defaultValue?: unknown }
    return type === 'default' || type === 'prefault' ? [`${path} = ${JSON.stringify(defaultValue)}`] : []
  })
  const listed = text(join(import.meta.dir, 'fixtures/schema-defaults.txt'))
    .replaceAll('\r\n', '\n')
    .trimEnd()
  const advice = 'A changed default needs a new format and an upgrade that writes the old value down.'
  expect([...new Set(defaults)].toSorted(), advice).toEqual(listed.split('\n'))
})
