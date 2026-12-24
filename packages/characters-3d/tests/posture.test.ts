import { automataBase3D } from '@automataframework/base-3d'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { compose3D, readGlb3D, readSkin3D, remapJoints3D } from '@automataframework/3d/scene'
import {
  paintedFace3D,
  restFeet3D,
  advanceMotion3D,
  contactTick3D,
  livePair3D,
  restIntent3D,
  stepLivePair3D,
  troupe3D,
} from '../src/index.ts'
import { walker } from './walk.ts'

const bytes = readFileSync(new URL('../../base-3d/' + automataBase3D[0].asset.path, import.meta.url))
type Body = ReturnType<typeof walker>

function degrees({ joint }: Body, start: string, pivot: string, end: string) {
  const centre = joint(pivot)
  const offset = (name: string) => joint(name).map((value, index) => value - centre[index]!)
  const a = offset(start),
    b = offset(end)
  const dot = a.reduce((sum, value, index) => sum + value * b[index]!, 0)
  return (Math.acos(dot / (Math.hypot(...a) * Math.hypot(...b))) * 180) / Math.PI
}

function skin(body: Body, name: string) {
  const index = body.rig.joints.findIndex((joint) => joint.name === name)
  assert.ok(index >= 0)
  return body.matrices.slice(index * 16, index * 16 + 16)
}

test('both run beats bend the elbows and curl the fingers with zero authored grip', () => {
  const body = walker(bytes)
  const { intent } = body
  intent.left.grip = intent.right.grip = 0
  intent.speed = 3.4
  for (const phase of [0.362, 0.862]) {
    intent.phase = phase
    body.step()
    for (const side of ['Left', 'Right']) {
      const elbow = degrees(body, 'upperArm' + side, 'lowerArm' + side, 'hand' + side)
      assert.ok(elbow > 80 && elbow < 100, String(elbow))
      const suffix = side === 'Left' ? '_l' : '_r'
      assert.ok(degrees(body, 'hand' + side, 'middle_01' + suffix, 'middle_03' + suffix) < 105)
    }
  }
  body.close()
})

function rightHeelHeight({ rig, matrices }: Body) {
  const model = readGlb3D('base', bytes)
  assert.ok(model.ok)
  const surface = readSkin3D(model.value, 'base')
  const mapping = remapJoints3D(rig, model.value, 'base')
  assert.ok(surface.ok && mapping.ok)
  const { joints, weights } = surface.value.primitives[0]!
  const { positions } = model.value.meshes[0]!
  let lowest = Infinity
  for (let index = 0; index < positions.length; index += 3) {
    const x = positions[index]!,
      y = positions[index + 1]!,
      z = positions[index + 2]!
    if (x >= 0 || y > 0.1 || z >= 0) continue
    let height = 0
    for (let slot = 0; slot < 4; slot++) {
      const influence = (index / 3) * 4 + slot
      const row = mapping.value[joints[influence]!]! * 16 + 1
      height +=
        weights[influence]! *
        (x * matrices[row]! + y * matrices[row + 4]! + z * matrices[row + 8]! + matrices[row + 12]!)
    }
    lowest = Math.min(lowest, height)
  }
  return lowest
}

test('walk contact holds the toes up while the front heel lands', () => {
  for (const phase of [0.5, 0.52]) {
    const body = walker(bytes)
    Object.assign(body.intent, { speed: 1.45, phase })
    body.step()
    const foot = skin(body, 'footRight')
    assert.ok(body.feet.right.down)
    assert.ok(body.joint('footRight')[2]! > body.joint('footLeft')[2]!)
    const pitch = Math.atan2(foot[6]!, foot[5]!)
    assert.ok(pitch < -0.35 && pitch > -0.4)
    const heel = rightHeelHeight(body)
    assert.ok(Math.abs(heel) < 0.002, String(heel))
    body.close()
  }
})

