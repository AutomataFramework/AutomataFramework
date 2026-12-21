import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { length3D, subtract3D } from '@automataframework/core'
import {
  livePair3D,
  stepLivePair3D,
  contactTick3D,
  troupe3D,
  stepTroupe3D,
  speech3D,
  type ActorScript3D,
} from '../src/index.ts'
import { walker } from './walk.ts'
const plaza = { x: 4.5, y: 0, z: 3.6 }
const script: ActorScript3D[] = JSON.parse(
  readFileSync(new URL('../../examples-3d/troupe/public/content/quartet.json', import.meta.url), 'utf8'),
)
test('RST-41 hands clear the other torso throughout the pass and meet at the grip', () => {
  const pair = livePair3D(plaza)
  const bodies = ['boy', 'girl'].map((name) =>
    walker(readFileSync(new URL('../../base-3d/models/automata-' + name + '.glb', import.meta.url))),
  )
  try {
    for (let tick = 0; tick <= 240; tick++) {
      if (tick) stepLivePair3D(pair)
      for (const [index, body] of bodies.entries()) {
        Object.assign(body.intent, pair.actors[index])
        body.step()
        const other = pair.actors[1 - index]!.position3D
        for (const side of ['Left', 'Right']) {
          const [x, y, z] = body.joint('hand' + side) as [number, number, number]
          // Both ends of the wrist-to-knuckle capsule must clear the same vertical
          // separating plane. This bounds the whole segment, including its radius.
          const knuckle = body.joint('middle_01_' + (side === 'Left' ? 'l' : 'r'))
          for (const point of [x, knuckle[0]!])
            assert.ok((other.x - point) * (index ? -1 : 1) > 0.19 + 0.045, 'clearance at ' + tick)
          if (tick === contactTick3D && side === (index ? 'Left' : 'Right'))
            assert.ok(length3D(subtract3D({ x, y, z }, pair.grip3D)) < 0.01)
        }
      }
      if ([48, 120, 171, 240].includes(tick)) {
        const seek = livePair3D(plaza)
        while (seek.tick < tick) stepLivePair3D(seek)
        assert.deepEqual(seek, pair)
        assert.deepEqual(JSON.parse(JSON.stringify(pair)), pair)
      }
    }
  } finally {
    for (const body of bodies) body.close()
  }
})
test('RST-42 four actors hit their marks and speak on the shared clock without audio', () => {
  const troupe = troupe3D(script)
  assert.equal(troupe.actors.length, 4)
  for (let tick = 0; tick <= 240; tick++) {
    if (tick) stepTroupe3D(troupe)
    for (const [index, actor] of troupe.actors.entries()) {
      const mark = script[index]!.waypoints.find((point) => point.tick === tick)
      if (mark) assert.ok(length3D(subtract3D(actor.position3D, mark.position3D)) < 0.02)
    }
    if (tick === 120) {
      assert.equal(
        createHash('sha256').update(JSON.stringify(troupe)).digest('hex'),
        '795593f5c007b28ee96847443aefc467148110978a1f40e392bf74c16f03fd91',
      )
      assert.equal(troupe.actors[0]!.face.mouth, 0.8)
      assert.equal(troupe.actors[1]!.action?.kind, 'wave')
      assert.equal(troupe.actors[1]!.speed, 0)
    }
  }
  const replay = troupe3D(script)
  while (replay.tick < 240) stepTroupe3D(replay)
  assert.deepEqual(replay, troupe)
  assert.equal(
    createHash('sha256').update(JSON.stringify(troupe)).digest('hex'),
    '5972452d72fb221dc0565708c51b38678f244dc608ca1ee7bc88d930ead18da2',
  )
})
test('speech holds the latest key and seeking backward forgets future keys', () => {
  const cues = [
    { tick: 120, mouth: 0.8 },
    { tick: 132, mouth: 0 },
  ]
  assert.deepEqual(
    [132, 127, 120, 119].map((tick) => speech3D(cues, tick)),
    [0, 0.8, 0.8, 0],
  )
})
