import { automataBase } from '@automataframework/base-figures'
import { secondOrderState, stepSecondOrder } from '@automataframework/core'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { advanceMotion, stride } from '../src/index.ts'
import { walker } from './walk.ts'

function reversal(bytes: Uint8Array, speed: number, gradual: boolean) {
  const { intent, feet, joint, step, close, matrices, rig } = walker(bytes)
  const turn = gradual ? 136 : 42
  const heights: number[] = []
  const poses: number[][] = []
  let velocity = secondOrderState()
  let unsupported = 0,
    hipJump = 0,
    jump = 0,
    reach = 0,
    thigh = 1,
    contactError = 0,
    contacts = 0
  intent.facing3D = { x: 1, y: 0, z: 0 }
  step()
  const standing = joint('hips')[1]!
  const hipHeight = rig.joints.find((entry) => entry.name === 'upperLegLeft')!.bind[13]!
  const legs = (['Left', 'Right'] as const).map((side) => {
    const ankle = 'foot' + side
    const index = rig.joints.findIndex((entry) => entry.name === ankle)
    return { side, ankle, index, height: rig.joints[index]!.bind[13]!, previous: joint(ankle) }
  })
  try {
    for (let tick = 1; tick <= turn + 120; tick++) {
      const sign = tick <= turn ? 1 : -1
      // The pose course samples the capsule before the next physics step. Facing follows input immediately.
      advanceMotion(intent, { x: intent.position3D.x + velocity.value / 60, y: 0, z: 0 }, 0.845)
      velocity = stepSecondOrder(
        velocity,
        sign * speed,
        { frequency: 1.8, dampingRatio: 0.75, initialResponse: 0.3 },
        1 / 60,
      )
      if (Math.abs(velocity.value) > speed) velocity.value = Math.sign(velocity.value) * speed
      const angle = Math.PI * Math.min(1, Math.max(0, (tick - turn) / 16))
      intent.facing3D = gradual ? { x: Math.cos(angle), y: 0, z: Math.sin(angle) } : { x: sign, y: 0, z: 0 }
      step()
      assert.ok(matrices.every(Number.isFinite))
      poses.push(matrices.slice())
      if (!feet.left.down && !feet.right.down) unsupported++
      hipJump = Math.max(hipJump, Math.abs(joint('hips')[1]! - (heights.at(-1) ?? standing)))
      heights.push(joint('hips')[1]!)
      for (const leg of legs) {
        const foot = leg.side === 'Left' ? feet.left : feet.right
        const hip = joint('upperLeg' + leg.side)
        const knee = joint('lowerLeg' + leg.side)
        const ankle = joint(leg.ankle)
        jump = Math.max(jump, Math.hypot(...ankle.map((value, index) => value - leg.previous[index]!)))
        leg.previous = ankle
        reach = Math.max(reach, Math.hypot(ankle[0]! - hip[0]!, ankle[2]! - hip[2]!))
        thigh = Math.min(thigh, hip[1]! - knee[1]!)
        if (foot.down) {
          contacts++
          const pitchSine = -matrices[leg.index * 16 + 9]!
          const edge =
            (pitchSine < 0 ? -0.012 - 0.048 * stride(intent.speed, 0.845).run : 0.19) * (hipHeight - leg.height)
          const sole = ankle[1]! - leg.height * matrices[leg.index * 16 + 5]! - edge * pitchSine
          contactError = Math.max(contactError, Math.abs(sole))
        }
      }
    }
  } finally {
    close()
  }
  return { standing, heights, poses, jump, reach, thigh, contactError, contacts, unsupported, hipJump }
}

test('walk and run reversals keep both figures in stride and replay every joint', () => {
  for (const base of automataBase) {
    const bytes = readFileSync(new URL('../../base-figures/' + base.asset.path, import.meta.url))
    for (const speed of [1.45, 2.9])
      for (const gradual of [false, true]) {
        const trace = reversal(bytes, speed, gradual)
        const { heights, standing, jump, reach, thigh, contactError, contacts, unsupported, hipJump } = trace
        const low = Math.min(...heights)
        const before = Math.min(...heights.slice(20, 42))
        const after = Math.min(...heights.slice(-60))
        const detail = JSON.stringify({
          base: base.id,
          speed,
          gradual,
          low,
          standing,
          before,
          after,
          jump,
          reach,
          thigh,
          contactError,
          contacts,
          unsupported,
          hipJump,
        })
        if (speed === 1.45) assert.equal(unsupported, 0, detail)
        assert.ok(hipJump < (speed === 1.45 ? 0.05 : 0.08), detail)
        assert.ok(standing - low < (speed === 1.45 ? 0.09 : 0.13), detail)
        assert.ok(Math.abs(before - after) < 0.01, detail)
        assert.ok(jump < (speed === 1.45 ? 0.13 : 0.21), detail)
        assert.ok(reach < (speed === 1.45 ? 0.5 : 0.65), detail)
        assert.ok(thigh > (speed === 1.45 ? 0.18 : -0.23), detail)
        assert.ok(contacts > heights.length * 0.6 && contactError < 0.001, detail)
        assert.deepEqual(trace.poses, reversal(bytes, speed, gradual).poses)
      }
  }
})
