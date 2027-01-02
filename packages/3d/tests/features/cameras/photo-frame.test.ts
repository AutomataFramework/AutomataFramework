import { expect, test } from 'bun:test'
import { viewOf } from '@automataframework/core'
import {
  crtFilter,
  paletteSnapFilter,
  targetSet,
  type RenderOwner,
  type GpuTexture,
} from '@automataframework/core/render'
import { manifest } from '../../lib/blockout/game.ts'
import { pixelFilter } from '../../../src/look.ts'
import { screenFilters } from '../../../src/filters/nodes.ts'
import { photoFilter } from '../../../src/filters/photo.ts'
import { openPhotoCamera, photoShot, setPhotoCamera } from '../../../src/cameras/photo/photo.ts'
import { project, projection } from '../../../src/cameras/camera.ts'
import { lookPresets, qualityPresets } from '../../../src/look/appearance-settings.ts'
import { passNotes3D } from '../../../src/look/notes.ts'
import { frame } from '../render-graph/frame.ts'
import { applyPhotoFilter3D, filters, tables } from './photo-reference.ts'

const picture = frame(320, 180)
const shooting = { ...picture, photo: true }
function view() {
  const targets = targetSet(
    (name, description) => ({ name, description }) as GpuTexture,
    () => 0,
  )
  targets.resize(160, 90)
  targets.add('screen', { size: { width: 320, height: 180 }, format: 'rgba8unorm' })
  return { targets, renderer: { domElement: picture }, globalUniforms: {} } as unknown as RenderOwner
}

test('each photo preset packs the original rows and exact fractional exposure independently of other views', () => {
  const photo = photoFilter()
  const other = photoFilter()
  for (const filter of filters) {
    photo.select({ filter, exposure: -0.375 })
    const { settings, filter: matrix } = photo.step
    expect(settings).toEqual({ rows: tables[filter], exposure: -0.375 })
    expect(matrix.uniforms(settings, picture)).toEqual(new Float32Array([...tables[filter].flat(), -0.375]))
    expect(other.step.settings).toEqual({ rows: tables.none, exposure: 0 })
  }
  for (const exposure of [-5, 5]) {
    photo.select({ filter: 'none', exposure })
    expect(photo.step.settings).toEqual({ rows: tables.none, exposure: Math.sign(exposure) * 2 })
  }
  expect(() => photo.select({ filter: 'warm', exposure: NaN })).toThrow()
  expect(() => photo.select({ filter: 'constructor', exposure: 0 })).toThrow()
  expect(photo.active()).toBe(false)
})

test('the photo pass bypasses its output on closing, losing the shot and returning to zero exposure', () => {
  const owner = view()
  const photo = photoFilter()
  const effects = screenFilters(owner, [], [], undefined, () => 0, qualityPresets.low, photo)
  const node = effects.nodes[0]!
  expect(effects.warm).toBe(node)
  expect(owner.targets.get('photo').description).toMatchObject({ width: 320, height: 180 })
  for (const filter of ['mono', 'none', 'vivid', 'none']) {
    photo.select({ filter, exposure: 0 })
    expect(node.when!(picture)).toBe(false)
    expect(node.when!(shooting)).toBe(filter !== 'none')
    expect(effects.output()).toBe(filter === 'none' ? 'screen' : 'photo')
    photo.select({ filter: 'none', exposure: 0.5 })
    expect(node.when!(shooting)).toBe(true)
    expect(effects.output()).toBe('photo')
    expect(node.when!(picture)).toBe(false)
    expect(effects.output()).toBe('screen')
    expect(node.when!(shooting)).toBe(true)
    photo.select()
    expect(effects.output()).toBe('screen')
    expect(node.when!(picture)).toBe(false)
  }
  const ordinary = screenFilters(view(), [], [], undefined, () => 0, qualityPresets.low)
  expect(ordinary.nodes).toEqual([])
  expect(ordinary.output()).toBe('screen')
})

test('the photo stays after palette dither and before display even beside a look matrix named photo', async () => {
  const photo = photoFilter()
  const entries = [
    { id: 'glass', name: 'crt', on: true, settings: {} },
    { id: 'photo', name: 'colourMatrix', on: true, settings: { rows: tables.warm.map((row) => row.slice()) } },
    { id: 'grid', name: 'pixel', on: true, settings: { fit: 'sharp' } },
    { id: 'inks', name: 'paletteSnap', on: true, settings: { palette: 'inks', dither: 0.4 } },
  ]
  const effects = screenFilters(
    view(),
    [crtFilter, await pixelFilter().open!(manifest, async () => new Blob()), paletteSnapFilter],
    entries,
    undefined,
    () => 0,
    qualityPresets.low,
    photo,
  )
  expect(effects.nodes.map(({ name, reads }) => [name, ...reads])).toEqual([
    ['filter:photo', 'screen'],
    ['filter:grid', 'filter:photo'],
    ['filter:inks', 'filter:grid'],
    ['photo', 'filter:inks'],
    ['filter:glass', 'photo'],
  ])
  expect(effects.output()).toBe('filter:glass')
})

