import { expect, test } from 'bun:test'
import { fracture, scene3D } from '../../src/scene.ts'

const scene = (fracture3D: unknown) =>
  scene3D({ format: 2, kind: 'scene3D', id: 'room', objects: [{ id: 'panel', components: { fracture3D } }] })

test('fracture3D accepts only bounded integer settings and a material reference', () => {
  const valid = { cells: 4, seed: 0, inside: 'stone' }
  expect(scene(valid).objects[0]!.components?.fracture3D).toEqual(valid)
  expect(() => scene({ ...valid, cells: 64, seed: 2147483647 })).not.toThrow()
  for (const cells of [3, 4.5, 65]) expect(() => scene({ ...valid, cells })).toThrow()
  for (const seed of [-1, 1.5, 2147483648]) expect(() => scene({ ...valid, seed })).toThrow()
  for (const inside of [undefined, '', 'not a name', 7]) expect(() => scene({ ...valid, inside })).toThrow()
  expect(() => scene({ ...valid, extra: true })).toThrow()
  expect(fracture.shape.inside.meta()).toMatchObject({
    'x-automata': { reference: 'material3D', control: 'reference' },
  })
})
