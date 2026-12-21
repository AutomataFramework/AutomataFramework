import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cross3D, dot3D, normalize3D, subtract3D, type Vector3D } from '@automataframework/core'
import { readGlb3D, readSkin3D } from '@automataframework/3d/scene'
import { appearance3D, authorFigure3D } from '../src/author.ts'
import { skin } from './poses.ts'
import { walker } from './walk.ts'

type Layer = {
  positions: ArrayLike<number>
  indices: ArrayLike<number>
  joints: number[]
  weights: number[]
  layer: number
  normals: ArrayLike<number>
}
function authored(id: string) {
  const path = new URL('../../examples-3d/figure/public/content/' + id + '.json', import.meta.url)
  const recipe = appearance3D(JSON.parse(readFileSync(path, 'utf8')))
  const result = authorFigure3D(recipe.base, recipe)
  if (!result.ok) throw Error(result.problems[0]!.message)
  const { bytes } = result.value
  const model = readGlb3D(id, bytes)
  if (!model.ok) throw Error(model.problems[0]!.message)
  const binding = readSkin3D(model.value, id)
  if (!binding.ok) throw Error(binding.problems[0]!.message)
  const names = binding.value.joints.map(({ name }) => name)
  const layers = model.value.meshes.map(({ positions, normals, indices, extras }, i): Layer => {
    const { joints, weights } = binding.value.primitives[i]!
    return {
      positions,
      normals: normals!,
      indices,
      joints: Array.from(joints),
      weights: Array.from(weights),
      layer: (extras as { automataLayer: number }).automataLayer,
    }
  })
  return { recipe, bytes, names, layers }
}

/** Distance along a ray to a triangle, or infinity. */
function strike(from: Vector3D, ray: Vector3D, [a, b, c]: Vector3D[]) {
  const ab = subtract3D(b!, a!),
    ac = subtract3D(c!, a!),
    p = cross3D(ray, ac)
  const area = dot3D(ab, p)
  if (Math.abs(area) < 1e-14) return Infinity
  const offset = subtract3D(from, a!)
  const u = dot3D(offset, p) / area,
    q = cross3D(offset, ab)
  const v = dot3D(ray, q) / area,
    distance = dot3D(ac, q) / area
  return u >= 0 && v >= 0 && u + v <= 1 && distance > 0 ? distance : Infinity
}
const points = ({ positions }: Layer) =>
  Array.from({ length: positions.length / 3 }, (_, i) => ({
    x: positions[3 * i]!,
    y: positions[3 * i + 1]!,
    z: positions[3 * i + 2]!,
  }))
const corners = ({ indices }: Layer) =>
  Array.from({ length: indices.length / 3 }, (_, i) => [indices[3 * i]!, indices[3 * i + 1]!, indices[3 * i + 2]!])
/** Metres from a triangle's plane, positive on the side its winding faces. */
function height(point: Vector3D, [a, b, c]: Vector3D[]) {
  return dot3D(normalize3D(cross3D(subtract3D(b!, a!), subtract3D(c!, a!))), subtract3D(point, a!))
}
const actions = {
  wave: { action: { kind: 'wave', progress: 0.5 } },
  reach: { action: { kind: 'reach', progress: 0.5 } },
  crouch: { crouch: 0.9 },
  jump: { action: { kind: 'recover', progress: 0.36 }, speed: 3.4, phase: 0.45 },
} as const

for (const id of ['keeper', 'watchman']) {
  const { recipe, bytes, names, layers } = authored(id)
  const body = layers.find(({ layer }) => layer === 0)!
  const hidden = layers.find(({ layer }) => layer === 30)!
  const worn = layers.filter(({ layer }) => recipe.outfit[layer - 1]?.worn)
  test('RST-141 ' + id + ' boots enclose every toe and hide it', () => {
    const boots = layers.find(({ layer }) => recipe.outfit[layer - 1]?.slot === 'feet')!
    const toe = (index: number) => names[body.joints[4 * index]!]!.startsWith('ball_')
    assert.equal(Array.from(body.indices).filter(toe).length, 0)
    assert.ok(Array.from(hidden.indices).filter(toe).length > 100)
    const around = points(boots)
    const faces = corners(boots).map((face) => face.map((index) => around[index]!))
    let toes = 0
    for (const [index, point] of points(body).entries()) {
      if (!toe(index)) continue
      toes++
      for (const [x, y, z] of [
        [1, 0, 0],
        [-1, 0, 0],
        [0, 1, 0],
        [0, -1, 0],
        [0, 0, 1],
        [0.7, 0, 0.7],
        [-0.7, 0, 0.7],
      ] as const) {
        const from = { ...point, y: Math.max(point.y, 0.002) }
        assert.ok(
          faces.some((face) => strike(from, { x, y, z }, face) < 0.2),
          `toe vertex ${index} shows towards ${[x, y, z].join()}`,
        )
      }
    }
    assert.ok(toes > 100)
  })
  test('RST-142 ' + id + ' keeps skin under its cloth at rest and through four actions', { timeout: 120000 }, () => {
    const play = walker(bytes)
    try {
      const cloths = worn.map((layer) => ({ layer, rest: points(layer), faces: corners(layer) }))
      const rest = points(body)
      // Find the outermost cloth over each visible vertex. Skin may pass an inner layer while that one hides it.
      const covers = [...new Set(Array.from(body.indices))].flatMap((index) => {
        const normal = { x: body.normals[3 * index]!, y: body.normals[3 * index + 1]!, z: body.normals[3 * index + 2]! }
        let far = 0
        let found: { index: number; cloth: number; face: number[]; side: number } | undefined
        for (const [cloth, { rest: sheet, faces }] of cloths.entries())
          for (const face of faces) {
            const triangle = face.map((vertex) => sheet[vertex]!)
            const distance = strike(rest[index]!, normal, triangle)
            if (distance > 0.05 || distance <= far) continue
            far = distance
            found = { index, cloth, face, side: Math.sign(height(rest[index]!, triangle)) }
          }
        return found ? [found] : []
      })
      assert.ok(covers.length > 100)
      for (const [name, change] of Object.entries(actions)) {
        Object.assign(play.intent, { action: undefined, crouch: 0, speed: 0, phase: 0 }, change)
        for (let i = 0; i < 4; i++) play.step()
        const flesh = skin(body, play.matrices)
        const posed = cloths.map(({ layer }) => skin(layer, play.matrices))
        const through = covers.flatMap(({ index, cloth, face, side }) => {
          const depth =
            side *
            height(
              flesh[index]!,
              face.map((vertex) => posed[cloth]![vertex]!),
            )
          return depth < -0.001 ? [{ index, bone: names[body.joints[4 * index]!], cloth, depth }] : []
        })
        assert.deepEqual(through, [], name)
      }
    } finally {
      play.close()
    }
  })
}