test('off leaves the picture unchanged without registering a focus target', () => {
  const owner = view()
  const effects = screenFilters(owner, [], [], undefined, () => 0, qualityPresets.ultra)
  expect(effects.nodes).toEqual([])
  expect(effects.output()).toBe('screen')
  expect(() => owner.targets.get('depth-of-field')).toThrow('No target')
})

test('photo grading follows the focused picture and returns to the original on closing', () => {
  const photo = photoFilter()
  const passes = { ...qualityPresets.high, depthOfField: 'photo' as const }
  const effects = screenFilters(view(), [], [], undefined, () => 0, passes, photo)
  const [focus, grade] = effects.nodes
  expect(focus!.name).toBe('depth-of-field')
  expect(grade!.reads).toEqual(['depth-of-field'])
  for (const focusStrength of [0, -1, NaN]) {
    expect(focus!.when!({ ...shooting, camera: { ...shooting.camera, focusStrength } })).toBe(false)
    expect(effects.output()).toBe('screen')
  }
  expect(focus!.when!(shooting)).toBe(true)
  expect(grade!.when!(shooting)).toBe(false)
  expect(effects.output()).toBe('depth-of-field')
  photo.select({ filter: 'warm', exposure: 0 })
  expect(grade!.when!(shooting)).toBe(true)
  expect(effects.output()).toBe('photo')
  expect(focus!.when!(picture)).toBe(false)
  expect(grade!.when!(picture)).toBe(false)
  expect(effects.output()).toBe('screen')
})

test('exposure clips before mixing and vivid clips after mixing', () => {
  expect(applyPhotoFilter3D([1, 0, 0, 0.25], 'mono', 2)).toEqual([0.2126, 0.2126, 0.2126, 1])
  expect(applyPhotoFilter3D([0, 1, 0, 1], 'vivid')).toEqual([0, 1, 0, 1])
  expect(applyPhotoFilter3D([1, 1, 1, 1], 'none', -2)).toEqual([0.25, 0.25, 0.25, 0.25])
})

test('a rolled photo fills portrait and landscape with the target centred in the safe area', () => {
  const target3D = { x: 0, y: 0, z: 0 }
  const camera = openPhotoCamera({
    id: 'view',
    mode: 'fixed',
    pose: {
      target3D,
      position3D: { ...target3D, z: 4 },
      yaw: 0,
      pitch: 0,
      projection: { type: 'perspective', fieldOfView: 50 },
    },
  })
  const size = [320, 180] as const
  for (const [width, height] of [
    [390, 844],
    [844, 390],
    [1366, 1024],
  ] as const) {
    const box = { width, height }
    const keep = { left: 32, top: 48, width: width - 44, height: height - 64 }
    const { canvas, scale, origin, view: bounds } = viewOf({ box, keep, size, grows: 'both', wholeSteps: false })
    expect(canvas.width).toBeCloseTo(width)
    expect(canvas.height).toBeCloseTo(height)
    for (const roll of [-90, 0, 45, 90]) {
      const shot = photoShot(setPhotoCamera(camera, { roll, filter: 'cool', fieldOfView: 75 }))
      const target = project(projection(shot, size, bounds), bounds, target3D)
      expect(target.visible).toBe(true)
      expect(origin[0] + target.x * scale).toBeCloseTo(keep.left + keep.width / 2)
      expect(origin[1] + target.y * scale).toBeCloseTo(keep.top + keep.height / 2)
    }
  }
  const look = lookPresets.modern
  expect(passNotes3D(look, qualityPresets.low).omitted.focus).toBeUndefined()
  expect(passNotes3D(look, { ...qualityPresets.high, depthOfField: 'photo' }).omitted).not.toHaveProperty('focus')
})

test('screen focus follows debanding and edge smoothing and bypasses to their output', () => {
  const owner = view()
  const passes = { ...qualityPresets.high, antiAliasing: 'edges' as const, depthOfField: 'photo' as const }
  const grade = { strongDeband: true }
  const effects = screenFilters(owner, [], [], undefined, () => 0, passes, undefined, undefined, grade)
  expect(effects.nodes.map(({ name }) => name)).toEqual(['deband', 'edge-aa', 'depth-of-field'])
  const focus = effects.nodes.at(-1)!
  expect(focus.reads).toEqual(['edge-aa', 'depth'])
  expect(owner.targets.get(focus.name).description.format).toBe('rgba8unorm')
  expect(focus.when!(shooting)).toBe(true)
  expect(effects.output()).toBe(focus.name)
  expect(focus.when!(picture)).toBe(false)
  expect(effects.output()).toBe('edge-aa')
  const film = screenFilters(view(), [], [], undefined, () => 0, passes, undefined, undefined, grade, [focus])
  expect(film.nodes.map(({ name }) => name)).toEqual(['deband', 'edge-aa'])
})
