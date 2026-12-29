import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { test } from 'node:test'
import { restore, secondOrderState, secondsFromTicks, snapshot, stepSecondOrder } from '@automataframework/core'
import { motion, smoothMotion, type MotionIntent } from '../src/index.ts'
import type { MotionState } from '../src/gait/responses.ts'
import { walker } from './walk.ts'
import { bytes, change, replayTurn } from './dynamics-replay.ts'

const seconds = secondsFromTicks(1)

function response(frequency: number, dampingRatio: number, initialResponse = 0, steps = 1) {
  let state = secondOrderState()
  return (target: number) => {
    for (let index = 0; index < steps; index++)
      state = stepSecondOrder(state, target, { frequency, dampingRatio, initialResponse }, seconds / steps)
    return state.value
  }
}

test('eyes lead the head and expressions ease without delaying a blink or speech', () => {
  const actor = walker(bytes)
  const reference = walker(bytes)
  const { intent, feet } = actor
  const eye = response(12, 0.95, 0.5, 4)
  const head = response(3.5, 0.85)
  const expression = response(5, 0.9)
  intent.breath = intent.idle = reference.intent.breath = reference.intent.idle = 0
  actor.step()
  for (let tick = 1; tick <= 24; tick++) {
    const direction = tick < 7 ? 1 : -1
    intent.face.gaze = { x: direction, y: -direction / 2 }
    intent.face.eyeLead = 0.5
    intent.face.pose = { brows: direction, cheeks: -direction, corners: direction / 2, lids: 0 }
    intent.face.browLift = { left: -direction / 2, right: 0 }
    intent.face.mouth = tick % 2
    actor.step()
    const angle = eye(direction / 2)
    const turn = head(direction / 2)
    const lift = expression(direction)
    assert.deepEqual(feet.face.eyeGaze, { x: angle, y: -angle / 2 })
    assert.deepEqual(feet.face.pose, { brows: lift, cheeks: 0 - lift, corners: lift / 2, lids: 0 })
    assert.equal(feet.face.brows, lift)
    assert.deepEqual(feet.face.browLift, { left: lift / 2, right: lift })
    const blink = tick < 4 ? smoothMotion(tick / 4) : 1 - smoothMotion((tick - 4) / 7)
    assert.equal(feet.face.blink, blink)
    assert.deepEqual(feet.face.lids, { left: blink, right: blink })
    assert.equal(feet.face.jawDrop, tick % 2)
    reference.feet.tick = 0
    reference.intent.face.gaze = { x: turn, y: -turn / 2 }
    reference.step()
    assert.deepEqual(actor.matrices, reference.matrices)
  }
  delete intent.face.pose
  intent.face.browLift = { left: -0.3, right: 0.9 }
  for (let tick = 0; tick < 45; tick++) actor.step()
  assert.equal(feet.face.pose, undefined)
  assert.deepEqual(feet.face.browLift, intent.face.browLift)
  actor.close()
  reference.close()
})

function setPosture(intent: MotionIntent, amount: number, tick: number) {
  intent.idle = intent.breath = 0
  intent.lean = amount
  intent.shift = -amount
  intent.crouch = amount / 2
  intent.react = amount / 4
  intent.speed = 1.45
  intent.phase = tick / 24
  if (tick >= 12) intent.jump = { airborne: false, ticks: tick - 12, velocityY: 0 }
}

test('posture follows all four intents while stride and landing stay on the authored tick', () => {
  const actor = walker(bytes)
  const reference = walker(bytes)
  const feet: MotionState = reference.feet
  const follow = response(5, 0.85)
  for (let tick = 0; tick < 36; tick++) {
    const amount = tick > 0 && tick < 15 ? 0.5 : 0
    setPosture(actor.intent, amount, tick)
    setPosture(reference.intent, follow(amount), tick)
    // Sample the known response directly while keeping the reference foot plants and clock.
    delete feet.posture
    actor.step()
    reference.step()
    assert.equal(actor.intent.lean, amount)
    assert.deepEqual(actor.matrices, reference.matrices)
    assert.deepEqual(actor.feet.left, reference.feet.left)
    assert.deepEqual(actor.feet.right, reference.feet.right)
  }
  actor.close()
  reference.close()
})

test('a mid-turn save restores moving eyes, head, expression and posture on every subsequent tick', () => {
  const file = new URL('./dynamics-replay.ts', import.meta.url).href
  const script = "import { replayTurn } from '" + file + "'; process.stdout.write(JSON.stringify(replayTurn()))"
  const hashes = execFileSync('node', ['--input-type=module', '-e', script], { encoding: 'utf8' })
  assert.deepEqual(replayTurn(), JSON.parse(hashes))
})

test('old saves, teleports and respawns start at the current target with no residual velocity', () => {
  const { intent: initial, world, step, close } = walker(bytes)
  step()
  change(initial, 0.5)
  step()
  const saved = JSON.stringify(snapshot(world))
  function resume(mode: 'legacy' | 'teleport' | 'respawn') {
    const data = JSON.parse(saved)
    const { feet, intent } = data[0].motion3D
    if (mode === 'legacy') {
      delete feet.posture
      delete feet.face.responses
    }
    if (mode === 'respawn') feet.tick = 0
    if (mode === 'teleport') intent.position3D.x = 4
    change(intent, 0.25)
    delete intent.gaze
    intent.face.eyeLead = 0.5
    intent.face.gaze = { x: 0.4, y: -0.2 }
    assert.deepEqual(restore(world, data), { ok: true })
    step()
    const actor = [...world.query(motion)][0]!.get(motion)!
    assert.equal(actor.feet.face.pose?.cheeks, -0.25)
    return JSON.parse(JSON.stringify(actor.feet))
  }
  const legacy = resume('legacy')
  assert.equal(legacy.posture.lean.value, 0.25)
  assert.equal(legacy.posture.lean.velocity, 0)
  assert.deepEqual(legacy.face.eyeGaze, { x: 0.2, y: -0.1 })
  assert.deepEqual(legacy.face.responses.head.velocity2D, { x: 0, y: 0 })
  for (const mode of ['teleport', 'respawn'] as const) {
    const feet = resume(mode)
    assert.deepEqual(feet.posture, legacy.posture)
    assert.deepEqual(feet.face.responses, legacy.face.responses)
  }
  close()
})
