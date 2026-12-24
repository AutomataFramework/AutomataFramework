import { automataBase3D } from '@automataframework/base-3d'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { advanceMotion3D, jumpMotion3D, restIntent3D, troupe3D, viseme3D } from '../src/index.ts'
import { walker } from './walk.ts'

const bytes = readFileSync(new URL('../../base-3d/' + automataBase3D[0].asset.path, import.meta.url))

test('idle brings both wrists inwards and bends the elbows forward', () => {
  const { step, joint, rig, close } = walker(bytes)
  step()
  for (const side of ['Left', 'Right']) {
    const wrist = joint('hand' + side),
      elbow = joint('lowerArm' + side)
    const bind = rig.joints.find((j) => j.name === 'hand' + side)!.bind
    assert.ok(Math.abs(wrist[0]!) < Math.abs(bind[12]!) - 0.035)
    assert.ok(wrist[2]! - elbow[2]! > 0.065)
  }
  close()
})

function walk(ticks: number) {
  const intent = restIntent3D()
  for (let tick = 1; tick <= ticks; tick++) advanceMotion3D(intent, { x: tick / ticks, y: 0, z: 0 })
  const phase = intent.phase
  advanceMotion3D(intent, { x: 1, y: 2, z: 0 })
  assert.equal(intent.speed, 0)
  assert.equal(intent.phase, phase)
  return phase
}

test('vertical motion leaves the phase alone and equal ground distances give equal walking phases', () => {
  assert.ok(walk(45) > 0)
  assert.ok(Math.abs(walk(45) - walk(50)) < 1e-12)
})

test('the first step out of a planted idle stays as short as a walking step', () => {
  const keeper = readFileSync(new URL('../../base-3d/' + automataBase3D[1].asset.path, import.meta.url))
  const { intent, step, joint, close } = walker(keeper)
  step()
  const rest = joint('hips')[1]!
  for (let tick = 1; tick <= 60; tick++) {
    advanceMotion3D(intent, { x: 0, y: 0, z: (tick * 1.45) / 60 }, 0.78)
    step()
    assert.ok(joint('hips')[1]! > rest - 0.09)
    for (const side of ['Left', 'Right']) assert.ok(Math.abs(joint('foot' + side)[2]! - intent.position3D.z) < 0.4)
  }
  close()
})

test('stride stays within soft knee reach and rolls from heel to toe', () => {
  for (const speed of [1.45, 2.1, 3.4]) {
    const { intent, step, joint, rig, matrices, close } = walker(bytes)
    const foot = rig.joints.findIndex((j) => j.name === 'footLeft') * 16
    const pitches = []
    let last = 0
    for (let tick = 1; tick <= 180; tick++) {
      advanceMotion3D(intent, { x: 0, y: 0, z: (tick * speed) / 60 })
      step()
      const height = joint('hips')[1]!
      assert.ok(height > 0.82, 'pelvis at ' + height)
      if (last) assert.ok(Math.abs(last - height) < 0.05, 'hip snap at ' + tick)
      last = height
      pitches.push(Math.atan2(matrices[foot + 6]!, matrices[foot + 5]!))
    }
    assert.ok(Math.min(...pitches) < -0.14)
    assert.ok(Math.max(...pitches) > 0.8)
    close()
  }
})

test('flight tucks knees, raises hands and lands on both feet before recovering', () => {
  const { intent, feet, step, joint, close } = walker(bytes)
  step()
  const height = joint('hips')[1]!
  for (let tick = 0; tick <= 12; tick++) {
    jumpMotion3D(intent, false, 6 - tick / 2)
    step()
  }
  assert.ok(!feet.left.down && !feet.right.down)
  for (const side of ['Left', 'Right']) {
    assert.ok(joint('lowerLeg' + side)[2]! > 0.3)
    assert.ok(joint('foot' + side)[1]! > 0.48)
    assert.ok(joint('hand' + side)[1]! > 1.32)
  }
  for (let tick = 0; tick <= 22; tick++) {
    jumpMotion3D(intent, true, 0)
    step()
    assert.ok(feet.left.down && feet.right.down)
    if (tick === 4) {
      assert.ok(joint('hips')[1]! < height - 0.25)
      assert.ok(joint('lowerLegLeft')[2]! > 0.15)
    }
  }
  assert.equal(intent.jump, undefined)
  assert.ok(Math.abs(height - joint('hips')[1]!) < 0.01)
  close()
})

