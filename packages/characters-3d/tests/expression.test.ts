import { automataBase3D } from '@automataframework/base-3d'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  hashState,
  recordPlay,
  replayPlay,
  restoreState,
  serialize,
  step as stepGame,
  type Game,
} from '@automataframework/core'
import {
  boneNames3D,
  clips3D,
  pose3D,
  poseFigure3D,
  readGlb3D,
  readRig3D,
  rig3D,
  spawnFigure3D,
  type Rig3D,
} from '@automataframework/3d/scene'
import {
  motion3D,
  poseCast3D,
  proceduralLayer3D,
  restIntent3D,
  type Finger3D,
  type MotionIntent3D,
} from '../src/index.ts'
import { walker } from './walk.ts'

const bytes = readFileSync(new URL('../../base-3d/' + automataBase3D[0].asset.path, import.meta.url))
const fingers: Finger3D[] = ['index', 'middle', 'ring', 'pinky', 'thumb']

function actor() {
  const base = walker(bytes)
  const entity = [...base.world.query(motion3D)][0]!
  const { intent, feet } = base
  intent.idle = intent.breath = 0
  function solve(rig: Rig3D = base.rig, tick = 0) {
    feet.tick = tick
    const rotations: Record<string, number[]> = {}
    const figure = { id: 'base', model: 'base', surface: 'mesh' as const, rig, clips: new Map() }
    poseFigure3D(
      rig,
      [
        proceduralLayer3D(entity, figure, () => 0),
        (local) => {
          rig.joints.forEach(({ name }, index) => {
            rotations[name] = local.rotations.slice(index * 4, index * 4 + 4)
          })
        },
      ],
      new Float32Array(16),
      [],
    )
    return rotations
  }
  return { ...base, solve }
}

test('RST-119 each curl moves only three joints, spread only the first joints and point keeps the index straight', () => {
  const { intent, solve, step, joint, close } = actor()
  intent.left.grip = intent.right.grip = 0
  const rest = solve()
  const changes = (pose: typeof rest) =>
    Object.keys(rest)
      .filter((name) => rest[name]!.some((value, i) => !Object.is(value, pose[name]![i])))
      .toSorted()
  for (const side of ['left', 'right'] as const) {
    const suffix = '_' + side[0]
    const hand = intent[side]
    hand.grip = 1
    const closed = solve()
    hand.fingers = { index: 0 }
    const openIndex = solve()
    assert.deepEqual(openIndex['index_01' + suffix], rest['index_01' + suffix])
    assert.deepEqual(openIndex['ring_03' + suffix], closed['ring_03' + suffix])
    hand.grip = 0
    for (const finger of fingers) {
      hand.fingers = { [finger]: 1 }
      const curled = solve()
      const names = [1, 2, 3].map((n) => finger + '_0' + n + suffix)
      assert.deepEqual(changes(curled), names)
      for (const name of names) assert.deepEqual(curled[name], closed[name])
    }
    delete hand.fingers
    const width = (spread: number) => {
      hand.spread = spread
      step()
      return joint('index_03' + suffix)[2]! - joint('pinky_03' + suffix)[2]!
    }
    const together = width(-1),
      neutral = width(0),
      apart = width(1)
    assert.ok(together < neutral && neutral < apart)
    assert.deepEqual(changes(solve()), fingers.map((finger) => finger + '_01' + suffix).toSorted())
    delete hand.spread
  }
  intent.action = { kind: 'point', progress: 0.5 }
  intent.right = { grip: 1, fingers: { index: 1 }, spread: 1 }
  const point = solve()
  for (const name of ['index_01_r', 'index_02_r', 'index_03_r']) assert.deepEqual(point[name], rest[name])
  close()
})

function faceRig() {
  const model = readGlb3D('base', bytes)
  assert.ok(model.ok)
  const { nodes, skins } = model.value.source
  const head = nodes.find((node) => node.name === 'head')!
  const skin = skins[0]!
  delete skin.inverseBindMatrices
  const aliases: Record<string, string> = {}
  for (const side of ['l', 'r'])
    for (const part of ['eye', 'lid_upper', 'brow']) {
      const name = part + '-' + side
      aliases[name] = part + '_' + side
      head.children.push(nodes.length)
      skin.joints.push(nodes.length)
      nodes.push({ name, children: [] })
    }
  const result = readRig3D(model.value, 'face', boneNames3D('humanoid', aliases))
  assert.ok(result.ok)
  return result.value
}

