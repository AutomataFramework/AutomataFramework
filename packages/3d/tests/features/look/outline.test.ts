import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { passes, qualityPresets } from '../../../src/appearance/passes.ts'
import { lookNotes, passNotes3D } from '../../../src/look/notes.ts'
import { lookPresets } from '../../../src/look/appearance-settings.ts'
import defaults from '../../../src/shaders/screen/defaults.json' with { type: 'json' }
import automataPalette from '@automataframework/core/presets/palettes/automata56.json' with { type: 'json' }

test('outline and bloom defaults keep the original ink and choose thresholds by lighting', () => {
  for (const level of Object.values(qualityPresets)) {
    expect(level.outlineSeams).toBe(false)
    expect(level.bloomKeys).toBeUndefined()
  }
  expect(defaults.outline).toEqual({
    share: 0.05,
    length: 0.02,
    inkColour: automataPalette.colours[0]!,
    creaseDegrees: 40,
    seamStrength: 0.6,
  })
  expect(defaults.bloomKeys).toEqual({
    retroLighting: { brightness: [0.58, 0.89], warmth: [0.16, 0.42] },
    physicalLighting: { brightness: [0.8, 1.65], warmth: [-1, -1] },
  })
})

test('pass files accept HDR brightness and hard steps and report unused keys in plain light', () => {
  const bloomKeys = { brightness: [2, 2], warmth: [-1, -1] } as const
  const low = passes.parse({ low: { outlineSeams: true, bloomKeys } }).low
  expect(low).toMatchObject({ outlineSeams: true, bloomKeys })
  for (const lighting of ['plain', 'retro', 'physical']) {
    const { unread } = passNotes3D(
      { ...lookPresets.modern, lighting, edges: true },
      { ...qualityPresets.low, outlineSeams: true, bloomKeys },
    )
    expect(unread.includes('bloomKeys')).toBe(lighting === 'plain')
    expect(unread).not.toContain('outlineSeams')
  }
  expect(lookNotes({ ...lookPresets.modern, lighting: 'plain', passes: { low: { bloomKeys } } })).toEqual([
    'passes.low.bloomKeys is unread.',
  ])
  for (const invalid of [
    { brightness: [-1, 0] },
    { warmth: [0, 1.1] },
    { warmth: [-2, 0] },
    { warmth: [0] },
    { hue: 0 },
  ])
    expect(passes.safeParse({ low: { bloomKeys: { ...bloomKeys, ...invalid } } }).success).toBe(false)
})

function programs(name: string) {
  const lines: string[] = JSON.parse(
    readFileSync(new URL('../../../../../tests/characterization/shaders-' + name + '.snap', import.meta.url), 'utf8'),
  )
  return lines.filter((line) => line.includes(' | modern bloom down | '))
}

test('the physical bloom shaders retain the recorded prefilter and downsample hashes on both backends', () => {
  const original = programs('a-24d')
  expect(original).toHaveLength(4)
  expect(programs('m4a-0')).toEqual(original)
})
