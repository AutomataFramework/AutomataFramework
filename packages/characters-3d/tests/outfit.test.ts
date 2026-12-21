import { inflateSync } from 'node:zlib'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compose3D, poseFigure3D } from '@automataframework/3d/scene'
import {
  garmentColour3D,
  buildHair3D,
  buildAtlas3D,
  bindCloth3D,
  fitGarment3D,
  shapeBody3D,
  defaultAppearance3D,
} from '../src/author.ts'

type Body = ReturnType<typeof shapeBody3D>
type Mesh = Pick<Body, 'positions' | 'weights' | 'joints' | 'indices'>
const poses: [string, number, number][] = [
  ['pelvis', 0, 0],
  ['spine_01', 0, 12],
  ['spine_03', 1, -15],
  ['spine_04', 2, 10],
  ['spine_05', 0, -12],
  ['upperarm_l', 2, 20],
  ['upperarm_r', 2, -20],
  ['lowerarm_l', 0, 20],
  ['lowerarm_r', 0, -20],
  ['neck_01', 1, 18],
  ['thigh_l', 0, 15],
]
function matrices(body: Body, [name, axis, degrees]: (typeof poses)[number]) {
  const result: number[] = []
  poseFigure3D(
    body.rig,
    [
      (pose, rig) => {
        const i = 4 * rig.joints.findIndex((joint) => joint.name === name)
        const angle = (degrees * Math.PI) / 360
        const rotation = pose.rotations.slice(i, i + 4)
        for (let j = 0; j < 3; j++) {
          const delta =
            j === axis ? rotation[3]! : j === (axis + 1) % 3 ? rotation[(axis + 2) % 3]! : -rotation[(axis + 1) % 3]!
          pose.rotations[i + j] = rotation[j]! * Math.cos(angle) + delta * Math.sin(angle)
        }
        pose.rotations[i + 3] = rotation[3]! * Math.cos(angle) - rotation[axis]! * Math.sin(angle)
      },
    ],
    compose3D({ x: 0, y: 0, z: 0 }),
    result,
  )
  return result
}
function skin(mesh: Mesh, transforms: number[]) {
  return Array.from({ length: mesh.positions.length / 3 }, (_, vertex) => {
    const point = [0, 0, 0]
    for (let slot = 0; slot < 4; slot++) {
      const index = vertex * 4 + slot
      for (let row = 0; row < 3; row++) {
        const start = mesh.joints[index]! * 16 + row
        let value = transforms[start + 12]!
        for (let k = 0; k < 3; k++) value += transforms[start + k * 4]! * mesh.positions[vertex * 3 + k]!
        point[row] = point[row]! + mesh.weights[index]! * value
      }
    }
    return { x: point[0]!, y: point[1]!, z: point[2]! }
  })
}
const cell = (value: number) => Math.floor(value * 40)
function intersections(body: Body, transforms: number[], slope: number) {
  const points = skin(body, transforms).map(({ x, y, z }) => ({ x: x + slope * z, y, z }))
  const bins = new Map<number, number[]>()

  for (let i = 0; i < body.indices.length; i += 3) {
    const ys = body.indices.slice(i, i + 3).map((index) => cell(points[index]!.y))
    for (let j = Math.min(...ys); j <= Math.max(...ys); j++) {
      if (!bins.has(j)) bins.set(j, [])
      bins.get(j)!.push(i)
    }
  }
  return (x: number, y: number, z: number) => {
    x += slope * z
    const hits: number[] = []
    for (const i of bins.get(cell(y)) ?? []) {
      const a = points[body.indices[i]!]!,
        b = points[body.indices[i + 1]!]!,
        c = points[body.indices[i + 2]!]!
      const det = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)
      if (!det) continue
      const u = ((x - a.x) * (c.y - a.y) - (y - a.y) * (c.x - a.x)) / det
      const v = ((b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x)) / det
      if (u >= 0 && v >= 0 && u + v <= 1) hits.push(a.z + u * (b.z - a.z) + v * (c.z - a.z))
    }
    return (hits.filter((value) => value > z).length % 2) + (hits.filter((value) => value < z).length % 2)
  }
}
for (const base of ['automata-boy', 'automata-girl'] as const) {
  const recipe = defaultAppearance3D(base)
  const body = shapeBody3D(base, recipe.body)
  for (const closure of ['zip', 'open'] as const)
    test('RST-38 ' + base + ' ' + closure, () => {
      const garment = fitGarment3D(body, { ...recipe.garment, closure })
      const edges = new Map<string, number>()
      for (const [i, a] of garment.indices.entries()) {
        const b = garment.indices[i % 3 === 2 ? i - 2 : i + 1]!
        const key = [a, b].toSorted().join()
        edges.set(key, (edges.get(key) ?? 0) + 1)
      }
      assert.deepEqual(new Set(edges.values()), new Set([2]))
      for (const { landmark, ease } of recipe.garment.sections) {
        const height = body.rig.joints.find((joint) => joint.name === landmark)!.bind[13]!
        const anchors = garment.anchors.filter((anchor) => Math.abs(anchor.y - height) < 1e-6)
        assert.ok(anchors.length > 10)
        for (const { vertex, x, y, z } of anchors) {
          const offset = vertex * 3
          const distance = Math.hypot(
            garment.positions[offset]! - x,
            garment.positions[offset + 1]! - y,
            garment.positions[offset + 2]! - z,
          )
          assert.ok(Math.abs(distance - ease) < 0.001)
        }
      }
      for (const pose of poses) {
        const transforms = matrices(body, pose)
        // Vote over six directions because the published meshes have open seams.
        const rays = [0, 1.5, -1.5].map((slope) => intersections(body, transforms, slope))
        const points = skin(garment, transforms)
        const inside = []
        for (let sample = 0; sample < 2000; sample++) {
          const start = 3 * Math.floor(((sample + 0.5) * garment.indices.length) / 6000)
          const a = points[garment.indices[start]!]!,
            b = points[garment.indices[start + 1]!]!,
            c = points[garment.indices[start + 2]!]!
          const x = (a.x + b.x + c.x) / 3,
            y = (a.y + b.y + c.y) / 3,
            z = (a.z + b.z + c.z) / 3
          if (rays.reduce((votes, ray) => votes + ray(x, y, z), 0) > 3) inside.push([x, y, z])
        }
        assert.deepEqual(inside, [], pose.join())
      }
    })
  test('RST-37 ' + base + ' binds strips and fabric and paints one atlas', { timeout: 30_000 }, () => {
    const garment = fitGarment3D(body, recipe.garment)
    const plain = buildHair3D(body, recipe.hair)
    const hair = buildHair3D(body, {
      ...recipe.hair,
      pieces: [
        {
          guide: [
            [0.3, 0.2, 0.4],
            [0.2, 0.1, 1.1],
            [-0.7, 0.25, 1.2],
            [-1, 0.63, 0.55],
          ],
          width: 0.24,
        },
      ],
    })
    assert.ok(hair.indices.length > plain.indices.length)
    assert.equal(plain.pins.length, 2 * recipe.hair.locks)
    const cloth = bindCloth3D(garment, hair)
    assert.ok(cloth.particles.length <= 256)
    for (const name of ['hair', 'garment'] as const) {
      const mesh = name === 'hair' ? hair : garment
      const { _CLOTH_PARTICLES: particleIndices, _CLOTH_WEIGHTS: particleWeights } = cloth[name]
      assert.ok(particleIndices instanceof Uint8Array)
      assert.ok(particleWeights instanceof Float32Array)
      assert.ok(cloth.particles.some((p) => p.mesh === name && p.pinned))
      assert.ok(cloth.particles.some((p) => p.mesh === name && !p.pinned))
      assert.ok(mesh.positions.every(Number.isFinite))
      for (const array of [mesh.weights, mesh.joints, particleIndices, particleWeights])
        assert.equal(array.length, (mesh.positions.length / 3) * 4)
      for (let i = 0; i < mesh.joints.length; i += 4) {
        if (name === 'hair') assert.equal(body.rig.joints[mesh.joints[i]!]!.name, 'head')
        for (const weights of [mesh.weights, particleWeights]) {
          let sum = 0
          for (let j = i; j < i + 4; j++) {
            assert.ok(mesh.joints[j]! < 63 && weights[j]! >= 0)
            assert.equal(cloth.particles[particleIndices[j]!]!.mesh, name)
            sum += weights[j]!
          }
          assert.ok(Math.abs(sum - 1) < 1e-6)
        }
      }
    }
    const atlas = buildAtlas3D(body, garment, hair, recipe)
    const bytes = Buffer.from(atlas.png)
    assert.equal(bytes.readUInt32BE(16), 2048)
    assert.equal(bytes.readUInt32BE(20), 2048)
    for (const [name, uv] of Object.entries(atlas.coordinates)) {
      assert.ok(
        uv.every(
          (value, i) => value >= 0 && value <= 1 && value > 0.5 === (i % 2 ? name === 'hair' : name === 'garment'),
        ),
      )
    }
    assert.deepEqual(buildAtlas3D(body, garment, hair, recipe).png, atlas.png)
    assert.equal(
      createHash('sha256').update(bytes).digest('hex'),
      base === 'automata-boy'
        ? '81daf257407c48a57d68cb40d0b2df2efb999f93a13c8258b93f979e5a26407a'
        : 'd4d4c5e66baa4c977fbfdc4b43c02dbe5785c2f5fb8decd9c3ccd8a70c47431b',
    )
  })
}
test('all three patterns and five fabric colours', () => {
  const garment = defaultAppearance3D('automata-boy').garment
  const { shell, trim, lining, legs, shoes } = garment.fabric
  for (const pattern of ['solid', 'stripe', 'sash'] as const) {
    const colour = (u: number, v: number) => garmentColour3D({ ...garment, pattern }, u, v)
    assert.equal(colour(0.2, 0.21), pattern === 'stripe' ? trim : shell)
    assert.equal(colour(0.46, 0.26), pattern === 'sash' ? trim : shell)
    assert.deepEqual(
      [0.8, 0.9, 0.98].map((v) => colour(0.2, v)),
      [lining, legs, shoes],
    )
  }
})

