import { test } from 'node:test'
import assert from 'node:assert/strict'
import { actions, authored, beside, corners, height, points, strike } from './layers.ts'
import { boneRows } from '@automataframework/3d'
import type { ClothParticle } from '@automataframework/3d'
import { outfitMotion } from '../../cloth/tests/outfit.ts'
import { skin, fold, displace, yaw } from './poses.ts'
import { walker } from './walk.ts'

for (const id of ['keeper', 'watchman']) {
  // oxlint-disable-next-line no-await-in-loop -- keep one set of fitted layers in memory at a time.
  const { recipe, bytes, names, layers } = await authored(
    new URL('../../examples-3d/figure/public/content/' + id + '.json', import.meta.url),
  )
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
          faces.some((face) => beside(from, face, 0.2) && strike(from, { x, y, z }, face) < 0.2),
          `toe vertex ${index} shows towards ${[x, y, z].join()}`,
        )
      }
    }
    assert.ok(toes > 100)
  })
  test(
    'RST-142 ' + id + ' keeps skin under its cloth at rest, in four actions and at 120 degree folds',
    { timeout: 120000 },
    () => {
      const play = walker(bytes)
      try {
        const cloths = worn.map((layer) => {
          const sheet = points(layer)
          return {
            layer,
            faces: corners(layer).map((face) => ({ face, triangle: face.map((vertex) => sheet[vertex]!) })),
          }
        })
        const rest = points(body)
        // Find the outermost cloth over each visible vertex. Skin may pass an inner layer while that one hides it.
        const covers = [...new Set(Array.from(body.indices))].flatMap((index) => {
          const normal = {
            x: body.normals[3 * index]!,
            y: body.normals[3 * index + 1]!,
            z: body.normals[3 * index + 2]!,
          }
          let far = 0
          let found: { index: number; cloth: number; face: number[]; side: number } | undefined
          for (const [cloth, { faces }] of cloths.entries())
            for (const { face, triangle } of faces) {
              if (!beside(rest[index]!, triangle, 0.05)) continue
              const distance = strike(rest[index]!, normal, triangle)
              if (distance > 0.05 || distance <= far) continue
              far = distance
              found = { index, cloth, face, side: Math.sign(height(rest[index]!, triangle)) }
            }
          return found ? [found] : []
        })
        assert.ok(covers.length > 100)
        const data = Buffer.from(bytes)
        const particles: ClothParticle[] = JSON.parse(data.toString('utf8', 20, 20 + data.readUInt32LE(12))).extras
          .automataCloth
        const order = play.rig.joints.map((_, i) => i)
        const motion = outfitMotion({ particles, order, rig: play.rig })
        const poses = new Map<string, number[]>()
        poses.set('rest', fold(play.rig, 'hips', 0))
        for (const [name, change] of Object.entries(actions)) {
          Object.assign(play.intent, { action: undefined, crouch: 0, speed: 0, phase: 0 }, change)
          for (let i = 0; i < 4; i++) play.step()
          poses.set(name, play.matrices.slice())
        }
        for (const side of ['Left', 'Right']) {
          for (const part of ['lowerArm', 'lowerLeg']) {
            const joint = part + side
            poses.set(joint, fold(play.rig, joint, part === 'lowerArm' ? -120 : 120))
          }
        }
        for (const [name, transforms] of new Map(poses))
          for (const angle of [90, 180]) poses.set(name + ' yaw ' + angle, yaw(transforms, angle))
        for (const [name, transforms] of poses) {
          const flesh = skin(body, transforms)
          motion.reset()
          const offsets = motion.step(boneRows(order, transforms), 0)
          for (const active of name.startsWith('lower') ? [true] : [false, true]) {
            const posed = cloths.map(({ layer }) => {
              const vertices = skin(layer, transforms)
              if (active) displace(vertices, layer.cloth!, offsets)
              return vertices
            })
            const through = covers.flatMap(({ index, cloth, face, side }) => {
              const depth =
                side *
                height(
                  flesh[index]!,
                  face.map((vertex) => posed[cloth]![vertex]!),
                )
              return depth < -0.001 ? [{ index, bone: names[body.joints[4 * index]!], cloth, depth }] : []
            })
            assert.deepEqual(through, [], name + ' motion ' + active)
          }
        }
      } finally {
        play.close()
      }
    },
  )
}
