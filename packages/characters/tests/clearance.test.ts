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
