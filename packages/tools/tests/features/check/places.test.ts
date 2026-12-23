import { expect, test } from 'bun:test'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { cli, templateGame } from '../../lib/tools.ts'
import { withoutScene } from '../../lib/own-content.ts'

const position2D = { x: 20, y: 30 }
const gate = { id: 'gate', position2D, to: 'hall', arrive: 'west' }
const lamp = { id: 'lamp', position2D }
const sign = { id: 'welcome', position2D, words: 'gameName', repeat: 'once' }
function check(change: Record<string, unknown>) {
  const dir = withoutScene(templateGame())
  const path = join(dir, 'public/automata.json')
  const manifest = JSON.parse(readFileSync(path, 'utf8')) as { content: unknown[] }
  for (const place of [
    { id: 'yard', doors: [gate], checkpoints: [lamp], signs: [sign], ...change },
    { id: 'hall', doors: [{ ...gate, id: 'west', to: 'yard', arrive: 'gate' }], checkpoints: [], signs: [] },
  ]) {
    const file = 'content/' + place.id + '.json'
    manifest.content.push({ kind: 'places', id: place.id, path: file })
    writeFileSync(join(dir, 'public', file), JSON.stringify({ format: 1, kind: 'places', ...place }, null, 2))
  }
  writeFileSync(path, JSON.stringify({ ...manifest, extensions: ['life', 'levels'] }))
  return cli(dir, ['check'])
}

test('check follows door links between rooms and points to the bad destination or arrival', async () => {
  expect((await check({})).code).toBe(0)
  expect(await check({ doors: [{ ...gate, to: 'missing' }] })).toEqual({
    code: 1,
    said: 'public/content/yard.json, line 12: No places file named "missing" is listed. Set "to" to the id of a listed places file.',
  })
  expect(await check({ doors: [{ ...gate, arrive: 'missing' }] })).toEqual({
    code: 1,
    said: 'public/content/yard.json, line 13: "hall" has no door "missing". Set "arrive" to a door id in content/hall.json.',
  })
})

test('check names missing sign words with their line and fix', async () => {
  expect(await check({ signs: [{ ...sign, id: 'missingSign', words: 'missingSign' }] })).toEqual({
    code: 1,
    said: 'public/content/yard.json, line 32: It names the word "missingSign", which is not in messages/en.json or an area of it. Add "missingSign" to messages/en.json and every other language, or use a word that is there.',
  })
})

for (const [field, place] of [
  ['doors', gate],
  ['checkpoints', lamp],
  ['signs', sign],
] as const) {
  test(`check names a missing ${field} list and duplicate ids`, async () => {
    expect((await check({ [field]: undefined })).said).toContain(
      `line 1: "${field}" is missing. Add "${field}" to content/yard.json.`,
    )
    expect((await check({ [field]: [place, place] })).said).toContain(
      `"${field}.1.id" repeats the place id "${place.id}". Give each door, checkpoint and sign its own id.`,
    )
  })
}