test('a custom skin replaces the source alongside the painted fabrics', { timeout: 30_000 }, () => {
  const recipe = defaultAppearance3D('automata-boy')
  recipe.skin = '#123456'
  recipe.garment.pattern = 'sash'
  recipe.garment.closure = 'open'
  const body = shapeBody3D(recipe.base, { ...recipe.body, height: 174, shoulders: 0.65 })
  const garment = fitGarment3D(body, recipe.garment)
  const hair = buildHair3D(body, recipe.hair)
  const bytes = Buffer.from(buildAtlas3D(body, garment, hair, recipe).png)
  const chunks: string[] = []
  const colours = new Set(
    [recipe.skin, recipe.hair.base, recipe.hair.highlight, ...Object.values(recipe.garment.fabric)].map((value) =>
      parseInt(value.slice(1), 16),
    ),
  )
  for (let i = 8; i < bytes.length;) {
    const end = i + 8 + bytes.readUInt32BE(i)
    const name = bytes.toString('ascii', i + 4, i + 8)
    chunks.push(name)
    if (name === 'IDAT') {
      const rows = inflateSync(bytes.subarray(i + 8, end))
      const stride = 2048 * 3 + 1
      for (let row = 0; row < rows.length; row += stride) {
        assert.equal(rows[row], 1)
        for (let pixel = row + 1; pixel < row + stride; pixel += 3) {
          if (pixel > row + 3) for (let j = pixel; j < pixel + 3; j++) rows[j] = rows[j]! + rows[j - 3]!
          colours.delete(rows.readUIntBE(pixel, 3))
        }
      }
    }
    i = end + 4
  }
  assert.deepEqual(chunks, ['IHDR', 'IDAT', 'IEND'])
  assert.equal(colours.size, 0)
})
