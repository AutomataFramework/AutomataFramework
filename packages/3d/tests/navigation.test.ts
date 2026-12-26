import { expect, test } from 'bun:test'
import { scene3D, prefab3D } from '../src/scene.ts'

const obstacle = (radius: number) => ({ id: 'cart', components: { navigationObstacle3D: { radius } } })
const scene = (radius: number) => scene3D({ format: 2, kind: 'scene3D', id: 'street', objects: [obstacle(radius)] })

test('a temporary obstacle belongs to a scene object or prefab and needs no sector bake', () => {
  expect(scene(0.6).objects[0]).toMatchObject(obstacle(0.6))
  expect(prefab3D({ format: 1, kind: 'prefab3D', id: 'stall', objects: [obstacle(1)] }).objects[0]).toMatchObject(
    obstacle(1),
  )
  for (const radius of [0, -0.5]) expect(() => scene(radius)).toThrow()
})
