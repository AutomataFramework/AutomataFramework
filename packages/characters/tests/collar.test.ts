import { shapeBody } from './files.ts'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cross, dot, normalize3D, subtract3D, type Vector3D } from '@automataframework/core'
import { assertClear, assertFolds } from './hair-contact.ts'
import { scalp3D } from '../src/hair/scalp.ts'
import { buildHair, buildOutfit } from '../src/author.ts'
import { actions, authored, beside, strike } from './layers.ts'
import { boneRows } from '@automataframework/3d'
import { outfitMotion } from '../../cloth/tests/outfit.ts'
import { skin, displace } from './poses.ts'
import { distanceTo } from './surface.ts'
import { walker } from './walk.ts'

type Garment = ReturnType<typeof buildOutfit>['layers'][number]
/** Where each patch of a garment keeps its vertices. */
function patches({ patches: list }: Garment) {
  let end = 0
  return list.map(({ name, nu, nv }) => ({ name, nu, nv, first: end, end: (end += nu * nv) }))
}
const facing = ([a, b, c]: Vector3D[]) => normalize3D(cross(subtract3D(b!, a!), subtract3D(c!, a!)))
const triangles = (indices: number[]) =>
  Array.from({ length: indices.length / 3 }, (_, i) => indices.slice(3 * i, 3 * i + 3))
const read = (values: ArrayLike<number>): Vector3D[] =>
  Array.from({ length: values.length / 3 }, (_, i) => ({
    x: values[3 * i]!,
    y: values[3 * i + 1]!,
    z: values[3 * i + 2]!,
  }))
const slung = ({ on }: { on: string }) => on.startsWith('sling')
/** Steps along each side of a strap's triangle, so samples also land on its edges and in its interior. */
const steps = 4
/** Points spread over every triangle of a strap, both long edges included, with the way its front faces there. */
function strapSamples(
  points: Vector3D[],
  faces: number[][],
  { first, nu, nv }: { first: number; nu: number; nv: number },
) {
  const at = (row: number, u: number) => points[first + row * nu + u]!
  const middle = (nu - 1) / 2
  return faces.map((face) => {
    const row = Math.min(nv - 2, ...face.map((vertex) => Math.floor((vertex - first) / nu)))
    const [a, b, c] = face.map((vertex) => points[vertex]!) as [Vector3D, Vector3D, Vector3D]
    const samples = []
    for (let i = 0; i <= steps; i++)
      for (let j = 0; i + j <= steps; j++) {
        const [s, t] = [i / steps, j / steps]
        const blend = (axis: 'x' | 'y' | 'z') => a[axis] * (1 - s - t) + b[axis] * s + c[axis] * t
        samples.push({ x: blend('x'), y: blend('y'), z: blend('z') })
      }
    return { row, samples, ray: facing([at(row, middle + 1), at(row, middle - 1), at(row + 1, middle)]) }
  })
}

