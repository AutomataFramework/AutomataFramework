import { test } from 'node:test'
import assert from 'node:assert/strict'
import { automataBase } from '@automataframework/base-figures'
import { add3D, dot, length3D, scale3D, subtract3D } from '@automataframework/core'
import { bodyColliders, defaultAppearance } from '../src/author.ts'
import { bodySupports } from '../src/garment-support/support.ts'
import { shapeBody } from './files.ts'

for (const { id } of automataBase) {
  test(id + ' fits both capsule caps inside each bind-pose support', () => {
    const body = shapeBody(id, defaultAppearance(id).body)
    const supports = bodySupports(body)
    const capsules = bodyColliders(body)
    const names = capsules.map(({ joint }) => body.rig.joints[joint]!.name)
    const limbs = ['clavicle', 'upperarm', 'lowerarm', 'thigh', 'calf']
    assert.deepEqual(
      names.toSorted(),
      ['pelvis', 'spine_02', 'spine_04', ...limbs.flatMap((part) => [part + '_l', part + '_r'])].toSorted(),
    )
    for (const [index, { offset3D, tail3D, radius }] of capsules.entries()) {
      const support = supports.find(({ joints }) => joints[0] === names[index])!
      assert.ok(radius > 0)
      for (const [x, y, z] of [offset3D, tail3D]) {
        const center = { x, y, z }
        const along = dot(subtract3D(center, support.start), support.axis)
        const inset = Math.min(radius, support.length / 2)
        assert.ok(along >= inset - 1e-8 && along <= support.length - inset + 1e-8)
        const onAxis = add3D(support.start, scale3D(support.axis, along))
        assert.ok(length3D(subtract3D(center, onAxis)) < 1e-8)
        assert.ok(support.contact(center, -radius + 1e-8))
      }
    }
  })
}
