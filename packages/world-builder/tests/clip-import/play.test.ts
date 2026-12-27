import { expect, test } from 'bun:test'
import { automataBase } from '../../../base-figures/src/index.ts'
import { createSimulationHost, type Manifest } from '@automataframework/core'
import {
  loadFigures,
  giveFigures,
  spawnFigure,
  playClip3D,
  stepFigures,
  pose,
  readSkin,
  readGlb,
  boneNames,
  type Rig,
} from '@automataframework/3d/scene'
import { body } from './engines.ts'
import { bakeWalk, checked, json } from './walk.ts'

// Skin the vertices at ground level so a rotation around the ankle cannot hide a lifted sole.
function soles(bytes: Uint8Array, rig: Rig) {
  const model = checked(readGlb('body', bytes))
  const skin = checked(readSkin(model, 'body'))
  const names = boneNames()
  const slots = skin.joints.map(
    (joint) => rig.joints.findIndex((candidate) => candidate.name === names(joint.name)) * 16,
  )
  const points = model.meshes.flatMap(({ positions }, index) => {
    const { joints, weights } = skin.primitives[index]!
    const vertices = []
    for (let start = 0; start < positions.length; start += 3) {
      const x = positions[start]!,
        y = positions[start + 1]!,
        z = positions[start + 2]!
      if (y > 0.01) continue
      const key = (start / 3) * 4
      const bindings = joints
        .slice(key, key + 4)
        .map((joint, offset) => ({ slot: slots[joint]!, weight: weights[key + offset]! }))
      vertices.push({ x, y, z, bindings })
    }
    return vertices
  })
  return ['left', 'right'].map((name, index) => {
    const foot = points.filter(({ x }) => (index === 0 ? x > 0 : x < 0))
    expect(foot.length).toBeGreaterThan(0)
    function lowest(matrices: number[]) {
      return Math.min(
        ...foot.map(({ x, y, z, bindings }) =>
          bindings.reduce(
            (sum, { slot, weight }) =>
              sum +
              weight *
                (matrices[slot + 1]! * x + matrices[slot + 5]! * y + matrices[slot + 9]! * z + matrices[slot + 13]!),
            0,
          ),
        ),
      )
    }
    return { name, lowest }
  })
}

test('playClip3D plants each stance foot on both default figures', async () => {
  expect(automataBase).toHaveLength(2)
  await Promise.all(
    automataBase.map(async ({ id: template }) => {
      const files = await bakeWalk(body(template), template)
      const read = (path: string) => files.read('public/' + path)
      const manifest: Manifest = JSON.parse(new TextDecoder().decode(await read('automata.json')))
      const clips = [{ id: 'walk', name: 'walk', model: 'walk-motion', clip: 'walk', loop: true }]
      await files.writeWhole(
        'public/figure.json',
        json({ format: 2, id: template, kind: 'figure3D', model: 'body', clips }),
      )
      const figures = checked(await loadFigures(manifest, read))
      using host = createSimulationHost()
      giveFigures(figures, host)
      const actor = spawnFigure(host.world, template)
      playClip3D(host.world, actor, 'walk')
      const { rig } = figures.get(template)!
      const feet = soles(await read('body.glb'), rig)
      const highest = [0, 0]
      for (let tick = 1; tick <= 64; tick++) {
        stepFigures(host.world)
        for (const [index, foot] of feet.entries()) {
          const height = foot.lowest(actor.get(pose)!.matrices)
          if ((tick + index * 16) % 32 <= 16)
            expect(Math.abs(height), template + ' ' + foot.name + ' tick ' + tick).toBeLessThan(0.03)
          highest[index] = Math.max(highest[index]!, height)
        }
      }
      expect(highest[0]).toBeGreaterThan(0.035)
      expect(highest[1]).toBeGreaterThan(0.035)
    }),
  )
})
