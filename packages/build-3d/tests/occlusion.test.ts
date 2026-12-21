import { expect, test } from 'bun:test'
import { harmonics3D } from '@automataframework/3d/scene'
import { normalize3D } from '@automataframework/core'
import { lightOcclusion3D } from '../src/index.ts'
import { settings, traceProbe } from '../src/features/light-trace/trace.ts'

const origin = { x: 0, y: 0, z: 0 }
const plane = (z: number) => [0, 0, z, 2, 0, z, 0, 2, z]
const forward = { x: -0, y: 0, z: 1 }

test('parallel rays include slab edges and a shadow stops strictly before its light', () => {
  const cast = lightOcclusion3D({ meshes: [] }, [new Float32Array([5, 4, 3, 2, 1].flatMap(plane))])
  for (const x of [0, 2]) {
    const point = { ...origin, x }
    const hit = cast(point, forward, 6)
    expect(hit?.distance).toBe(1)
    expect(cast(point, forward, 1)).toBeUndefined()
    expect(cast.shadow(point, forward, 1)).toBe(false)
    expect(cast.shadow(point, forward, 1 + Number.EPSILON)).toBe(true)
    expect(cast({ ...point, z: 1 }, forward)?.position3D.z).toBe(2)
    expect(hit?.position3D.z).toBe(1)
  }
  expect(cast.shadow({ ...origin, x: -1 }, forward, Infinity)).toBe(false)
  expect(lightOcclusion3D({ meshes: [] })(origin, forward)).toBeUndefined()
})

test('equal-depth faces use input order even when traversal visits the other leaf first', () => {
  const flat = [0, 0, 1, 2, 0, 1, 0, 2, 1]
  const tilted = [0, 0, 1, -2, 0, 3, 0, 2, 1]
  for (const [first, second] of [
    [flat, tilted],
    [tilted, flat],
  ] as const) {
    const single = lightOcclusion3D({ meshes: [] }, [new Float32Array(first)])
    const cast = lightOcclusion3D({ meshes: [] }, [new Float32Array([...first, ...second, ...second, ...first])])
    expect(cast(origin, forward)).toEqual(single(origin, forward))
  }
})

test('probe projection matches the runtime harmonic basis in every band', () => {
  const config = settings.parse({})
  for (const key of config.sunKeys) {
    const direct = new Float64Array(27)
    traceProbe(() => undefined, origin, config, key, 0, undefined, direct)
    const basis = harmonics3D(normalize3D(key.direction))
    expect([...direct]).toEqual(
      basis.flatMap((value, band) => {
        const factor = value * Math.PI * (band === 0 ? 1 : band < 4 ? 2 / 3 : 1 / 4)
        return key.colour.map((channel) => channel * factor)
      }),
    )
  }
})