for (const id of ['keeper', 'watchman']) {
  // oxlint-disable-next-line no-await-in-loop -- keep one set of fitted layers in memory at a time.
  const { recipe, bytes, names, layers } = await authored(
    new URL('../../examples-3d/figure/public/content/' + id + '.json', import.meta.url),
  )
  const body = shapeBody(recipe.base, recipe.body)
  const outfit = buildOutfit(body, recipe.outfit)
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

  test(id + ' hair clears the stand and fall in every check pose', { timeout: 30000 }, () => {
    const coatMesh = layers.find((part) => part.layer === coat + 1)!
    const { first, end } = parts.find((part) => part.name === 'collar')!
    const collar = Array.from(coatMesh.indices).filter((vertex) => vertex >= first && vertex < end)
    const [solid, wisps] = layers.filter((part) => part.layer === 31)
    const hair = { ...solid!, indices: [...Array.from(solid!.indices), ...Array.from(wisps!.indices)] }
    assertClear(body, hair, { ...coatMesh, indices: collar })
    const loose = buildHair(body, recipe.hair)
    assertFolds(hair, scalp3D(body).center, loose.rigid.length, Math.max(...hair.indices) + 1)
    if (id === 'keeper') {
      const offsets = loose.pins
        .filter((_, i) => i % 3 === 1)
        .map((root) =>
          Array.from({ length: 12 }, (_, row) => {
            const at = 3 * (root + 3 * row)
            return Math.hypot(...[0, 1, 2].map((axis) => hair.positions[at + axis]! - loose.positions[at + axis]!))
          }),
        )
      assert.ok(offsets.some((lock) => lock.at(-1)! > 0.01 && lock[10]! > 0.001 && lock[9]! > 0.001))
    }
  })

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
  test('RST-145 ' + id + ' baldric stays outside the coat and collar in every pose', { timeout: 30000 }, () => {
    const band = patches(outfit.layers[belt]!)[recipe.outfit[belt]!.panels.findIndex(slung)]!
    // A strap passes under the arms, so sleeves may cover it.
    const arm = names.map((name) => /^(upperarm|lowerarm|hand)_/.test(name))
    const sleeve = (vertex: number) =>
      [0, 1, 2, 3].reduce((sum, k) => sum + (arm[joints[4 * vertex + k]!] ? weights[4 * vertex + k]! : 0), 0) > 0.5
    const trunk = triangles(indices).filter((face) => !face.some(sleeve))
    const strap = triangles(outfit.layers[belt]!.indices).filter((face) =>
      face.every((vertex) => vertex >= band.first && vertex < band.end),
    )
    assert.equal(strap.length, 2 * (band.nu - 1) * (band.nv - 1))
    function clear(pose: string, skinned: (garment: number) => Vector3D[]) {
      const cloth = skinned(coat)
      const faces = trunk.map((face) => face.map((vertex) => cloth[vertex]!))
      const buried = strapSamples(skinned(belt), strap, band).flatMap(({ row, samples, ray }) => {
        // Only cloth within reach of the triangle's middle can cover a sample by 3 centimetres.
        const close = faces.filter((face) => beside(samples[7]!, face, 0.08))
        return samples.flatMap((sample) => {
          const above = Math.min(...close.map((face) => strike(sample, ray, face)))
          return above < 0.03 ? [[row, above]] : []
        })
      })
      assert.deepEqual(buried, [], pose)
    }
    posed(clear)
    const play = walker(bytes)
    try {
      const data = Buffer.from(bytes)
      const particles = JSON.parse(data.toString('utf8', 20, 20 + data.readUInt32LE(12))).extras.automataCloth
      const order = play.rig.joints.map((_, i) => i)
      const motion = outfitMotion({ particles, order, rig: play.rig })
      for (let tick = 0; tick < 12; tick++) {
        play.intent.speed = tick < 8 ? 3.4 : 0
        play.intent.phase = tick / 16
        play.step()
        const offsets = motion.step(boneRows(order, play.matrices), tick)
        if (tick < 8) continue
        clear('stop ' + tick, (index) => {
          const layer = layers.find((part) => part.layer === index + 1)!
          const points = skin(layer, play.matrices)
          displace(points, layer.cloth!, offsets)
          return points
        })
      }
    } finally {
      play.close()
    }
  })
  test('RST-145 ' + id + ' baldric faces outward over either shoulder', { timeout: 30000 }, () => {
    for (const side of ['left', 'right']) {
      const worn = structuredClone(recipe.outfit)
      const panel = worn[belt]!.panels.findIndex(slung)
      worn[belt]!.panels[panel]!.on = side === 'left' ? 'sling-left' : 'sling-right'
      const mesh = buildOutfit(shapeBody(recipe.base, recipe.body), worn).layers[belt]!
      const points = read(mesh.positions)
      const { first, end } = patches(mesh)[panel]!
      const strap = points.slice(first, end)
      const heart = strap.reduce((sum, { z }) => sum + z / strap.length, 0)
      const chest = strap.filter(({ z }) => z > heart + 0.05).length
      assert.ok(chest > 20, side)
      for (const [i, normal] of read(mesh.normals).slice(first, end).entries())
        if (Math.abs(strap[i]!.z - heart) > 0.05)
          assert.ok(dot(normal, { x: 0, y: 0, z: Math.sign(strap[i]!.z - heart) }) > 0, side + ' vertex ' + i)
      for (const face of triangles(mesh.indices).filter((all) => all.every((v) => v >= first && v < end))) {
        const corners = face.map((vertex) => points[vertex]!)
        const lean = Math.min(...corners.map(({ z }) => Math.abs(z - heart)))
        if (lean > 0.05) assert.ok(facing(corners).z * (corners[0]!.z - heart) > 0, side)
      }
    }
  })
}
