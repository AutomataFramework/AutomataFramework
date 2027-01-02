import { forms, hullDigest } from './supports.ts'
import { checkPoses } from '@automataframework/3d/bake'
import { shapeBody as prepare } from '../src/author.ts'
import { obstacles } from '../src/garment-clearance/probe.ts'
import { clearance } from '../src/garment-clearance/clearance.ts'
import { convexHull } from '../src/garment-support/hull.ts'
import { bodySupports, tailor, poseMatrices, type ConvexSupport } from '../src/garment-support/support.ts'
import { shapeBody } from './files.ts'
import { automataBase } from '@automataframework/base-figures'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { subtract3D, length3D, type Vector3D } from '@automataframework/core'
import { appearance, defaultAppearance, fitGarment, stitchGarment, drapeGarment, buildOutfit } from '../src/author.ts'
import { skin, matrices, poses } from './poses.ts'
import { intersections } from './intersections.ts'
import { distanceTo } from './surface.ts'

for (const base of automataBase.map(({ id }) => id))
  test('RST-117 stitched vertex clearance in rest and ten poses on ' + base, { timeout: 60000 }, () => {
    const recipe = defaultAppearance(base)
    const body = shapeBody(base, recipe.body)
    const item = recipe.outfit[0]!
    const mesh = drapeGarment(body, stitchGarment(fitGarment(body, item), item.seams))
    assert.ok(mesh.ease.length >= 2000)
    for (const pose of poses) {
      const transforms = matrices(body, pose)
      const distance = distanceTo(skin(body, transforms), body.indices)
      const rays = [0, 1.5, -1.5].map((slope) => intersections(body, transforms, slope))
      const vertices = skin(mesh, transforms)
      for (const { x, y, z } of vertices)
        assert.ok(rays.reduce((votes, ray) => votes + ray(x, y, z), 0) <= 3, pose.join() + ' inside body')
      const errors = vertices.map((p, i) => mesh.ease[i]! - distance(p))
      const worst = Math.max(...errors)
      assert.ok(worst <= 0.001, pose.join() + ' missed ease by ' + worst + ' metres')
    }
  })

for (const id of ['keeper', 'watchman'])
  test('RST-117 every ' + id + ' garment clears the body at rest', { timeout: 60000 }, () => {
    const path = new URL('../../examples-3d/figure/public/content/' + id + '.json', import.meta.url)
    const recipe = appearance(JSON.parse(readFileSync(path, 'utf8')))
    const body = shapeBody(recipe.base, recipe.body)
    const transforms = matrices(body, poses[0]!)
    const rays = [0, 1.5, -1.5].map((slope) => intersections(body, transforms, slope))
    // The trunk closes across each armhole inside the arm, and a sleeve closes inside the trunk.
    const shoulders = body.rig.joints.flatMap(({ name, bind }) =>
      name.startsWith('upperarm_') ? [{ x: bind[12]!, y: bind[13]!, z: bind[14]! }] : [],
    )
    const joined = (point: Vector3D) => shoulders.some((joint) => length3D(subtract3D(joint, point)) < 0.2)
    for (const [index, mesh] of buildOutfit(body, recipe.outfit).layers.entries()) {
      // The sole takes the place of the bare foot's own sole, which the boot hides.
      const welt = recipe.outfit[index]!.slot === 'feet' ? 0.026 : 0
      const inside = skin(mesh, transforms).flatMap(({ x, y, z }, i) =>
        y >= welt && !joined({ x, y, z }) && rays.reduce((votes, ray) => votes + ray(x, y, z), 0) > 3
          ? [[i, x, y, z]]
          : [],
      )
      assert.deepEqual(inside, [], recipe.outfit[index]!.id + ' inside body')
    }
  })

test('check-pose hull sections match the Node and Bun record on all three templates', () => {
  assert.deepEqual(forms.map(hullDigest), [
    '41be3d0d5cbb21b76431af3b92027e07a9a89ed5a697e60393184c7c50e46384',
    'b8206185182013137e4b537c0d9717da7ac8d84815a7fe1f1afb4ee96732042c',
    '8ea36be7e4378c8ba3372336c03403bd48dbb088b8613ca6076bbc5e1deb6073',
  ])
})
test('joint aliases and explicit bone maps preserve the same support sections', () => {
  const base = forms[0]!
  const body = prepare(base, defaultAppearance(base.template).body)
  const expected = bodySupports(body)
  const custom = {
    ...body,
    rig: {
      joints: body.rig.joints.map((joint) => {
        const name =
          joint.name === 'thigh_l' ? 'port' : joint.name === 'lowerarm_r' ? 'mixamorigRightForeArm' : joint.name
        return { ...joint, name }
      }),
    },
  }
  const map = { leftUpperLeg: 'port' }
  const customPoses = checkPoses(custom.rig, map)
  const actual = bodySupports(custom, customPoses, map)
  const sections = (supports: typeof expected) => supports.map((s) => [s.joints, s.reach({ x: 0, y: 0, z: 1 }, 0.5)])
  assert.deepEqual(sections(actual), sections(expected))
  const shadow = {
    ...custom,
    joints: custom.joints.map((joint) => joint + 1),
    rig: {
      joints: [
        { ...custom.rig.joints[0]!, name: 'thigh_l', parent: -1 },
        ...custom.rig.joints.map((joint) => ({ ...joint, parent: joint.parent < 0 ? -1 : joint.parent + 1 })),
      ],
    },
  }
  assert.deepEqual(sections(bodySupports(shadow, checkPoses(shadow.rig, map), map)), sections(expected))
  assert.equal(bodySupports(custom, customPoses, map), actual)
  assert.equal(bodySupports(body), expected)
})

