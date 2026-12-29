import { shapeBody } from './files.ts'
import { automataBase } from '@automataframework/base-figures'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { intersections } from './intersections.ts'
import { defaultAppearance, buildOutfit, buildHair, bindCloth } from '../src/author.ts'
import { outfitMotion } from '../../cloth/tests/outfit.ts'
import { boneRows } from '@automataframework/3d'
import { skin, matrices, fold, displace, yaw } from './poses.ts'
import { distanceTo } from './surface.ts'

for (const base of automataBase.map(({ id }) => id))
  test('RST-117 flexion holds elbow and knee panels clear through ten poses on ' + base, { timeout: 60000 }, () => {
    const recipe = defaultAppearance(base)
    const body = shapeBody(recipe.base, recipe.body)
    const rig = body.rig,
      order = rig.joints.map((_, i) => i)
    const item = recipe.outfit[0]!
    item.seams = []
    item.thickness = 0.001
    item.panels = (['arm-left', 'arm-right', 'leg-left', 'leg-right'] as const).map((on, i) => ({
      id: on,
      on,
      around: i < 2 ? [0.4, 0.6] : [-0.1, 0.1],
      nu: 22,
      nv: 24,
      along: [
        { id: 'top', at: 0.38, ease: 0.01 },
        { id: 'end', at: 0.6, ease: 0.01 },
      ],
    }))
    const garment = buildOutfit(body, [item])
    const {
      particles,
      garment: { _CLOTH_PARTICLES: joints, _CLOTH_WEIGHTS: weights },
    } = bindCloth(garment, buildHair(body, recipe.hair))
    const motion = outfitMotion({ particles, order, rig })

    const poses: [string, number, number][] = [
      ['pelvis', 0, 0],
      ['spine_01', 0, 12],
      ['spine_03', 1, -15],
      ['upperarm_l', 2, 20],
      ['upperarm_r', 2, -20],
      ['thigh_l', 0, 15],
      ['thigh_r', 0, 15],
      ['lowerarm_l', 0, -120],
      ['lowerarm_r', 0, -120],
      ['calf_l', 0, 120],
      ['calf_r', 0, 120],
    ]
    for (const pose of poses)
      for (const angle of Math.abs(pose[2]) === 120 ? [0, 90, 180] : [0]) {
        const transforms = Math.abs(pose[2]) === 120 ? yaw(fold(rig, pose[0], pose[2]), angle) : matrices(body, pose)
        const distance = distanceTo(skin(body, transforms), body.indices)
        const rays = [0, 1.5, -1.5].map((slope) => intersections(body, transforms, slope))
        motion.reset()
        const offsets = motion.step(boneRows(order, transforms), 0)
        const points = skin(garment, transforms)
        assert.ok(points.length >= 2000)
        if (pose[0] === 'lowerarm_l')
          assert.ok(
            points.some((point) => distance(point) < 0.009),
            'folded elbow needs its envelope',
          )
        displace(points, { joints, weights }, offsets)
        for (const [i, point] of points.entries()) {
          assert.ok(distance(point) >= 0.009, pose.join() + ' misses ease at ' + i)
          assert.ok(
            rays.reduce((votes, ray) => votes + ray(point.x, point.y, point.z), 0) <= 3,
            pose.join() + ' inside at ' + i,
          )
        }
      }
  })