test('RST-119 mapped face joints follow eye lead, side controls and the automatic blink', () => {
  const { intent, feet, solve, close } = actor()
  const rig = faceRig()
  const rest = solve(rig)
  const face = intent.face
  face.gaze = { x: 0.8, y: -0.4 }
  face.lids = { left: 0.2, right: 0.8 }
  face.browLift = { left: -0.4, right: 0.9 }
  face.eyeLead = 0.25
  solve()
  const solved = feet.face
  assert.deepEqual(solved.eyeGaze, { x: 0.2, y: -0.1 })
  assert.deepEqual(solved.lids, face.lids)
  assert.deepEqual(solved.browLift, face.browLift)
  const split = solve(rig)
  assert.deepEqual(feet.face, solved)
  for (const part of ['eye', 'lid_upper', 'brow']) {
    for (const side of ['l', 'r']) {
      const name = part + '_' + side
      assert.notDeepEqual(split[name], rest[name])
    }
    if (part !== 'eye') assert.notDeepEqual(split[part + '_l'], split[part + '_r'])
  }
  const headOnly = { x: face.gaze.x * 0.75, y: face.gaze.y * 0.75 }
  const fullGaze = face.gaze
  face.gaze = headOnly
  face.eyeLead = 0
  const remainder = solve(rig)
  assert.deepEqual(split.head, remainder.head)
  assert.deepEqual(split.neck, remainder.neck)
  face.gaze = fullGaze
  const blink = solve(rig, 4)
  assert.deepEqual(feet.face.lids, { left: 1, right: 1 })
  for (const side of ['l', 'r']) assert.notDeepEqual(blink['lid_upper_' + side], split['lid_upper_' + side])
  face.eyeLead = 1
  const eyes = solve(rig)
  assert.deepEqual(feet.face.eyeGaze, face.gaze)
  for (const name of ['neck', 'head']) {
    assert.deepEqual(eyes[name], rest[name])
    assert.notDeepEqual(split[name], rest[name])
  }
  close()
})

test('RST-119 legacy expressions set both sides and overrides stay in range', () => {
  const { intent, feet, solve, close } = actor()
  const face = intent.face
  face.blink = 0.25
  face.brows = -0.6
  solve()
  assert.deepEqual(feet.face.lids, { left: 0.25, right: 0.25 })
  assert.deepEqual(feet.face.browLift, { left: -0.6, right: -0.6 })
  face.lids = { left: -1, right: 2 }
  face.browLift = { left: 2, right: -3 }
  face.eyeLead = 2
  face.gaze = { x: 0.5, y: 0.2 }
  solve()
  assert.deepEqual(feet.face.lids, { left: 0, right: 1 })
  assert.deepEqual(feet.face.browLift, { left: 1, right: -1 })
  assert.deepEqual(feet.face.eyeGaze, face.gaze)
  close()
})

test('RST-119 a saved and replayed performance has the same game and world hash', () => {
  const { context, close } = walker(bytes)
  const game: Game<MotionIntent3D> = {
    traits: [rig3D, pose3D, clips3D, motion3D],
    init(_, world) {
      spawnFigure3D(world, 'base').add(motion3D)
      const intent = restIntent3D()
      intent.right = { grip: 0.6, fingers: { thumb: 0.2, ring: 1 }, spread: 0.8 }
      intent.face = {
        ...intent.face,
        gaze: { x: 0.8, y: 0.3 },
        eyeLead: 0.4,
        lids: { left: 0, right: 1 },
        browLift: { left: -1, right: 1 },
      }
      return intent
    },
    update(state, inputs) {
      if (inputs[0]!.down.length) state.game.right.spread = -0.5
      poseCast3D(state.world, { actors: [state.game], tick: state.tick }, () => 0)
      return state
    },
  }
  const recording = recordPlay(game, { players: 1, seed: 7 }, undefined, context)
  const saved = JSON.stringify(serialize(recording.push([{ down: [], sticks: {} }])))
  const input = [{ down: ['turn'], sticks: {} }]
  recording.push(input)
  const play = recording.finish()
  const restored = restoreState<MotionIntent3D>(JSON.parse(saved), context)
  assert.ok(restored.ok)
  assert.equal(hashState(stepGame(game, restored.state, input)), play.end.hash)
  assert.ok(replayPlay(game, JSON.parse(JSON.stringify(play)), context).same)
  close()
})