test('reach loads the front knee, leaves the rear leg long and closes the fingers on contact', () => {
  const body = walker(bytes)
  const { intent, joint } = body
  intent.travel3D = { x: 1, y: 0, z: 0 }
  intent.right.target3D = { x: -0.22, y: 1.32, z: 0.565 }
  intent.action = { kind: 'reach', progress: 0.5 }
  body.step()
  const chest = skin(body, 'spineUpper')
  assert.ok(Math.abs(Math.atan2(chest[8]!, chest[10]!)) < (25 * Math.PI) / 180)
  assert.ok(Math.abs(Math.atan2(chest[6]!, chest[5]!) - 0.35) < 0.025)
  assert.ok(joint('footRight')[2]! - joint('footLeft')[2]! > 0.45)
  const knee = (side: string) => degrees(body, 'upperLeg' + side, 'lowerLeg' + side, 'foot' + side)
  assert.ok(knee('Right') < 150 && knee('Left') > 160)
  assert.ok(joint('handLeft')[2]! < joint('hips')[2]!)
  assert.ok(Math.abs(joint('handRight')[2]! - 0.565) < 0.001)
  assert.ok(degrees(body, 'handRight', 'middle_01_r', 'middle_03_r') < 120)
  body.close()
})

test('both chests face across the parcel with level shoulders at contact', () => {
  const pair = livePair3D({ x: 0, y: 0, z: 0 })
  while (pair.tick < contactTick3D) stepLivePair3D(pair)
  for (const [index, actor] of pair.actors.entries()) {
    const body = walker(bytes)
    Object.assign(body.intent, actor)
    body.step()
    const chest = skin(body, 'spineUpper')
    assert.ok(chest[8]! * (index ? -1 : 1) > Math.cos((15 * Math.PI) / 180))
    const left = body.joint('upperArmLeft')[1]!,
      right = body.joint('upperArmRight')[1]!
    assert.ok(Math.abs(left - right) < 0.005)
    assert.ok(body.joint('head')[1]! - Math.max(left, right) > 0.17)
    body.close()
  }
})

test('motion samples copy reused positions and the first waypoint seeds horizontal travel', () => {
  const intent = restIntent3D()
  const position = { x: 3, y: 2, z: 4 }
  advanceMotion3D(intent, position)
  position.x += 0.02
  advanceMotion3D(intent, position)
  assert.ok(Math.abs(intent.speed - 1.2) < 1e-10)
  const [actor] = troupe3D([
    {
      waypoints: [
        { tick: 0, position3D: { x: 0, y: 0, z: 0 } },
        { tick: 60, position3D: { x: 3, y: 2, z: 4 } },
      ],
      actions: [],
      speech: [],
    },
  ]).actors
  assert.deepEqual(actor!.travel3D, { x: 0.6, y: 0, z: 0.8 })
  assert.deepEqual(actor!.facing3D, actor!.travel3D)
  assert.equal(actor!.phase, 0)
})

test('the jump keeps both wrists near shoulder height with a soft elbow', () => {
  const body = walker(bytes)
  body.intent.jump = { airborne: true, ticks: 20, velocityY: 0 }
  body.step()
  for (const side of ['Left', 'Right']) {
    const elbow = degrees(body, 'upperArm' + side, 'lowerArm' + side, 'hand' + side)
    assert.ok(elbow > 120 && elbow < 150)
    const hand = body.joint('hand' + side),
      shoulder = body.joint('upperArm' + side)
    assert.ok(hand[2]! - shoulder[2]! > 0.35)
    assert.ok(Math.abs(hand[1]! - shoulder[1]!) < 0.1)
  }
  body.close()
})

test('painted eyes blink independently of speech and both follow the moving head', () => {
  const { face } = restFeet3D()
  const head = compose3D({ x: 2, y: 1, z: 0 })
  const landmarks = { eye: { x: 0.04, y: 1.5, z: 0.1 }, lips: { x: 0, y: 1.4, z: 0.12 }, skinColor: '#ad7154' }
  const parts = () => paintedFace3D(head, face, landmarks)
  assert.deepEqual(parts(), [])
  face.lids.left = 1
  const lids = parts()
  assert.equal(lids.length, 2)
  assert.ok(lids.every((part) => !part.mouth && part.position3D.x > 2))
  face.mouth = face.jawDrop = 0.5
  const lips = parts().filter((part) => part.mouth)
  assert.equal(lips.length, 2)
  assert.ok(lips.every((part) => part.position3D.x === 2 && part.scale3D.y > 0))
  face.lids.left = 0
  assert.deepEqual(parts(), lips)
})
