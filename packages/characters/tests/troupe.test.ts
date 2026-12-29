import { files } from './files.ts'
import { automataBase } from '@automataframework/base-figures'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { length3D, subtract3D } from '@automataframework/core'
import {
  livePair,
  motion,
  poseCast,
  parcelWidth,
  stepLivePair,
  contactTick,
  troupe as sceneTroupe,
  stepTroupe,
  speech,
  type ActorScript,
} from '../src/index.ts'
import { appearance, authorFigure } from '../src/author.ts'
import { walker } from './walk.ts'
const plaza = { x: 4.5, y: 0, z: 3.6 }
const script: ActorScript[] = JSON.parse(
  readFileSync(new URL('../../examples-3d/troupe/public/content/quartet.json', import.meta.url), 'utf8'),
)
const bases = ['boy', 'girl'].map((name) =>
  readFileSync(new URL('../../base-figures/models/automata-' + name + '.glb', import.meta.url)),
)
async function authored(name: string) {
  const file = new URL('../../examples-3d/figure/public/content/' + name + '.json', import.meta.url)
  const recipe = appearance(JSON.parse(readFileSync(file, 'utf8')))
  const result = await authorFigure(recipe.base, recipe, files)
  if (!result.ok) throw Error(result.problems[0]!.message)
  return result.value.bytes
}

let watchmanCache: ReturnType<typeof authored> | undefined
let keeperCache: ReturnType<typeof authored> | undefined
const getWatchman = () => (watchmanCache ??= authored('watchman'))
const getKeeper = () => (keeperCache ??= authored('keeper'))

test('RST-41 hands clear the other torso throughout the pass and meet at the grip', () => checkPass(bases))
test('RST-41 Watchman authors and clears the parcel pass', { timeout: 30000 }, async () => {
  const watchman = await getWatchman()
  checkPass([watchman, bases[1]!])
})
test('RST-41 and RST-42 Watchman and Keeper clear the parcel, heads and necks', { timeout: 30000 }, async () => {
  const pair = await Promise.all([getWatchman(), getKeeper()])
  checkPass(pair)
  checkQuartet(pair)
})
function checkPass(figures: Uint8Array[]) {
  const pair = livePair(plaza)
  const bodies = figures.map((bytes) => walker(bytes))
  try {
    for (let tick = 0; tick <= 240; tick++) {
      if (tick) stepLivePair(pair)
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
          if (tick === contactTick && side === (index ? 'Left' : 'Right')) {
            const sign = index ? 1 : -1
            const surface = { ...pair.grip3D, x: pair.grip3D.x + (sign * parcelWidth) / 2 }
            assert.deepEqual(pair.object3D, pair.grip3D)
            assert.ok((x - pair.object3D.x) * sign > parcelWidth / 2)
            assert.ok(length3D(subtract3D({ x, y, z }, surface)) < 0.01)
          }
        }
      }
      if ([48, 120, 171, 240].includes(tick)) {
        const seek = livePair(plaza)
        while (seek.tick < tick) stepLivePair(seek)
        assert.deepEqual(seek, pair)
        assert.deepEqual(JSON.parse(JSON.stringify(pair)), pair)
      }
    }
  } finally {
    for (const body of bodies) body.close()
  }
}
test('RST-42 four actors hit their marks and speak on the shared clock without audio', () => {
  const troupe = sceneTroupe(script)
  assert.equal(troupe.actors.length, 4)
  for (let tick = 0; tick <= 240; tick++) {
    if (tick) stepTroupe(troupe)
    for (const [index, actor] of troupe.actors.entries()) {
      const mark = script[index]!.waypoints.find((point) => point.tick === tick)
      if (mark) assert.ok(length3D(subtract3D(actor.position3D, mark.position3D)) < 0.02)
    }
    if (tick === 120) {
      assert.equal(
        createHash('sha256').update(JSON.stringify(troupe)).digest('hex'),
        '524f3080e581da71506bcba4ab8b3cb033cf736308f3ccb47fc997eab9da0dbe',
      )
      assert.equal(troupe.actors[0]!.face.mouth, 0.8)
      assert.equal(troupe.actors[1]!.action?.kind, 'point')
      assert.equal(troupe.actors[1]!.speed, 0)
    }
  }
  const replay = sceneTroupe(script)
  while (replay.tick < 240) stepTroupe(replay)
  assert.deepEqual(replay, troupe)
  assert.equal(
    createHash('sha256').update(JSON.stringify(troupe)).digest('hex'),
    '9f71d45416756483240aeb23f76288ef55b5793728f3ff11a0cb25641864c190',
  )
})
test('speech reaches each key and seeking backward forgets future keys', () => {
  const cues = [
    { tick: 120, mouth: 0.8 },
    { tick: 132, mouth: 0 },
  ]
  assert.deepEqual(
    [132, 127, 120, 115].map((tick) => speech(cues, tick)),
    [0, 0.8, 0.8, 0],
  )
})

