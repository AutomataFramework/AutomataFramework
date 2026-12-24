// Older files read forward: what each step names, and that no file of the repository waits for one.
import { expect, test } from 'bun:test'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { type ContentKind, contentValue, firstUid, upgradeFiles } from '@automataframework/core'
import { contentKinds } from './lib/content-kinds.ts'
import { tracked } from './lib/tracked-files.ts'
import { older } from './lib/older-content.ts'

for (const [name, [file, ids]] of Object.entries(older))
  test(`a format 1 ${name} file gives an id to each record of its lists`, () => {
    const kind = contentKinds[name] as ContentKind
    const written = { format: 1, id: 'one', kind: name, ...file }
    const read = contentValue(kind, written)
    const found = Object.keys(ids).map((path) => {
      const record = path.split('.').reduce((value, key) => Reflect.get(value as object, key), read)
      return [path, (record as { id: string }).id]
    })
    expect(Object.fromEntries(found)).toEqual(ids)
    expect(contentValue(kind, read)).toEqual(read)
  })

const readJson = (path: string) => JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>

for (const path of tracked.filter((file) => file.endsWith('public/automata.json')))
  test(`${dirname(path)} is in the newest formats, with one uid for each file`, () => {
    const folder = dirname(path)
    const { content } = readJson(path) as { content: { path: string }[] }
    const listed = ['automata.json', ...content.map((row) => row.path)].filter((file) => existsSync(join(folder, file)))
    const files = Object.fromEntries(listed.map((file) => [file, readJson(join(folder, file))]))
    expect(upgradeFiles(files, contentKinds)).toEqual({})
  })

test('every other content file in the repository is in its newest format and has a uid', () => {
  const loose = tracked.filter((path) => !path.includes('/public/')).map((path) => ({ path, file: readJson(path) }))
  const content = loose.filter(({ file }) => typeof file.kind === 'string' && Object.hasOwn(contentKinds, file.kind))
  expect(content.length).toBeGreaterThan(10)
  for (const { path, file } of content) {
    const kind = contentKinds[String(file.kind)]!
    expect(file.uid, path).toBe(firstUid(String(file.kind), String(file.id)))
    if ('upgrades' in kind) expect(file.format, path).toBe(kind.format)
  }
})
