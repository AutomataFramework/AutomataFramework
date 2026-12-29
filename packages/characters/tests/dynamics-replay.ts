import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { automataBase } from '@automataframework/base-figures'
import { restore, snapshot } from '@automataframework/core'
import { motion, type MotionIntent } from '../src/index.ts'
import { walker } from './walk.ts'

export const bytes = readFileSync(new URL('../../base-figures/' + automataBase[0].asset.path, import.meta.url))

export function change(intent: MotionIntent, amount: number) {
  intent.lean = intent.shift = intent.crouch = intent.react = amount
  intent.face.pose = { brows: amount, cheeks: -amount, corners: amount, lids: 0 }
  intent.gaze = { target: { position3D: { x: amount * 8, y: 2, z: 1 } } }
}

export function replayTurn() {
  const { world, step, intent, close } = walker(bytes)
  step()
  change(intent, 0.5)
  step()
  step()
  const saved = JSON.stringify(snapshot(world))
  function trace() {
    const actor = [...world.query(motion)][0]!.get(motion)!
    return Array.from({ length: 16 }, (_, tick) => {
      if (tick === 4) change(actor.intent, -0.25)
      step()
      return createHash('sha256')
        .update(JSON.stringify(snapshot(world)))
        .digest('hex')
    })
  }
  const expected = trace()
  assert.deepEqual(restore(world, JSON.parse(saved)), { ok: true })
  assert.deepEqual(trace(), expected)
  close()
  return expected
}
