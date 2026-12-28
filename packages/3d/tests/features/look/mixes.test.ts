import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readdirSync } from 'node:fs'
import { gradeFilter, paletteSnapFilter, crtFilter } from '@automataframework/core/render'
import { atmosphere, atmospherePresets, look } from '../../../src/look/appearance-settings.ts'
import { passNotes3D } from '../../../src/look/notes.ts'
import { dimensions, mixes, type Mix } from '../../fixtures/mixes/mixes.ts'
import { stillSettings } from '../../fixtures/mixes/settings.ts'

test('M4A.0q2 covers every pair of the nine look settings', () => {
  const rows = mixes()
  const files = readdirSync(new URL('../../../src/atmospheres/', import.meta.url)).filter((file) =>
    file.endsWith('.json'),
  )
  expect(dimensions.atmosphere.map((id) => id + '.json').toSorted()).toEqual(files.toSorted())
  const keys = Object.keys(dimensions) as (keyof Mix)[]
  expect(keys).toHaveLength(9)
  let pairs = 0
  for (const [index, left] of keys.entries()) {
    for (const right of keys.slice(index + 1)) {
      const actual = new Set(rows.map((row) => JSON.stringify([row[left], row[right]])))
      const expected = new Set(dimensions[left].flatMap((a) => dimensions[right].map((b) => JSON.stringify([a, b]))))
      expect(actual, left + ' and ' + right).toEqual(expected)
      pairs += actual.size
    }
  }
  expect(pairs).toBe(393)
})

test('M4A.0q2 keeps the same still numbers in Node and Bun', () => {
  const rows = mixes()
  expect(rows).toHaveLength(45)
  const text = JSON.stringify(rows)
  const url = new URL('../../fixtures/mixes/mixes.ts', import.meta.url)
  const script = `import { mixes } from '${url.href}'; process.stdout.write(JSON.stringify(mixes()))`
  expect(execFileSync('node', ['--input-type=module', '-e', script], { encoding: 'utf8' })).toBe(text)
  expect(createHash('sha256').update(text).digest('hex')).toBe(
    '443829bc07f726eaf27ef2e9b2765b522920ba27f5d76eaa9903a68bf3b42a28',
  )
})

test('M4A.0q2 validates and explains every still including settled rain', () => {
  for (const mix of mixes()) {
    const { look: settings, quality, grown } = stillSettings(mix)
    const { filters, quality: requested, ...fields } = mix
    expect(quality).toBe(requested)
    expect(look.schema.parse(settings)).toMatchObject(fields)
    const sky = atmosphere.schema.parse(atmospherePresets[mix.atmosphere])
    expect(grown).toBe(sky.rain > 0 ? 1 : 0)
    const names = filters === 'grade' ? ['grade'] : ['grade', filters]
    expect(settings.filters.filter((entry) => entry.on).map((entry) => entry.name)).toEqual(names)
    for (const entry of settings.filters) {
      const filter = [gradeFilter, paletteSnapFilter, crtFilter].find((item) => item.name === entry.name)!
      filter.settings.schema.parse(entry.settings)
      if (entry.name === 'paletteSnap') expect(entry.settings).toMatchObject({ dither: 0.5 })
    }
    const notes = passNotes3D(settings, settings.passes[quality])
    expect(notes.unread).toContain(mix.gridLines ? 'resolutionScale' : 'lineScale')
  }
})
