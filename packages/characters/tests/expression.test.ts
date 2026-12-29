import { automataBase } from '@automataframework/base-figures'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  hashState,
  defineGame,
  engineFor,
  createSimulation,
  shared,
  hostOf,
  seededRandom,
  recordPlay,
  replayPlay,
  restoreState,
  serialize,
  step as stepGame,
  type Game,
} from '@automataframework/core'
import {
  boneNames,
  giveFigures,
  compose,
  transform,
  clips,
  pose as poseComponent,
  poseFigure,
  readGlb,
  readRig,
  rig as rigComponent,
  spawnFigure,
  type Rig,
} from '@automataframework/3d/scene'
import {
  paintedFace,
  mixExpressions,
  expressions,
  motion,
  poseCast,
  proceduralLayer,
  restIntent,
  restFeet,
  type Finger,
  type MotionIntent,
} from '../src/index.ts'
import { harbour } from '../fixtures/harbour.ts'
import { walker } from './walk.ts'

const bytes = readFileSync(new URL('../../base-figures/' + automataBase[0].asset.path, import.meta.url))
const fingers: Finger[] = ['index', 'middle', 'ring', 'pinky', 'thumb']

function actor() {
  const base = walker(bytes)
  const entity = [...base.world.query(motion)][0]!
  const { intent, feet } = base
  intent.idle = intent.breath = 0
  function solve(rig: Rig = base.rig, tick = 0) {
    feet.tick = tick
    const rotations: Record<string, number[]> = {}
    const figure = { id: 'base', model: 'base', surface: 'mesh' as const, rig, clips: new Map() }
    poseFigure(
      rig,
      [
        proceduralLayer(entity, figure, () => 0),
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
  const model = readGlb('base', bytes)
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
  const result = readRig(model.value, 'face', boneNames('humanoid', aliases))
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
  const game: Game<MotionIntent> = {
    traits: [rigComponent, poseComponent, clips, motion],
    init(_, world) {
      spawnFigure(world, 'base').add(motion)
      const intent = restIntent()
      intent.right = { grip: 0.6, fingers: { thumb: 0.2, ring: 1 }, spread: 0.8 }
      intent.gaze = { target: { position3D: { x: 1, y: 2, z: 1 } }, maxDegrees: 15 }
      intent.face = {
        pose: mixExpressions({ joy: 2, surprise: 1 }),
        ...intent.face,
        gaze: { x: 0.8, y: 0.3 },
        eyeLead: 0.4,
        lids: { left: 0, right: 1 },
        browLift: { left: -1, right: 1 },
      }
      return intent
    },
    update(state, inputs) {
      if (inputs[0]!.down.length) {
        state.game.right.spread = -0.5
        state.game.shift = state.game.crouch = 0.3
        state.game.lean = state.game.react = 0.2
        state.game.face.pose = expressions.anger
        state.game.gaze = { target: { position3D: { x: -1, y: 1, z: 1 } }, maxDegrees: 15 }
      }
      poseCast(state.world, { actors: [state.game], tick: state.tick }, () => 0)
      return state
    },
  }
  const recording = recordPlay(game, { players: 1, seed: 7 }, undefined, context)
  const input = [{ down: [], sticks: {} }]
  recording.push(input)
  recording.push([{ down: ['turn'], sticks: {} }])
  const saved = JSON.stringify(serialize(recording.push(input)))
  recording.push(input)
  const play = recording.finish()
  const restored = restoreState<MotionIntent>(JSON.parse(saved), context)
  assert.ok(restored.ok)
  assert.equal(hashState(stepGame(game, restored.state, input)), play.end.hash)
  assert.ok(replayPlay(game, JSON.parse(JSON.stringify(play)), context).same)
  close()
})

const origin = compose({ x: 0, y: 0, z: 0 })
const landmarks = { eye: { x: 0.043, y: 1.5, z: 0.09 }, lips: { x: 0, y: 1.43, z: 0.1 }, skinColor: '#bb8866' }

test('seven distinct expressions mix by weight and neutral preserves blink and speech bytes', () => {
  const { intent, feet, solve, close } = actor()
  const paint = () => JSON.stringify(paintedFace(origin, feet.face, landmarks))
  assert.deepEqual(mixExpressions({}), expressions.neutral)
  assert.deepEqual(mixExpressions({ joy: 2, anger: 1 }), mixExpressions({ anger: 2, joy: 4 }))
  assert.throws(() => mixExpressions({ joy: -1 }))
  const drawings = new Set<string>()
  for (const pose of Object.values(expressions)) {
    intent.face.pose = pose
    solve()
    drawings.add(paint())
  }
  assert.equal(drawings.size, 7)
  for (const tick of [0, 2, 4, 9]) {
    intent.face.mouth = tick ? 0.6 : 0
    delete intent.face.pose
    solve(undefined, tick)
    const before = paint()
    intent.face.pose = expressions.neutral
    solve(undefined, tick)
    assert.equal(paint(), before)
  }
  close()
})

test('eyes lead until the gaze limit and both iris discs stay inside the lids for 1,000 seeded targets', () => {
  const { intent, feet, solve, close } = actor()
  const rest = solve()
  const point = { x: 0.1, y: 1.55, z: 2 }
  intent.gaze = { target: { position3D: point }, maxDegrees: 20 }
  const near = solve()
  assert.deepEqual(near.head, rest.head)
  assert.ok(feet.face.eyeGaze.x > 0)
  point.x = 4
  assert.notDeepEqual(solve().head, rest.head)
  const random = seededRandom(119)
  for (let tick = 0; tick < 1000; tick++) {
    point.x = random() * 10 - 5
    point.y = random() * 10 - 3
    point.z = random() * 10 - 5
    intent.face.lids = { left: random(), right: random() }
    intent.face.pupil = random()
    solve(undefined, tick)
    const { eyeGaze, lids } = feet.face
    assert.ok(Math.sqrt(eyeGaze.x ** 2 + eyeGaze.y ** 2) <= Math.PI / 9 + 1e-12)
    const parts = paintedFace(origin, feet.face, landmarks)
    for (const side of ['left', 'right'] as const) {
      const centre = side === 'left' ? landmarks.eye.x : -landmarks.eye.x
      const disc = parts.find((part) => part.color === '#30251f' && part.position3D.x * centre > 0)
      if (lids[side] === 1) {
        assert.equal(disc, undefined)
        continue
      }
      assert.ok(disc)
      const radius = disc.scale3D.x / 2
      const height = 0.01 * (1 - lids[side])
      const x = (disc.position3D.x - centre) / 0.024
      const y = (disc.position3D.y - landmarks.eye.y) / height
      assert.ok(Math.sqrt(x * x + y * y) + radius / height <= 1 + 1e-10)
    }
  }
  close()
})

test('each template follows a moving subject through all seven poses and resolves a rig socket', async () => {
  const stage = shared('stage', { mark: { x: 1, y: 1.5, z: 2 } })
  const { plan, content } = await engineFor(
    defineGame({ shared: [stage], traits: [rigComponent, poseComponent, clips, motion] }),
  ).build()
  using simulation = createSimulation(plan, content, { players: 1, seed: 42 })
  const world = simulation.entities
  const { third, body } = harbour()
  const templates = [
    ...automataBase.map(({ id, asset }) => ({
      id,
      bytes: readFileSync(new URL('../../base-figures/' + asset.path, import.meta.url)),
      names: boneNames(),
    })),
    { id: third.id, bytes: body, names: boneNames('humanoid', { crown: 'head' }) },
  ]
  for (const { id, bytes: modelBytes, names } of templates) {
    const model = readGlb(id, modelBytes)
    assert.ok(model.ok)
    const result = readRig(model.value, id, names)
    assert.ok(result.ok)
    const sockets = [
      { id: 'wrist', joint: 'handLeft', position3D: { x: 0, y: 0, z: 0 }, rotation3D: { x: 0, y: 0, z: 0, w: 1 } },
    ]
    giveFigures(
      new Map([[id, { id, model: id, rig: result.value, clips: new Map(), surface: 'mesh', sockets }]]),
      hostOf(world),
    )
    const performer = spawnFigure(world, id)
    performer.add(motion)
    const intent = restIntent()
    intent.gaze = { target: { subject: 'stage.mark' } }
    const solve = () => {
      poseCast(world, { actors: [intent], tick: 0 }, () => 0)
      return performer.get(motion)!.feet.face
    }
    for (const pose of Object.values(expressions)) {
      intent.face.pose = pose
      simulation.shared(stage).mark.x *= -1
      const face = solve()
      assert.ok(face.eyeGaze.x * simulation.shared(stage).mark.x > 0)
      assert.deepEqual(face.pose, pose)
      assert.ok(performer.get(poseComponent)!.matrices.every(Number.isFinite))
    }
    intent.gaze.target = { socket: 'wrist' }
    assert.ok(solve().eyeGaze.y < 0)
    performer.destroy()
  }
})

test('the lid and iris turn with a tilted head and close together', () => {
  const skin = compose({ x: 1, y: 2, z: 3 }, { x: 0.5, y: 0.5, z: 0.5, w: 0.5 })
  const { face } = restFeet()
  face.pupil = 1
  face.eyeGaze.x = 0.3
  const [opening, disc] = paintedFace(skin, face, landmarks)
  for (const part of [opening!, disc!]) {
    const axes = compose({ x: 0, y: 0, z: 0 }, part.rotation3D)
    const across = transform(axes, { x: 1, y: 0, z: 0 }, 0)
    const normal = transform(axes, { x: 0, y: 1, z: 0 }, 0)
    assert.ok(Math.abs(across.y - 1) < 1e-6)
    assert.ok(Math.abs(normal.x - 1) < 1e-6)
  }
  assert.ok(disc!.position3D.y > opening!.position3D.y)
  face.lids = { left: 1, right: 1 }
  assert.ok(paintedFace(skin, face, landmarks).every((part) => part.color !== '#30251f'))
})
