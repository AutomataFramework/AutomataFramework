import { expect, expectTypeOf, test } from 'bun:test'
import type { RenderType } from '@automataframework/core'
import { lookPresets } from '@automataframework/3d'
import type { LookControls, LookOptions, Sun } from '@automataframework/3d/look'
import { createLook, modern, vintage, vintageLowPixel, vintageHighPixel } from '@automataframework/3d/look'
import type { Options as RetroOptions } from '../../packages/3d/src/look-engine/grid/adapter.ts'
import type { PhysicalLookOptions } from '../../packages/3d/src/look-engine/physical/look.ts'
import { definitionOf, type ViewControls } from '../../packages/3d/src/look-definition/definition.ts'
import { selectLook3D } from '../../packages/3d/src/stage/pipeline-select/select.ts'

test('frame time follows the live lighting when a vintage look switches in place', async () => {
  let controls!: LookControls
  const look = createLook(vintage, { ready: (value) => (controls = value) })
  const state = await definitionOf(look)!.load({} as RenderType<'owner'>, {} as ViewControls, null)
  await state.prepare!(null, async () => new Blob())
  const selection = selectLook3D([look], new Map([[look, state]]), 'vintage')
  selection.setLook3D({ lighting: 'physical' })
  state.activate!('medium', true, () => 0)
  for (let frame = 0; frame < 4; frame++) controls.frameTime(40)
  expect(state.scale!()).toBeLessThan(1)
  const scale = state.scale!()
  selection.setLook3D({ lighting: 'painted' })
  for (let frame = 0; frame < 4; frame++) controls.frameTime(40)
  expect(state.scale!()).toBe(scale)
})

test('film accepts frame samples even when only the retro stages have loaded', async () => {
  let controls!: LookControls
  const look = createLook(vintage, { ready: (value) => (controls = value) })
  const state = await definitionOf(look)!.load({} as RenderType<'owner'>, {} as ViewControls, null)
  const selection = selectLook3D([look], new Map([[look, state]]), 'vintage')
  const medium = { ...modern.passes.medium, minimumScale: 0.98 }
  selection.setLook3D({ gridLines: 0, passes: { ...vintage.passes, medium } })
  state.activate!('medium', true, () => 0)
  for (let frame = 0; frame < 4; frame++) controls.frameTime(40)
  expect(state.scale!()).toBe(0.98)
})

test('the public options cover both adapters with one clock and lamp list', () => {
  type AdapterKeys = keyof PhysicalLookOptions | keyof RetroOptions
  type SharedKeys = Exclude<AdapterKeys, 'shadows' | 'pointLights' | 'points' | 'now'>
  expectTypeOf<keyof LookOptions>().toEqualTypeOf<SharedKeys | 'scene' | 'ready' | 'lamps'>()
})

test('each frozen preset is a complete look and keeps its identity', () => {
  expect(createLook().start).toBe(lookPresets.modern)
  expect(vintage).toBe(lookPresets.vintage)
  for (const [preset, name] of [
    [modern, 'modern'],
    [vintage, 'vintage'],
    [vintageLowPixel, 'vintage-low-pixel'],
    [vintageHighPixel, 'vintage-high-pixel'],
  ] as const) {
    const look = createLook(preset)
    expect(look.name).toBe(name)
    expect(look.start).toBe(preset)
    expect(Object.isFrozen(preset)).toBe(true)
    expect(Object.isFrozen(preset.filters)).toBe(true)
  }
})

for (const preset of [modern, vintage]) {
  test('custom ' + preset.lighting + ' looks use their lighting and expose async view controls', async () => {
    const start = { ...preset, id: 'gallery' }
    let controls!: LookControls
    const look = createLook(start, { ready: (value) => (controls = value) })
    expect(look.name).toBe('gallery')
    expect(look.start).toBe(start)
    const view = { bytes: () => 17 } as ViewControls
    const state = await definitionOf(look)!.load({} as RenderType<'owner'>, view, null)
    expect(state.lighting).toBe(preset.lighting)
    expect(state.filters?.map((filter) => filter.name)).toEqual(preset === vintage ? ['pixel'] : [])
    expect(controls.bytes()).toBe(17)
    const updated = controls.update({ lamps: [] })
    expect(updated).toBeInstanceOf(Promise)
    await updated
    state.activate?.('medium', true, () => 0)
    expect(controls.frameTime(16)).toBeUndefined()
  })
}

test('retro sun shadows follow both the initial setting and live changes', async () => {
  const sun: Sun = { direction3D: { x: 0, y: 1, z: 0 }, colour: [1, 1, 1], strength: 1, shadow: false }
  let controls!: LookControls
  const look = createLook(vintage, { sun, ready: (value) => (controls = value) })
  const state = await definitionOf(look)!.load({} as RenderType<'owner'>, {} as ViewControls, null)
  state.stageLights!([], [])
  expect(Reflect.get(state, 'settings').shadows).toBe(false)
  await controls.update({ sun: { ...sun, shadow: true } })
  state.stageLights!([], [])
  expect(Reflect.get(state, 'settings').shadows).toBe(true)
})
