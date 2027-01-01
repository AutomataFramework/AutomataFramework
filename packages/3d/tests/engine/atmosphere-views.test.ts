import { expect, test } from 'bun:test'
import {
  atmospherePresets,
  atmosphereVolume,
  cameras3D,
  physicalEV100,
  resolveAtmosphere,
  resolveScene,
  scene3D,
  type AtmosphereOverride,
} from '../../src/scene.ts'
import { cameraFrame3D } from '../../src/look-engine/surface/frame.ts'
import { filmOffset } from '../../src/shaders/shared/layout.ts'
import { adaptLook3D } from '../../src/look/adapter.ts'
import { compose } from '../../src/geometry/matrix.ts'
import { modern } from '../../src/look.ts'
import type { SecondView } from '../../src/index.ts'

const point = (x: number) => ({ x, y: 0, z: 0 })
const day = atmospherePresets.day!
const fog = atmospherePresets.fog!
const volume: AtmosphereOverride = {
  id: 'yard',
  priority: 1,
  weight: 1,
  fade: 2,
  shape: 'box',
  size3D: { x: 2, y: 2, z: 2 },
  position3D: point(0),
  atmosphere: fog,
  groups: ['fog'],
}

test('priorities and ids order partial overrides without changing the inputs', () => {
  const overrides = Object.freeze([
    { ...volume, id: 'b', weight: 0.5 },
    { ...volume, id: 'a', atmosphere: day },
    { ...volume, priority: 0, id: 'z' },
  ])
  const saved = structuredClone(overrides)
  const air = resolveAtmosphere(day, overrides, point(0))
  expect(air).toEqual(resolveAtmosphere(day, overrides.toReversed(), point(0)))
  expect(air.fog.density).toBeCloseTo(fog.fog.density / 2)
  expect({ ...air, fog: day.fog }).toEqual(day)
  expect(overrides).toEqual(saved)
  expect(resolveAtmosphere(day, [{ ...volume, groups: ['grade', 'gains'] }], point(0))).toEqual({
    ...day,
    grade: fog.grade,
    gains: fog.gains,
  })
})

test('both shapes fade smoothly inside the edge and handle hard edges and empty regions', () => {
  for (const shape of ['box', 'sphere'] as const) {
    const sample = (x: number, settings: Partial<AtmosphereOverride> = {}) =>
      resolveAtmosphere(day, [{ ...volume, shape, ...settings }], point(x))
    expect(sample(0).fog).toEqual(fog.fog)
    expect(sample(1.5).fog.density).toBeCloseTo(fog.fog.density * 0.15625)
    expect(sample(2)).toBe(day)
    expect(sample(2, { fade: 0 }).fog).toEqual(fog.fog)
    expect(sample(2.01, { fade: 0 })).toBe(day)
    expect(sample(0, { size3D: point(0), fade: 0 })).toBe(day)
    expect(sample(0, { weight: 0 })).toBe(day)
  }
  const fields = { shape: 'sphere', size3D: point(1), atmosphere: fog.id, groups: ['fog'] }
  expect(atmosphereVolume.parse(fields)).toMatchObject({ priority: 0, fade: 2, weight: 1 })
  expect(atmosphereVolume.safeParse({ ...fields, groups: [] }).success).toBe(false)
})

test('each camera starts from its own atmosphere and removing a camera override restores the look', () => {
  const rig = cameras3D({ atmosphere: 'day' })
  const camera = {
    position3D: point(0),
    target3D: point(1),
    projection: { type: 'perspective' as const, fieldOfView: 45 },
    near: 0.1,
    far: 40,
  }
  const view: SecondView = { camera, atmosphere: 'fog' }
  const room = adaptLook3D({ ...modern, atmosphere: 'night' }, 'medium', false)
  const monitor = adaptLook3D(room.look, 'medium', false)
  room.atCamera({ ...camera, atmosphere: rig.atmosphere })
  monitor.atCamera({ ...view.camera, atmosphere: view.atmosphere })
  expect(room.air.fog).toEqual(day.fog)
  expect(monitor.air.fog).toEqual(fog.fog)
  monitor.atCamera(camera)
  expect(monitor.air).toBe(atmospherePresets.night!)
  expect(room.air).toBe(day)
})

test('a moving scaled volume keeps its fade in world metres', () => {
  const look = adaptLook3D({ ...modern, atmosphere: 'day' }, 'medium', false)
  const scene = resolveScene(
    scene3D({
      format: 2,
      id: 'room',
      kind: 'scene3D',
      objects: [
        {
          id: 'mist',
          components: {
            atmosphereVolume3D: { shape: 'box', size3D: volume.size3D, groups: ['fog'], atmosphere: 'fog' },
          },
        },
      ],
    }),
  )
  scene.currentWorld = () => compose(point(6), undefined, { x: 2, y: 1, z: 1 })
  look.atCamera({ position3D: point(3), target3D: point(0) }, scene)
  expect(look.air.fog.density).toBeCloseTo(fog.fog.density / 2)
  look.atCamera({ position3D: point(1), target3D: point(0) }, scene)
  expect(look.air).toBe(day)
})

const draw = () => cameraFrame3D({}, { hdr: true, antiAliasing: 'off' }, 16, 16, true)

test('physical settings replace metering for one frame and reject invalid values', () => {
  const physical = { aperture: 8, shutter: 1 / 128, sensitivity: 200 }
  expect(physicalEV100(physical)).toBe(12)
  expect(cameras3D({ physical }).physical).toEqual(physical)
  expect(cameras3D()).not.toHaveProperty('physical')
  for (const key of Object.keys(physical))
    for (const value of [0, -1, NaN, Infinity, 1e8])
      expect(() => cameras3D({ physical: { ...physical, [key]: value } })).toThrow()
  const matrix = new Float32Array(16)
  expect(draw()(matrix, point(0), cameras3D().physical)).toEqual(draw()(matrix, point(0)))
  const camera = draw()
  const fixed = camera(matrix, point(0), physical).data
  expect(fixed[0]).toBeCloseTo(40000 / 4096)
  expect(fixed[filmOffset.hasFixedExposure]).toBe(1)
  expect(camera(matrix, point(0)).data[filmOffset.hasFixedExposure]).toBe(0)
})
