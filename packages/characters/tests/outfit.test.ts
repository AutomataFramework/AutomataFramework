import { shapeBody } from './files.ts'
import { automataBase } from '@automataframework/base-figures'
import { readRgba } from '@automataframework/3d/bake'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { poses, matrices, skin } from './poses.ts'
import {
  garmentColour,
  buildHair,
  buildAtlas,
  bindCloth,
  fitGarment,
  stitchGarment,
  drapeGarment,
  buildOutfit,
  shapeFace,
  defaultAppearance,
} from '../src/author.ts'
import { bodyRegions3D, dyeSkin3D } from '../src/texture-atlas/skin.ts'
import { intersections } from './intersections.ts'

for (const base of automataBase.map(({ id }) => id)) {
  const recipe = defaultAppearance(base)
  const body = shapeBody(base, recipe.body)
  for (const closed of [true, false])
    test('RST-116 and RST-38 ' + base + (closed ? ' closed' : ' open'), () => {
      const item = structuredClone(recipe.outfit[0]!)
      if (!closed) {
        item.seams!.pop()
        item.panels[0]!.around[0] += 0.025
        item.panels[1]!.around[1] -= 0.025
      }
      const grid = fitGarment(body, item)
      const vertices = item.panels.reduce((sum, panel) => sum + panel.nu * panel.nv, 0)
      assert.equal(grid.positions.length / 3, vertices)
      const stitched = stitchGarment(grid, item.seams)
      const garment = drapeGarment(body, stitched)
      assert.equal(
        garment.positions.length / 3,
        vertices - item.seams!.reduce((count, seam) => count + grid.edges.get(seam.join[0])!.length, 0),
      )
      assert.equal(garment.free.size, closed ? 8 : 10)
      assert.equal(garment.trim.length, item.panels[0]!.nv)
      assert.ok(garment.trim.every((i) => garment.pins.includes(i)))
      assert.ok(garment.coordinates.every((value) => value >= 0 && value <= 1))
      assert.notDeepEqual(garment.positions, stitched.positions)
      const edges = new Map<string, number>()
      for (const [i, a] of garment.indices.entries()) {
        const b = garment.indices[i % 3 === 2 ? i - 2 : i + 1]!
        const key = [a, b].toSorted().join()
        edges.set(key, (edges.get(key) ?? 0) + 1)
      }
      for (const row of garment.free.values())
        for (let i = 1; i < row.length; i++) {
          const key = [row[i - 1], row[i]].toSorted().join()
          assert.equal(edges.get(key), 1)
          edges.delete(key)
        }
      assert.deepEqual(new Set(edges.values()), new Set([2]))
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
    const garment = buildOutfit(body, recipe.outfit)
    const plain = buildHair(body, recipe.hair)
    const hair = buildHair(body, {
      ...recipe.hair,
      pieces: [
        {
          id: 'lock',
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
    // Sixteen strips line the scalp under two layers of locks, each pinned across its root.
    assert.equal(plain.pins.length, 3 * (16 + 2 * recipe.hair.locks))
    assert.equal(hair.pins.length, plain.pins.length + 3)
    const cloth = bindCloth(garment, hair)
    const firstWisp = Math.min(...hair.layers[1]!.indices)
    const solid = bindCloth(garment, { ...hair, positions: hair.positions.slice(0, firstWisp * 3) })
    assert.deepEqual(cloth.particles, solid.particles)
    assert.deepEqual(cloth.hair['_CLOTH_PARTICLES'].slice(0, firstWisp * 4), solid.hair['_CLOTH_PARTICLES'])
    assert.ok(cloth.particles.length <= 128)
    const meshOf = (node: (typeof cloth.particles)[number]) =>
      node.kind === 'spring' && node.region === 'hair' ? 'hair' : 'garment'
    for (const name of ['hair', 'garment'] as const) {
      const mesh = name === 'hair' ? hair : garment
      const { _CLOTH_PARTICLES: particleIndices, _CLOTH_WEIGHTS: particleWeights } = cloth[name]
      assert.ok(particleIndices instanceof Uint8Array)
      assert.ok(particleWeights instanceof Float32Array)
      assert.ok(cloth.particles.some((p) => p.kind === 'spring' && meshOf(p) === name && p.pinned))
      assert.ok(cloth.particles.some((p) => p.kind === 'spring' && meshOf(p) === name && !p.pinned))
      assert.ok(mesh.positions.every(Number.isFinite))
      for (const array of [mesh.weights, mesh.joints, particleIndices, particleWeights])
        assert.equal(array.length, (mesh.positions.length / 3) * 4)
      for (let i = 0; i < mesh.joints.length; i += 4) {
        if (name === 'hair') assert.equal(body.rig.joints[mesh.joints[i]!]!.name, 'head')
        for (const weights of [mesh.weights, particleWeights]) {
          let sum = 0
          for (let j = i; j < i + 4; j++) {
            assert.ok(mesh.joints[j]! < 63 && weights[j]! >= 0)
            assert.equal(meshOf(cloth.particles[particleIndices[j]!]!), name)
            sum += weights[j]!
          }
          assert.ok(Math.abs(sum - 1) < 1e-6)
        }
      }
    }
    const atlas = buildAtlas(body, garment, hair, recipe)
    const bytes = Buffer.from(atlas.png)
    assert.equal(bytes.readUInt32BE(16), 2048)
    assert.equal(bytes.readUInt32BE(20), 2048)
    // Skin and hair share the left half, and the clothes fill the right half.
    for (const [name, uv] of Object.entries(atlas.coordinates))
      for (let i = 0; i < uv.length; i += 2) {
        const [u, v] = [uv[i]!, uv[i + 1]!]
        assert.ok(u >= 0 && u <= 1 && v >= 0 && v <= 1)
        assert.equal(u > 0.5, name === 'garment')
        if (name !== 'garment') assert.equal(v > 0.5, name === 'hair')
      }
    assert.deepEqual(buildAtlas(body, garment, hair, recipe).png, atlas.png)
    assert.equal(
      createHash('sha256').update(bytes).digest('hex'),
      base === automataBase[0].id
        ? 'd72ce6e2681829c4772e004a2203f797fed00b5f2ddeaaf7eb750c0eae60a791'
        : 'd736a1b95e223bca2d4389af3a368e20d68aa49a8b3cecf22f6c4f3a3c3d193a',
    )
  })
}
test('all three patterns and three fabric colours', () => {
  const garment = defaultAppearance(automataBase[0].id).outfit[0]!
  const { shell, trim, lining } = garment.fabric
  for (const pattern of ['solid', 'stripe', 'sash'] as const) {
    const colour = (u: number, v: number) => garmentColour({ ...garment, pattern }, u, v)
    assert.equal(colour(0.2, 0.21), pattern === 'stripe' ? trim : shell)
    assert.equal(colour(0.39, 0.26), pattern === 'sash' ? trim : shell)
    assert.equal(colour(0.2, 0.98), lining)
    assert.equal(garmentColour({ ...garment, pattern }, 0, 0.45, ['u0']), trim)
  }
})

test('warm crease shadow and lower lid receive the full dye', () => {
  for (const base of automataBase.map(({ id }) => id)) {
    const body = shapeBody(base, defaultAppearance(base).body)
    const pixels = new Uint8Array(1024 * 1024 * 4).fill(180)
    const boy = base === automataBase[0].id
    const at = 4 * (boy ? 215 * 1024 + 375 : 612 * 1024 + 609)
    pixels.set(boy ? [0x51, 0x1a, 0x0f] : [191, 163, 142], at)
    dyeSkin3D(body, bodyRegions3D(body, body.faceFrame.reference), pixels, 1024, [120, 40, 54])
    assert.deepEqual(Array.from(pixels.subarray(at, at + 3)), boy ? [28, 9, 12] : [113, 38, 51])
  }
})

test('a custom skin preserves facial paint and shading alongside the painted fabrics', { timeout: 60_000 }, () => {
  for (const base of automataBase.map(({ id }) => id))
    for (const dye of ['#123456', '#ffddbb']) {
      const recipe = defaultAppearance(base)
      recipe.skin = dye
      recipe.outfit[0]!.pattern = 'sash'
      recipe.outfit[0]!.seams!.pop()
      const body = shapeFace(
        shapeBody(recipe.base, { ...recipe.body, height: 190, headTilt: 10, shoulders: 0.65 }),
        dye === '#123456' ? { ...recipe.face, jaw: 0.6 } : recipe.face,
      )
      const garment = buildOutfit(body, recipe.outfit)
      const hair = buildHair(body, recipe.hair)
      const bytes = Buffer.from(buildAtlas(body, garment, hair, recipe).png)
      const chunks: string[] = []
      const skinTone = base === automataBase[1].id && dye === '#ffddbb' ? '#f5b985' : recipe.skin
      const colours = new Set(
        [skinTone, ...Object.values(recipe.outfit[0]!.fabric)].map((value) => parseInt(value.slice(1), 16)),
      )
      for (let i = 8; i < bytes.length;) {
        const end = i + 8 + bytes.readUInt32BE(i)
        const name = bytes.toString('ascii', i + 4, i + 8)
        chunks.push(name)
        if (name === 'IDAT') {
          const { width, height, pixels } = readRgba(bytes)
          assert.equal(bytes[25], 6)
          const alpha = (x: number, y: number) => pixels[4 * (y * width + x) + 3]!
          assert.equal(alpha(20, 1200), 255)
          assert.equal(alpha(68, 1200), 255)
          const wisp = alpha(48, 1030)
          assert.ok(wisp > 0 && wisp < 255)
          assert.equal(alpha(48, 1024), 0)
          assert.ok(alpha(144, 1024) > wisp && alpha(144, 1024) < 255)
          for (const start of [0, 96]) {
            assert.equal(alpha(start, 1030), 0)
            assert.equal(alpha(start + 95, 1030), 0)
            assert.equal(alpha(start + 48, 1039), 0)
          }
          assert.deepEqual([width, height], [2048, 2048])
          const rows = Buffer.from(pixels.buffer, pixels.byteOffset, pixels.length)
          for (let offset = 0; offset < rows.length; offset += 4) colours.delete(rows.readUIntBE(offset, 3))
          const pixel = (x: number, y: number) => rows.readUIntBE((y * width + x) * 4, 3)
          function lip(colour: number, original: number, cheek: number) {
            const red = original >> 16,
              green = (original >> 8) & 255,
              blue = original & 255
            const luma = 0.3 * red + 0.6 * green + 0.1 * blue
            const dyed = Math.min(255, Math.round((luma * parseInt(skinTone.slice(3, 5), 16)) / 180))
            const blend = (((colour >> 8) & 255) - green) / (dyed - green)
            assert.ok(
              Math.abs(blend - (base === automataBase[1].id ? 0.44 : 0.4)) < 0.035,
              'lip core blends with the complexion',
            )
            assert.notEqual(colour, cheek, 'lip retains contrast')
          }
          // Fixed source texels on the published face, sampled after atlas packing.
          if (base === automataBase[1].id) {
            assert.equal(pixel(225, 423), 0xd4d4c8, 'sclera')
            assert.equal(pixel(601, 620), 0x351b00, 'amber iris')
            assert.equal(pixel(502, 1002), 0x3f2309, 'brown iris')
            assert.equal(pixel(602, 622), 0x2f1603, 'iris')
            assert.equal(pixel(500, 860), 0x060804, 'lashes')
            assert.equal(pixel(492, 908), 0x68432a, 'brow')
            assert.equal(pixel(602, 613), 0xe5e8ec, 'eye highlight')
            assert.equal(pixel(499, 1006), 0xe1dfe5, 'outer sclera')
            assert.notEqual(pixel(495, 1002), 0xaf8b71, 'lower lid takes the dye')
            assert.notEqual(pixel(799, 66), 0x8b5940, 'inner corner takes the dye')
            assert.notEqual(pixel(256, 401), 0x925f40, 'lid takes the dye')
            lip(pixel(174, 377), 0xc48e75, pixel(204, 419))
            assert.notEqual(pixel(204, 419), 0xdea688, 'cheek takes the dye')
            assert.notEqual(pixel(204, 419), pixel(271, 386), 'forehead keeps its highlight')
          } else {
            assert.equal(pixel(637, 707), 0xece2de, 'sclera')
            assert.equal(pixel(155, 290), 0x50270f, 'lower amber iris')
            assert.equal(pixel(154, 292), 0x582d12, 'brown iris')
            assert.equal(pixel(161, 294), 0x1b1310, 'iris')
            assert.equal(pixel(5, 935), 0x040102, 'lashes')
            assert.equal(pixel(378, 225), 0x241107, 'brow')
            assert.equal(pixel(160, 291), 0xd9d6da, 'eye highlight')
            assert.equal(pixel(632, 716), 0xd6d2d1, 'outer sclera')
            assert.equal(pixel(258, 795), 0x4d2715, 'upper brow')
            assert.equal(pixel(269, 646), 0x200703, 'outer brow tail')
            assert.notEqual(pixel(323, 1003), 0x955544, 'lower lid takes the dye')
            assert.notEqual(pixel(377, 205), 0x9c684e, 'inner corner takes the dye')
            assert.notEqual(pixel(667, 369), 0x5d2d1b, 'under-brow crease takes the dye')
            assert.notEqual(pixel(663, 364), 0x5b2d1d, 'lid takes the dye')
            lip(pixel(745, 891), 0xa15e4c, pixel(63, 235))
            assert.notEqual(pixel(63, 235), 0xc68768, 'cheek takes the dye')
            assert.notEqual(pixel(63, 235), pixel(354, 261), 'forehead keeps its highlight')
          }
        }
        i = end + 4
      }
      assert.deepEqual(chunks, ['IHDR', 'IDAT', 'IEND'])
      assert.equal(colours.size, 0)
    }
})

test('RST-116 a single cuff weld removes one column and shares every normal', () => {
  const recipe = defaultAppearance(automataBase[1].id)
  const body = shapeBody(recipe.base, recipe.body)
  const item = recipe.outfit[0]!
  item.panels = [
    {
      id: 'cuff',
      on: 'arm-right',
      nu: 11,
      nv: 7,
      around: [0, 1],
      along: [
        { id: 'top', at: 0.6, ease: 0.012 },
        { id: 'end', at: 0.8, ease: 0.014 },
      ],
    },
  ]
  item.seams = [{ id: 'join', join: ['cuff.u0', 'cuff.u1'], trim: true }]
  const grid = fitGarment(body, item)
  assert.equal(grid.positions.length, 3 * 11 * 7)
  assert.equal(grid.indices.length, 6 * 10 * 6)
  assert.equal(grid.links.length, 10 * 7 + 11 * 6)
  const stitched = stitchGarment(grid, item.seams)
  assert.equal(stitched.positions.length, 3 * 10 * 7)
  assert.deepEqual([...stitched.free.keys()], ['cuff.v0', 'cuff.v1'])
  for (let row = 0; row < 7; row++) {
    const left = stitched.remap[11 * row]!
    assert.equal(left, stitched.remap[11 * row + 10])
    assert.equal(stitched.trim[row], left)
    assert.ok(stitched.pins.includes(left))
    const normal = stitched.normals.slice(3 * left, 3 * left + 3)
    assert.ok(Math.abs(Math.hypot(...normal) - 1) < 1e-6)
  }
})