test('wave beats keep the raised palm and fingertips outside the head silhouette', () => {
  const { intent, step, joint, close } = walker(bytes)
  const beats = []
  for (let tick = 32; tick <= 67; tick++) {
    intent.action = { kind: 'wave', progress: tick / 100 }
    step()
    const hand = joint('handRight')
    beats.push(hand[0]!)
    assert.ok(hand[1]! > joint('lowerArmRight')[1]!)
    assert.ok(joint('middle_03_r')[1]! > hand[1]! + 0.12)
    for (const name of ['handRight', 'index_03_r', 'pinky_03_r']) assert.ok(joint('head')[0]! - joint(name)[0]! > 0.25)
  }
  assert.ok(Math.max(...beats) - Math.min(...beats) > 0.1)
  close()
})

test('cast blinks are independent and repeat on rewind', () => {
  const script = Array.from({ length: 4 }, () => ({
    waypoints: [{ tick: 0, position3D: { x: 0, y: 0, z: 0 } }],
    speech: [],
    actions: [],
  }))
  function sample() {
    const cast = troupe3D(script)
    const body = walker(bytes)
    const blinks = cast.actors.map((actor) => {
      body.intent.face = actor.face
      return Array.from({ length: 300 }, (_, tick) => {
        body.feet.tick = tick
        body.step()
        return body.feet.face.blink
      })
    })
    body.close()
    return blinks
  }
  const blinks = sample()
  assert.deepEqual(blinks, sample())
  assert.equal(new Set(blinks.map((actor) => actor.indexOf(1))).size, 4)
  assert.ok(blinks.every((actor) => actor.includes(1)))
  for (let tick = 0; tick < 300; tick++) assert.ok(blinks.some((actor) => actor[tick] === 0))
})

test('visemes arrive at the cue and ease back to silence on every channel', () => {
  const cues = [
    { tick: 10, mouth: 1, jawDrop: 0.8, round: 0.5 },
    { tick: 16, mouth: 0 },
  ]
  const keys = Array.from({ length: 18 }, (_, tick) => viseme3D(cues, tick))
  for (const channel of ['mouth', 'jawDrop', 'round'] as const) {
    assert.equal(keys[10]![channel], cues[0]![channel])
    assert.ok(keys[8]![channel] > 0 && keys[13]![channel] > 0)
    assert.equal(keys[16]![channel], 0)
    keys.slice(1).forEach((key, index) => assert.ok(Math.abs(key[channel] - keys[index]![channel]) < 0.31))
  }
})

test('reach anticipates, holds the target and returns the elbow to the resting pose', () => {
  const { intent, step, joint, close } = walker(bytes)
  intent.breath = intent.idle = 0
  step()
  const start = joint('head')[2]!
  let elbow = joint('lowerArmRight')
  for (let tick = 0; tick <= 111; tick++) {
    intent.action = { kind: 'reach', progress: tick / 111 }
    step()
    const next = joint('lowerArmRight')
    assert.ok(Math.hypot(...next.map((value, index) => value - elbow[index]!)) < 0.04)
    elbow = next
    if (tick === 10) assert.ok(joint('head')[2]! < start)
    if (tick >= 38 && tick <= 72) assert.ok(Math.abs(joint('handRight')[2]! - 0.565) < 0.001)
  }
  delete intent.action
  step()
  assert.ok(Math.hypot(...joint('lowerArmRight').map((value, index) => value - elbow[index]!)) < 0.001)
  close()
})
