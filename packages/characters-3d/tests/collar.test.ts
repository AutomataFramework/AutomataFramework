import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cross3D, dot3D, normalize3D, subtract3D, type Vector3D } from '@automataframework/core'
import { buildOutfit3D, shapeBody3D } from '../src/author.ts'
import { actions, authored, strike } from './layers.ts'
import { skin } from './poses.ts'
import { distanceTo } from './surface.ts'
import { walker } from './walk.ts'

type Garment = ReturnType<typeof buildOutfit3D>['layers'][number]
/** Where each patch of a garment keeps its vertices. */
function patches({ patches: list }: Garment) {
  let end = 0
  return list.map(({ name, nu, nv }) => ({ name, nu, nv, first: end, end: (end += nu * nv) }))
}
const facing = ([a, b, c]: Vector3D[]) => normalize3D(cross3D(subtract3D(b!, a!), subtract3D(c!, a!)))
const triangles = (indices: number[]) =>
  Array.from({ length: indices.length / 3 }, (_, i) => indices.slice(3 * i, 3 * i + 3))
const read = (values: ArrayLike<number>): Vector3D[] =>
  Array.from({ length: values.length / 3 }, (_, i) => ({
    x: values[3 * i]!,
    y: values[3 * i + 1]!,
    z: values[3 * i + 2]!,
  }))
const slung = ({ on }: { on: string }) => on.startsWith('sling')
/** A strap as rows of points, with the direction its front faces at each row. */
function strapRows(points: Vector3D[], { first, nu, nv }: { first: number; nu: number; nv: number }) {
  const at = (row: number, u: number) => points[first + row * nu + u]!
  const middle = (nu - 1) / 2
  return Array.from({ length: nv - 1 }, (_, row) => ({
    points: Array.from({ length: nu - 2 }, (_value, u) => at(row, u + 1)),
    ray: facing([at(row, middle + 1), at(row, middle - 1), at(row + 1, middle)]),
  }))
}

for (const id of ['keeper', 'watchman']) {
  const { recipe, bytes, names, layers } = authored(
    new URL('../../examples-3d/figure/public/content/' + id + '.json', import.meta.url),
  )
  const outfit = buildOutfit3D(shapeBody3D(recipe.base, recipe.body), recipe.outfit)
  /** Skin garments into every pose. */
  function posed(check: (pose: string, skinned: (garment: number) => Vector3D[]) => void) {
    const play = walker(bytes)
    try {
      for (const [pose, change] of Object.entries({ rest: {}, ...actions })) {
        Object.assign(play.intent, { action: undefined, crouch: 0, speed: 0, phase: 0 }, change)
        for (let i = 0; i < 4; i++) play.step()
        check(pose, (garment) =>
          skin(
            layers.find(({ layer }) => layer === garment + 1)!,
            play.matrices,
          ),
        )
      }
    } finally {
      play.close()
    }
  }
  const coat = recipe.outfit.findIndex(({ slot }) => slot === 'coat')
  const { indices, joints, weights } = outfit.layers[coat]!
  const parts = patches(outfit.layers[coat]!)

  test('RST-145 ' + id + ' collar points rest on the coat in every pose', () => {
    const cut = parts[recipe.outfit[coat]!.panels.length - 1]!.end
    const cloth = triangles(indices).filter((face) => face.every((vertex) => vertex < cut))
    const { first, nu, nv } = parts.find(({ name }) => name === 'collar')!
    // The outer edge of the fall, along both points.
    const edge = first + (nv - 2) * nu
    const tips = [0, 1, 2, 3].flatMap((i) => [edge + i, edge + nu - 1 - i])
    posed((pose, skinned) => {
      const points = skinned(coat)
      const distance = distanceTo(points, cloth.flat())
      for (const tip of tips) {
        const gap = distance(points[tip]!)
        assert.ok(gap > 0.003 && gap < (pose === 'rest' ? 0.006 : 0.012), `${pose} vertex ${tip}: ${gap}`)
      }
    })
  })
  const belt = recipe.outfit.findIndex(({ panels }) => panels.some(slung))
  if (belt < 0) continue
  test('RST-145 ' + id + ' baldric stays outside the coat and collar in every pose', () => {
    const band = patches(outfit.layers[belt]!)[recipe.outfit[belt]!.panels.findIndex(slung)]!
    // A strap passes under the arms, so sleeves may cover it.
    const arm = names.map((name) => /^(upperarm|lowerarm|hand)_/.test(name))
    const sleeve = (vertex: number) =>
      [0, 1, 2, 3].reduce((sum, k) => sum + (arm[joints[4 * vertex + k]!] ? weights[4 * vertex + k]! : 0), 0) > 0.5
    const trunk = triangles(indices).filter((face) => !face.some(sleeve))
    posed((pose, skinned) => {
      const cloth = skinned(coat)
      const faces = trunk.map((face) => face.map((vertex) => cloth[vertex]!))
      const near = (from: Vector3D, ray: Vector3D) => Math.min(...faces.map((face) => strike(from, ray, face)))
      const buried = strapRows(skinned(belt), band).flatMap(({ points, ray }, row) =>
        points.map((point) => near(point, ray)).flatMap((above) => (above < 0.03 ? [[row, above]] : [])),
      )
      assert.deepEqual(buried, [], pose)
    })
  })
  test('RST-145 ' + id + ' baldric faces outward over either shoulder', () => {
    for (const side of ['left', 'right']) {
      const worn = structuredClone(recipe.outfit)
      const panel = worn[belt]!.panels.findIndex(slung)
      worn[belt]!.panels[panel]!.on = side === 'left' ? 'sling-left' : 'sling-right'
      const mesh = buildOutfit3D(shapeBody3D(recipe.base, recipe.body), worn).layers[belt]!
      const points = read(mesh.positions)
      const { first, end } = patches(mesh)[panel]!
      const strap = points.slice(first, end)
      const heart = strap.reduce((sum, { z }) => sum + z / strap.length, 0)
      const chest = strap.filter(({ z }) => z > heart + 0.05).length
      assert.ok(chest > 20, side)
      for (const [i, normal] of read(mesh.normals).slice(first, end).entries())
        if (Math.abs(strap[i]!.z - heart) > 0.05)
          assert.ok(dot3D(normal, { x: 0, y: 0, z: Math.sign(strap[i]!.z - heart) }) > 0, side + ' vertex ' + i)
      for (const face of triangles(mesh.indices).filter((all) => all.every((v) => v >= first && v < end))) {
        const corners = face.map((vertex) => points[vertex]!)
        const lean = Math.min(...corners.map(({ z }) => Math.abs(z - heart)))
        if (lean > 0.05) assert.ok(facing(corners).z * (corners[0]!.z - heart) > 0, side)
      }
    }
  })
}
