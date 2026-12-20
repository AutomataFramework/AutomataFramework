import { expect, test } from 'bun:test'
import { readGlb3D, readSplats3D, readSkin3D } from '../../../src/scene.ts'
import { checked } from '../../lib/figure-fixture.ts'
import { glb, crate } from '../../lib/glb.ts'
import { bake, bytes, options } from '../bake/fixture.ts'
test('BAKE-3 and BAKE-4 a single point primitive round trips with the original bind hierarchy', () => {
  const model = checked(readGlb3D('hero.glb', bytes))
  const output = checked(readSplats3D('hero.splat.glb', bake({ ...options, count: 400 })))
  const { source, splats } = output
  expect(source.meshes).toHaveLength(1)
  expect(source.meshes[0]!.primitives).toHaveLength(1)
  expect(source.meshes[0]!.primitives[0]!.extensions).toEqual({
    KHR_gaussian_splatting: { kernel: 'ellipse', colorSpace: 'srgb_rec709_display' },
  })
  expect(source.accessors.slice(0, 7).map((a) => [a.type, a.componentType, a.count])).toEqual(
    (['VEC3', 'VEC4', 'VEC3', 'SCALAR', 'VEC3', 'VEC4', 'VEC4'] as const).map((type, index) => [
      type,
      index === 5 ? 5121 : 5126,
      400,
    ]),
  )
  expect(source.images).toEqual([])
  expect(source.animations).toEqual([])
  expect(checked(readSkin3D(output, 'out')).joints).toEqual(checked(readSkin3D(model, 'in')).joints)
  expect(source.nodes.slice(1)).toEqual(model.source.nodes.slice(1))
  const points = splats[0]!
  expect(points.count).toBe(400)
  expect(points.joints).toHaveLength(1600)
  expect(points.weights).toHaveLength(1600)
  for (let start = 0; start < 1600; start += 4)
    expect(points.weights!.slice(start, start + 4).reduce((sum, value) => sum + value, 0)).toBeCloseTo(1, 6)
})
test('unskinned triangles need no texture and carry no skin', () => {
  const input = crate()
  input.source.meshes[0]!.primitives[0]!.material = 1
  const output = checked(readSplats3D('plain', bake(options, glb(input))))
  expect(output.source.skins).toEqual([])
  expect(output.splats[0]!.joints).toBeUndefined()
  expect(output.splats[0]!.colours.slice(0, 3).map((value) => Math.round(value * 255))).toEqual([0, 255, 0])
})