const bind = (count: number) => ({
  joints: Array(count * 4).fill(0) as number[],
  weights: Array.from({ length: count * 4 }, (_, i) => (i % 4 === 0 ? 1 : 0)),
})

test('a triangle spanning the body clears it even when all three corners start outside', () => {
  const template = forms[0]!
  const base = prepare(template, defaultAppearance(template.template).body)
  const corners = [-1, 1].flatMap((z) => [-1, 1].flatMap((y) => [-1, 1].flatMap((x) => [x * 0.01, y * 0.01, z * 0.01])))
  const body = {
    ...base,
    ...bind(8),
    positions: Float32Array.from(corners),
    indices: [
      0, 2, 1, 1, 2, 3, 4, 5, 6, 5, 7, 6, 0, 1, 4, 1, 5, 4, 2, 6, 3, 3, 6, 7, 0, 4, 2, 2, 4, 6, 1, 3, 5, 3, 7, 5,
    ],
  }
  const rest = checkPoses(body.rig).slice(0, 1)
  // Degenerate faces leave the cube unchanged but move its indices beyond 16 bits.
  const padded = { ...body, indices: Array<number>(65538).fill(0).concat(body.indices) }
  for (const mesh of [body, padded]) {
    const [probe] = obstacles(mesh, rest)
    assert.equal(probe!.inside({ x: 0.002, y: 0.003, z: 0.001 }), true)
    assert.equal(probe!.inside({ x: 0.012, y: 0.003, z: 0.001 }), false)
  }
  const panel = {
    ...bind(3),
    indices: [0, 1, 2],
    positions: Float32Array.of(-0.02, 0.003, 0.007, 0.02, 0.003, 0.007, 0, 0.016, 0.007),
    normals: Float32Array.of(0, 0, 1, 0, 0, 1, 0, 0, 1),
  }
  clearance(body, rest)(panel)
  for (const start of [0, 3, 6]) {
    assert.ok(panel.positions[start + 2]! >= 0.01 && panel.positions[start + 2]! < 0.012)
  }
})

test('tailoring a point keeps ease above the nearest supporting plane and preserves the input', () => {
  const ends = [-1, 1]
  const box = convexHull(
    ['base', 'top'],
    { x: 0, y: -1, z: 0 },
    { x: 0, y: 1, z: 0 },
    ends.flatMap((x) => ends.flatMap((y) => ends.map((z) => ({ x, y, z })))),
  )
  const points = Float32Array.of(0, 0.875, 0, 2, 0, 0)
  const section: ConvexSupport = box
  assert.equal(section.reach({ x: 1, y: 0, z: 0 }, 0.5), 1)
  assert.deepEqual(tailor(points, [box], 0.125), Float32Array.of(0, 1.125, 0, 2, 0, 0))
  assert.equal(points[1], 0.875)
})
for (const base of forms)
  test(
    'the default, four layers, cape, hood, skirt, hat and band clear every check pose on ' + base.id,
    { timeout: 60000 },
    () => {
      const recipe = defaultAppearance(base.template)
      const body = prepare(base, recipe.body)
      for (const name of ['four-layers', 'cape', 'hood', 'separates']) {
        const path = new URL('fixtures/outfits/' + name + '.json', import.meta.url)
        recipe.outfit.push(...JSON.parse(readFileSync(path, 'utf8')).garments)
      }
      const mesh = buildOutfit(body, recipe.outfit)
      const checks = checkPoses(body.rig)
      for (const [index, transforms] of poseMatrices(body, checks).entries()) {
        const rays = [0, 1.5, -1.5].map((slope) => intersections(body, transforms, slope))
        for (const { x, y, z } of skin(mesh, transforms))
          assert.ok(rays.reduce((votes, ray) => votes + ray(x, y, z), 0) <= 3, checks[index]!.name)
      }
    },
  )
