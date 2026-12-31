import { expect, test } from 'bun:test'
import { filterSteps, gradeFilter, paletteSnapFilter, type RenderOwner } from '@automataframework/core/render'
import { definitionOf, type ViewControls } from '../../src/look-definition/definition.ts'
import { manifest } from '../lib/blockout/game.ts'
import {
  createLook,
  vintage,
  nativeGrid,
  pixelFilter,
  pixelSettings,
  vintageHighPixel,
  vintageLowPixel,
} from '../../src/look.ts'
import { lookSettings } from '../../src/look/appearance-settings.ts'
import { frame } from '../features/render-graph/frame.ts'

test('Vintage uses one line count and keeps the authored scene filter order', () => {
  expect(nativeGrid(1280, 720)).toEqual({ width: 640, height: 360 })
  const filters = [gradeFilter, pixelFilter(), paletteSnapFilter]
  for (const preset of [vintageLowPixel, vintageHighPixel]) {
    const low = preset === vintageLowPixel
    const look = lookSettings('vintage', preset)
    expect(look.gridLines).toBe(low ? 240 : 480)
    const steps = filterSteps(filters, look.filters)
    expect(steps.map(({ filter }) => filter.name)).toEqual(['grade', 'pixel', 'paletteSnap'])
    expect(steps[1]!.settings).toEqual({ fit: 'nearest', snap: low, warp: 0 })
    const reverse = filterSteps(filters, look.filters.toReversed())
    expect(reverse.map(({ filter }) => filter.name)).toEqual(['paletteSnap', 'pixel', 'grade'])
  }
})

test('pixel validates warp, defaults to unsnapped vertices and scales the current frame', () => {
  const schema = pixelSettings.schema
  expect(pixelSettings.name).toBe('pixelFilter3D')
  for (const fit of ['nearest', 'whole', 'sharp'] as const)
    expect(schema.parse({ fit })).toEqual({ fit, snap: false, warp: 0 })
  for (const warp of [0, 0.5, 1]) expect(schema.parse({ fit: 'sharp', warp }).warp).toBe(warp)
  for (const settings of [{ fit: 'soft' }, { warp: -0.1 }, { warp: 1.1 }, { lines: 240 }])
    expect(schema.safeParse({ fit: 'sharp', ...settings }).success).toBe(false)
  const view = { ...frame(1280, 720), lines: 240 }
  const pixel = pixelFilter()
  for (const fit of ['nearest', 'sharp']) expect([...pixel.uniforms({ fit }, view)]).toEqual([427, 240, 1280, 720, 2])
  view.lines = 180
  expect([...pixel.uniforms({ fit: 'whole' }, view)]).toEqual([320, 180, 1280, 720, 4])
})

test('whole pixels keep the largest integer scale that fits both axes', () => {
  const pixel = pixelFilter()
  for (const [width, height, scale] of [
    [1280, 720, 3],
    [2560, 1440, 6],
    [3840, 2160, 9],
  ] as const) {
    const view = { ...frame(width, height), lines: 240 }
    const values = [...pixel.uniforms({ fit: 'whole' }, view)]
    expect(values).toEqual([426, 240, width, height, scale])
    const [columns, rows, , , factor] = values
    expect(columns! * factor!).toBeLessThanOrEqual(width)
    expect(rows! * factor!).toBeLessThanOrEqual(height)
  }
})

const read = async () => new Blob()

test('preparing Vintage twice keeps one stock palette and one pixel filter', async () => {
  const state = await definitionOf(createLook(vintage))!.load({} as RenderOwner, {} as ViewControls, null)
  await state.prepare!(null, read, manifest)
  const palette = state.filters![1]
  await state.prepare!(null, read, manifest)
  expect(state.filters!.map(({ name }) => name)).toEqual(['pixel', 'paletteSnap'])
  expect(state.filters![1]).toBe(palette)
})
