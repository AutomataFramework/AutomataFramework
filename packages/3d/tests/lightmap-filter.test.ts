import { expect, test } from 'bun:test'
import { passes } from '../src/appearance/passes.ts'
import { traceTable } from '../src/look/notes.ts'
import { modern, vintage, vintageLowPixel, vintageHighPixel } from '../src/look.ts'

for (const tier of ['low', 'medium', 'high', 'ultra'] as const)
  test(tier + ' defaults to bilinear and admits only the supported lightmap filters', () => {
    for (const preset of [modern, vintage, vintageLowPixel, vintageHighPixel])
      expect(preset.passes[tier].lightmapFilter, preset.id).toBe('bilinear')
    const schema = passes.unwrap().shape[tier]
    expect(schema.parse({}).lightmapFilter).toBe('bilinear')
    expect(schema.parse({ lightmapFilter: 'bilinear' }).lightmapFilter).toBe('bilinear')
    expect(schema.safeParse({ lightmapFilter: 'bicubic' }).success).toBe(tier !== 'low')
    expect(schema.safeParse({ lightmapFilter: 'nearest' }).success).toBe(false)
  })

test('only lit surfaces read the lightmap filter', () => {
  expect(traceTable.lightmapFilter).toEqual({ plain: 'unread', retro: 'read', physical: 'read' })
})