test('the quartet keeps both hands at least four centimetres off the head and neck', () => checkQuartet(bases))
function checkQuartet(figures: Uint8Array[]) {
  const troupe = sceneTroupe(script)
  const bodies = [...figures, ...figures].map((bytes) => walker(bytes))
  try {
    for (let tick = 0; tick <= 240; tick++) {
      if (tick) stepTroupe(troupe)
      for (const [i, body] of bodies.entries()) {
        const actor = troupe.actors[i]!
        delete body.intent.action
        Object.assign(body.intent, actor)
        body.step()
        const head = body.joint('head'),
          neck = body.joint('neck')
        for (const [hand, suffix] of [
          ['handLeft', 'l'],
          ['handRight', 'r'],
        ] as const) {
          const wrist = body.joint(hand),
            knuckle = body.joint('middle_01_' + suffix)
          // Distance between bounding boxes lower-bounds distance between their enclosed capsule axes.
          for (const radius of [0.12, 0.075]) {
            const start = radius === 0.12 ? head : neck
            const end = radius === 0.12 ? [head[0]!, head[1]! + 0.1, head[2]!] : head
            const gaps = start.map((value, axis) =>
              Math.max(
                0,
                Math.min(value, end[axis]!) - Math.max(wrist[axis]!, knuckle[axis]!),
                Math.min(wrist[axis]!, knuckle[axis]!) - Math.max(value, end[axis]!),
              ),
            )
            const clearance = length3D({ x: gaps[0]!, y: gaps[1]!, z: gaps[2]! }) - radius - 0.045
            assert.ok(clearance >= 0.04, `actor ${i} tick ${tick} ${hand} clearance ${clearance}`)
          }
        }
      }
    }
  } finally {
    for (const body of bodies) body.close()
  }
}
test('reject missing, late, fractional and unordered waypoint ticks', () => {
  for (const ticks of [[], [1], [0, 0], [0, 1.5], [0, 4, 3]])
    assert.throws(
      () => sceneTroupe([{ ...script[0]!, waypoints: ticks.map((tick) => ({ tick, position3D: plaza })) }]),
      /tick zero/,
    )
})
test('poseCast rewinds foot plants and pose at tick zero', () => {
  const body = walker(readFileSync(new URL('../../base-figures/' + automataBase[0].asset.path, import.meta.url)))
  try {
    const first = sceneTroupe(script.slice(0, 1))
    const pose = () => poseCast(body.world, first, () => 0)
    pose()
    const feet = () => body.world.queryFirst(motion)!.get(motion)!.feet
    const expected = structuredClone({ feet: feet(), matrices: body.matrices })
    for (let i = 0; i < 60; i++) {
      stepTroupe(first)
      pose()
    }
    assert.notDeepEqual(feet(), expected.feet)
    Object.assign(first, sceneTroupe(first.script))
    pose()
    assert.deepEqual({ feet: feet(), matrices: body.matrices }, expected)
  } finally {
    body.close()
  }
})
