import { expect, test } from 'bun:test'
import {
  animation2D,
  animationPlayback,
  trait,
  type SkeletonModifier,
  animation3D,
  clipMarker2D,
  clipMarker3D,
  clipPicture2D,
  createEngine,
  createSimulation,
  createRuleManager,
  group,
  gameTick,
  findSubject,
  playClip2D,
  hashState,
  normalize3D,
  hostOf,
  observe,
  playAnimation2D,
  playAnimation3D,
  position2D,
  restoreState,
  serialize,
  setAnimation2D,
  setAnimation3D,
  step,
  subjectName,
  ticksPerSecond,
  type ClipMarker,
  type Simulation,
} from '@automataframework/core'
import { module2D, sprite2D } from '@automataframework/2d'
import { blendWeights, module3D, plainLook, sprite3D } from '@automataframework/3d'
import {
  attachTo,
  jointWorld,
  playClip3D,
  stepFigures,
  type PoseLayer,
  clips as clipComponent,
  giveFigures,
  pose as poseComponent,
  readFigure,
  readGlb,
  spawnFigure,
} from '@automataframework/3d/scene'
import { snapshotOf } from '../packages/core/src/content-set/snapshot.ts'
import { bendyFigure } from '../packages/3d/tests/fixtures/figures/bendy.ts'
import { bendy, checked } from '../packages/3d/tests/lib/figure-fixture.ts'
import { glb } from '../packages/3d/tests/lib/glb.ts'
import { drawEntities3D } from '../packages/3d/src/module/module.ts'
import { fixtureRenderer } from '../packages/3d/tests/lib/renderer.ts'
import { commands3D } from '../packages/3d/src/draw/commands.ts'
import { createSequenceRunner } from '../packages/extensions/src/entries/sequences.ts'

const model = checked(readGlb('body.glb', glb(bendy())))
const figure = checked(readFigure(bendyFigure, { body: model }, { body: 'body.glb' }))
const marks = [
  ['last', ticksPerSecond - 1],
  ['zero', 0],
  ['b', 2],
  ['a', 2],
  ['one', 1],
] as const
const frames = [0, 1, 2, ticksPerSecond - 1].map((at) => ({
  id: 'frame-' + at,
  picture: 'picture-' + at,
  ticks: at === 2 ? ticksPerSecond - 3 : 1,
}))
const clip = {
  kind: 'clip2D',
  id: 'signal',
  format: 1,
  frames,
  loop: true,
  markers: marks.map(([id, at]) => ({ id, frame: 'frame-' + at, name: 'step', data: { at } })),
}
const wave = {
  kind: 'clip3D',
  format: 1,
  id: 'wave',
  source: { model: 'body', clip: 'Wave' },
  framesPerSecond: ticksPerSecond,
  loop: true,
  markers: marks.map(([id, frame]) => ({ id, frame, name: 'step', data: { at: frame } })),
}
function machine(deep: boolean) {
  const name = deep ? 'wave' : 'signal'
  return {
    format: 1,
    kind: deep ? 'animation3D' : 'animation2D',
    id: deep ? 'gesture' : 'flash',
    parameters: { go: 'trigger', rate: 'number' },
    layers: [
      {
        id: 'body',
        start: 'still',
        states: [
          { id: 'still', clip: name, speed: 0 },
          { id: 'moving', clip: name, speedFrom: 'rate' },
        ],
        transitions: [
          {
            id: 'go',
            from: '*',
            to: 'moving',
            when: [{ parameter: 'go', is: '==', value: true }],
            ...(deep && { blendTicks: 2 }),
          },
        ],
      },
    ],
  }
}
const flat = animation2D.schema.parse(machine(false))
const deep = animation3D.schema.parse(machine(true))
const files = [clip, wave, flat, deep]
const content = snapshotOf(files, Object.fromEntries(files.map((file) => [file.id, file])), 0)

async function run(fps: number, mode: 'stage' | 'world' | 'figure') {
  const seen: string[] = []
  function hear(simulation: Simulation, event: ClipMarker) {
    seen.push(gameTick(simulation) + ' ' + event.marker)
    expect(event.name).toBe('step')
    expect(event.data).toEqual({ at: marks.find(([id]) => id === event.marker)![1] })
  }
  const { plan } = await createEngine()
    .add(mode === 'stage' ? module2D() : module3D({ looks: [plainLook()] }))
    .observers(observe(clipMarker2D, hear), observe(clipMarker3D, hear))
    .build()
  using simulation = createSimulation(plan, content, { players: 1, seed: 2 })
  const host = hostOf(simulation.state)
  giveFigures(new Map([['bendy', figure]]), host)
  const actor =
    mode === 'figure'
      ? spawnFigure(simulation.entities, 'bendy')
      : mode === 'stage'
        ? simulation.spawn(sprite2D, position2D)
        : simulation.spawn(sprite3D({ picture: 'start', position3D: { x: 0, y: 0, z: 0 } }))
  if (mode === 'figure') {
    playAnimation3D(simulation, actor, 'gesture')
    setAnimation3D(simulation, actor, 'rate', ticksPerSecond / 2)
  } else {
    playAnimation2D(simulation, actor, 'flash')
    setAnimation2D(simulation, actor, 'rate', ticksPerSecond / 2)
  }
  actor.add(subjectName({ name: 'actor' }))
  if (!actor.has(position2D)) actor.add(position2D)
  const renderer = fixtureRenderer(host)
  const trace: number[] = []
  let drawn = 0
  for (let index = 0; index < 9; index++) {
    if (index === 1)
      plan.actions.get('animation')!.run(simulation, { who: 'actor', name: 'go', value: true }, { own: {} })
    if (index === 3) simulation.state.pace = { frozenTicks: 0, frozenUntil: 5 }
    step(simulation, [])
    const at = actor.get(clipComponent)?.layers[0]?.ticks
    if (mode === 'figure') {
      expect(actor.get(poseComponent)?.matrices.length).toBeGreaterThan(0)
      trace.push(at! % ticksPerSecond)
    } else trace.push(clipPicture2D(simulation, actor) === 'picture-0' ? 0 : ticksPerSecond / 2)
    while (drawn * ticksPerSecond < (index + 1) * fps) {
      if (mode === 'world') {
        drawEntities3D(simulation, renderer)
        const commands = renderer.shared(commands3D)
        expect(commands.pool[commands.count - 1]?.shape).toMatchObject({ picture: clipPicture2D(simulation, actor) })
      } else if (mode === 'stage') clipPicture2D(simulation, actor)
      else actor.get(poseComponent)
      drawn++
    }
  }
  return { trace, seen }
}
test('one state graph crosses the same markers on stage sprites, world sprites and joints at three draw rates', async () => {
  const expected = await run(30, 'stage')
  expect(expected.seen.slice(0, 7)).toEqual(['0 zero', '1 zero', '2 one', '2 a', '2 b', '3 last', '3 zero'])
  expect(expected.trace).toEqual([0, 0, 30, 30, 30, 0, 30, 0, 30])
  const modes = ['stage', 'world', 'figure'] as const
  const runs = await Promise.all([30, 60, 144].flatMap((fps) => modes.map((mode) => run(fps, mode))))
  for (const actual of runs) expect(actual).toEqual(expected)
})
test('skip sets the parameter, rollback repeats frame zero, and 2D rejects a blend', async () => {
  const invalid = machine(true)
  expect(animation2D.schema.safeParse({ ...invalid, kind: 'animation2D' }).success).toBe(false)
  const director = createSequenceRunner(createRuleManager(), [
    {
      id: 'intro',
      kind: 'sequence',
      format: 3,
      skippable: true,
      steps: [
        { id: 'wait', type: 'wait', ticks: 10 },
        { id: 'play', type: 'call', name: 'animation', params: { who: 'actor', name: 'go', value: true } },
      ],
    },
  ])
  const { plan } = await createEngine().add(module2D(), director).build()
  using simulation = createSimulation(plan, content, { players: 1, seed: 2 })
  const actor = simulation.spawn(sprite2D, position2D, subjectName({ name: 'actor' }))
  playAnimation2D(simulation, actor, 'flash')
  setAnimation2D(simulation, actor, 'rate', 1)
  step(simulation, [])
  director.start(simulation, 'intro')
  expect(director.skip(simulation, 'intro')).toBe(true)
  const saved = JSON.parse(JSON.stringify(serialize(simulation)))
  function play() {
    step(simulation, [])
    step(simulation, [])
    expect(clipPicture2D(simulation, simulation.query(sprite2D)[0]!)).toBe('picture-1')
    return hashState(simulation)
  }
  const hash = play()
  restoreState(saved, simulation)
  expect(play()).toBe(hash)
})

test('interrupting a fade keeps one outgoing pose and fires only the incoming markers', async () => {
  const heard: string[] = []
  const { plan } = await createEngine()
    .add(module3D({ looks: [plainLook()] }))
    .observers(observe(clipMarker3D, (_, event) => heard.push(event.marker)))
    .build()
  using simulation = createSimulation(plan, content, { players: 1, seed: 2 })
  giveFigures(new Map([['bendy', figure]]), hostOf(simulation.state))
  const actor = spawnFigure(simulation.entities, 'bendy')
  playAnimation3D(simulation, actor, 'gesture')
  setAnimation3D(simulation, actor, 'rate', 1)
  step(simulation, [])
  for (let count = 0; count < 5; count++) {
    setAnimation3D(simulation, actor, 'go', true)
    step(simulation, [])
    const layer = actor.get(clipComponent)!.layers[0]!
    expect(layer.previous?.weight).toBe(1)
    expect(layer.previous?.previous).toBeUndefined()
  }
  expect(hashState(simulation)).toBe('d13a4d2bcc2f7b27')
  expect(Bun.hash(JSON.stringify(actor.get(poseComponent)))).toBe(321796315453857869n)
  expect(heard).toEqual(Array(6).fill('zero'))
})

const line = {
  id: 'stride',
  x: 'rate',
  points: [
    { id: 'a', x: 0, clip: 'wave' },
    { id: 'b', x: 2, clip: 'slow' },
  ],
  sync: true,
}
const field = { ...line, y: 'turn', points: [...line.points, { id: 'c', x: 0, y: 2, clip: 'side' }] }
test('only the middle point of a three by three grid has a nonzero share at its centre', () => {
  const axis = [0, 1, 2]
  const points = axis.flatMap((x) => axis.map((y) => ({ id: x + '-' + y, x, y, clip: 'wave' })))
  const shares = blendWeights({ ...field, points }, 1, 1)
  for (const { id } of points) expect(shares[id]).toBe(id === '1-1' ? 1 : 0)
})

test('blend shares cover a line, a field and degenerate hulls', () => {
  expect(blendWeights(line, 0.5)).toEqual({ a: 0.75, b: 0.25 })
  expect(blendWeights(line, 4)).toEqual({ a: 0, b: 1 })
  expect(blendWeights(field, 0.5, 0.5)).toEqual({ a: 0.5, b: 0.25, c: 0.25 })
  expect(blendWeights(field, 2, 2)).toEqual({ a: 0, b: 0.5, c: 0.5 })
  expect(blendWeights(field, -1, 3)).toEqual({ a: 0, b: 0, c: 1 })
  const long = { ...line, points: [...line.points, { id: 'c', x: 4, clip: 'side' }] }
  expect(blendWeights(long, Number.MAX_VALUE)).toEqual({ a: 0, b: 0, c: 1 })
  expect(blendWeights(long, 3)).toEqual({ a: 0, b: 0.5, c: 0.5 })
  const diagonal = { ...field, points: [0, 1, 2, 2].map((x, index) => ({ id: String(index), clip: 'wave', x, y: x })) }
  expect(blendWeights(diagonal, 1, 2)).toEqual({ '0': 0, '1': 0.5, '2': 0.5, '3': 0 })
  const grid = {
    ...field,
    points: [...field.points, { id: 'd', x: 2, y: 2, clip: 'wave' }, { id: 'e', x: 1, y: 1, clip: 'wave' }],
  }
  expect(blendWeights(grid, 1, 1).e).toBe(1)
  for (const space of [line, field, grid, diagonal, { ...line, points: line.points.slice(0, 1) }]) {
    for (let x = -1; x <= 3; x += 0.25)
      for (let y = -1; y <= 3; y += 0.25) {
        const values = Object.values(blendWeights(space, x, y))
        expect(Math.min(...values)).toBeGreaterThanOrEqual(0)
        expect(values.reduce((a, b) => a + b)).toBeCloseTo(1, 14)
      }
  }
  expect(animation2D.schema.safeParse({ ...flat, blendSpaces: [line] }).success).toBe(false)
})

const position3D = trait('position3D', { x: 0, y: 0, z: 0 })
const reach = {
  id: 'left',
  type: 'twoBoneIK',
  root: 'spineLower',
  middle: 'upperArmLeft',
  tip: 'handLeft',
  target: { position3D: { x: -1, y: 1, z: 0 } },
  pole: { position3D: { x: 0, y: 1, z: 2 } },
} as const
const other = { ...reach, id: 'right', target: { position3D: { x: 1, y: 1, z: 0 } } }
async function runPose(modifiers: readonly SkeletonModifier[], mix = false, rate = 1, withSource = false) {
  const { plan } = await createEngine()
    .add(module3D({ looks: [plainLook()] }))
    .traits(position3D)
    .build()
  const file = animation3D.schema.parse({
    ...deep,
    modifiers,
    blendSpaces: [line],
    layers: [{ id: 'body', start: 'one', states: [{ id: 'one', clip: mix ? 'stride' : 'wave' }], transitions: [] }],
  })
  const slow = { ...wave, id: 'slow' }
  using simulation = createSimulation(plan, snapshotOf([wave, slow, file], { wave, slow, gesture: file }, 0), {
    players: 1,
    seed: 2,
  })
  const clips = new Map(figure.clips)
  clips.set('slow', {
    ...clips.get('wave')!,
    seconds: 2,
    tracks: [
      { joint: 0, path: 'position3D', times: new Float32Array([0]), values: new Float32Array([4, 0, 0]), step: true },
    ],
  })
  const sockets = [
    { id: 'goal', joint: 'hips', position3D: { x: 2, y: 2, z: 0 }, rotation3D: { x: 0, y: 0, z: 0, w: 1 } },
  ]
  const figures = new Map([['bendy', { ...figure, clips, sockets }]])
  if (withSource) {
    const source = { ...figure, id: 'keeper', model: 'guide', clips, sockets }
    figures.set(source.id, source)
  }
  giveFigures(figures, hostOf(simulation.state))
  if (withSource) {
    const guide = spawnFigure(simulation.entities, 'keeper', { position3D: { x: 10, y: 0, z: 0 } })
    playClip3D(simulation.entities, guide, 'slow')
    stepFigures(simulation.entities, () => [
      (local) => {
        local.rotations.splice(12, 4, 0, 0, 1, 0)
      },
    ])
  }
  simulation.spawn(subjectName({ name: 'goal' }), position3D(other.target.position3D))
  const actor = spawnFigure(simulation.entities, 'bendy')
  playAnimation3D(simulation, actor, 'gesture')
  setAnimation3D(simulation, actor, 'rate', rate)
  step(simulation, [])
  if (mix) step(simulation, [])
  const matrices = actor.get(poseComponent)!.matrices
  const hand = jointWorld(figure.rig, matrices, 'handLeft', new Float32Array(16))
  return {
    hash: hashState(simulation),
    pose: { matrices, hand: Array.from(hand.slice(12, 15)), samples: actor.get(clipComponent)!.layers[0]!.samples },
  }
}
async function pose(...args: Parameters<typeof runPose>) {
  return (await runPose(...args)).pose
}
test('synchronized samples share phase across unequal clip lengths', async () => {
  const { samples, matrices } = await pose([], true)
  expect(jointWorld(figure.rig, matrices, 'hips', new Float32Array(16))[12]).toBeCloseTo(2)
  expect(samples?.map(({ ticks, speed, weight }) => [ticks * speed, weight])).toEqual([
    [1, 0.5],
    [2, 0.5],
  ])
})
test('two-bone corrections reach positions, subjects and sockets in file order', async () => {
  const left = await pose([other, reach]),
    right = await pose([reach, other])
  expect(left.matrices).not.toEqual(right.matrices)
  for (const [actual, x] of [
    [left, -1],
    [right, 1],
    [await pose([{ ...reach, target: { subject: 'goal' } }]), 1],
    [await pose([{ ...reach, target: { socket: 'goal' } }]), 1],
  ] as const) {
    actual.hand.forEach((value, index) => expect(value).toBeCloseTo([x, 1, 0][index]!, 4))
  }
  const rest = await pose([])
  expect(await pose([{ ...reach, weight: 'rate' }], false, 0)).toEqual(rest)
  expect(await pose([{ id: 'later', type: 'retarget', from: 'keeper' }])).toEqual(rest)
})

test('an animation file limits aim once after the clip and ignores deferred modifiers', async () => {
  const aim = { id: 'point', type: 'aim', joint: 'head', maxDegrees: 30, target: { subject: 'goal' } } as const
  const { matrices } = await pose([aim])
  const head = jointWorld(figure.rig, matrices, 'head', new Float32Array(16))
  const forward = normalize3D({ x: head[8]!, y: head[9]!, z: head[10]! })
  expect(forward.z).toBeCloseTo(Math.sqrt(3) / 2, 5)
  expect(
    (
      await pose([
        aim,
        { id: 'later', type: 'physicalBone', joints: ['head'], blend: 1 },
        { id: 'spring', type: 'springBone', joints: ['head'], stiffness: 1, damping: 1 },
      ])
    ).matrices,
  ).toEqual(matrices)
})

test('A-28a replays the two-bone animation with its original state and matrix hashes', async () => {
  const result = await runPose([reach])
  expect(result.hash).toBe('16d969be64c9d6a7')
  expect(Bun.hash(JSON.stringify(result.pose.matrices))).toBe(17488026233076221690n)
})

test('retarget blends a live figure by id or model and replays to its recorded hash', async () => {
  const follow = { type: 'retarget', id: 'follow', from: 'keeper', weight: 'rate' } as const
  const replay = (weight: number, from = 'keeper') => runPose([{ ...follow, from }], false, weight, true)
  const full = await replay(1)
  const half = await replay(0.5, 'guide')
  const start = await replay(0)
  expect(full.pose.hand[0]).toBeCloseTo(4.5)
  expect(half.pose.hand[0]).toBeCloseTo(1.5)
  expect(start.pose).toEqual(await pose([]))
  expect((await replay(1)).hash).toBe(full.hash)
  expect(full.hash).toBe('fd18cbb022baf857')
})

async function trackRun(spatial: boolean, fps: number) {
  const { plan } = await createEngine()
    .add(spatial ? module3D({ looks: [plainLook()] }) : module2D())
    .build()
  const track = {
    id: 'move',
    target: { trait: 'position2D', field: 'x' },
    keys: [
      { id: 'start', at: 0, value: 0, ease: 'inQuad' },
      { id: 'hold', at: 2, value: 4, ease: 'step' },
      { id: 'end', at: 4, value: 8 },
    ],
  }
  const source = { ...(spatial ? wave : clip), propertyTracks: [track], framesPerSecond: ticksPerSecond / 2 }
  const file = spatial ? deep : flat
  using simulation = createSimulation(plan, snapshotOf([source, file], { [source.id]: source, [file.id]: file }, 0), {
    players: 1,
    seed: 2,
  })
  giveFigures(new Map([['bendy', figure]]), hostOf(simulation.state))
  const actor = spatial ? spawnFigure(simulation.entities, 'bendy') : simulation.spawn(sprite2D)
  actor.add(position2D)
  const play = spatial ? playAnimation3D : playAnimation2D
  play(simulation, actor, file.id)
  const set = spatial ? setAnimation3D : setAnimation2D
  set(simulation, actor, 'rate', spatial ? 2 : 1)
  set(simulation, actor, 'go', true)
  const saved = JSON.parse(JSON.stringify(serialize(simulation)))
  const trace: number[] = []
  let drawn = 0
  for (let i = 0; i < 5; i++) {
    step(simulation, [])
    trace.push(actor.get(position2D)!.x)
    while (drawn * ticksPerSecond < (i + 1) * fps) {
      if (spatial) actor.get(poseComponent)
      else clipPicture2D(simulation, actor)
      drawn++
    }
  }
  const cursor = actor.get(animationPlayback)!.layers[0]!
  cursor.at = 0
  step(simulation, [])
  expect(actor.get(position2D)!.x).toBe(1)
  restoreState(saved, simulation)
  for (const expected of trace) {
    step(simulation, [])
    expect(simulation.query(position2D)[0]!.get(position2D)!.x).toBe(expected)
  }
  return trace
}
test('frame and tick tracks agree after a seek and rollback at three draw rates', async () => {
  const traces = await Promise.all([30, 60, 144].flatMap((fps) => [trackRun(true, fps), trackRun(false, fps)]))
  for (const trace of traces) expect(trace).toEqual([0, 1, 4, 4, 8])
})

test('a sprite track changes only its named scene field and restores it on rollback', async () => {
  const scene = { kind: 'scene2D', id: 'yard', objects: [{ id: 'lamp', position2D: { x: 2, y: 7 } }] }
  const signal = {
    ...clip,
    propertyTracks: [
      {
        id: 'slide',
        target: { object: 'lamp', field: 'position2D.x' },
        keys: [
          { id: 'a', at: 0, value: 1 },
          { id: 'b', at: 2, value: 5 },
        ],
      },
    ],
  }
  const { plan } = await createEngine()
    .add(module2D({ scene: 'yard' }))
    .build()
  using simulation = createSimulation(plan, snapshotOf([scene, signal], { yard: scene, signal }, 0), {
    players: 1,
    seed: 2,
  })
  playClip2D(simulation, simulation.spawn(sprite2D), 'signal')
  step(simulation, [])
  const saved = JSON.parse(JSON.stringify(serialize(simulation)))
  step(simulation, [])
  expect(findSubject(simulation, 'lamp')?.place).toEqual({ x: 3, y: 7 })
  restoreState(saved, simulation)
  expect(findSubject(simulation, 'lamp')?.place).toEqual({ x: 1, y: 7 })
  expect(scene.objects[0]!.position2D.x).toBe(2)
})

test('a direct figure clip samples a seek from its layer position', async () => {
  const { plan } = await createEngine()
    .add(module3D({ looks: [plainLook()] }))
    .build()
  const track = {
    id: 'move',
    target: { trait: 'position2D', field: 'x' },
    keys: [
      { id: 'a', at: 0, value: 0 },
      { id: 'b', at: 10, value: 10 },
    ],
  }
  const source = { ...wave, propertyTracks: [track] }
  using simulation = createSimulation(plan, snapshotOf([source], { wave: source }, 0), { players: 1, seed: 2 })
  giveFigures(new Map([['bendy', figure]]), hostOf(simulation.state))
  const actor = spawnFigure(simulation.entities, 'bendy')
  actor.add(position2D)
  playClip3D(simulation.entities, actor, 'wave', { ticks: 4, speed: 2 })
  step(simulation, [])
  expect(actor.get(position2D)!.x).toBe(8)
  actor.get(clipComponent)!.layers[0]!.ticks = 1
  step(simulation, [])
  expect(actor.get(position2D)!.x).toBe(2)
})

function finishing(id: string, speed: number) {
  return [
    {
      id: 'body',
      start: 'once',
      states: [
        { id: 'once', clip: id, speed },
        { id: 'next', clip: id, speed: 0 },
      ],
      transitions: [{ id: 'finish', from: 'once', to: 'next', when: [], afterEnd: true }],
    },
  ]
}

test('a fast 2D state finishes its markers before the next frame zero', async () => {
  const quick = {
    ...clip,
    frames: frames.slice(0, 3).map(({ id, picture }) => ({ id, picture, ticks: 1 })),
    markers: [2, 0, 1].map((at) => ({ id: 'm' + at, frame: 'frame-' + at, name: 'step' })),
  }
  const animation = animation2D.schema.parse({ ...flat, layers: finishing(quick.id, 3) })
  const seen: string[] = []
  const { plan } = await createEngine()
    .add(module2D())
    .observers(observe(clipMarker2D, (_, event) => seen.push(event.marker)))
    .build()
  using simulation = createSimulation(plan, snapshotOf([quick, animation], { signal: quick, flash: animation }, 0), {
    players: 1,
    seed: 2,
  })
  playAnimation2D(simulation, simulation.spawn(sprite2D, position2D), 'flash')
  step(simulation, [])
  step(simulation, [])
  expect(seen).toEqual(['m0', 'm1', 'm2', 'm0'])
})

test('a 3D state emits the final frame in id order before the next frame zero', async () => {
  const last = {
    ...wave,
    markers: ['z', 'a', 'zero'].map((id) => ({ id, frame: id === 'zero' ? 0 : ticksPerSecond, name: 'step' })),
  }
  const animation = animation3D.schema.parse({ ...deep, layers: finishing(last.id, ticksPerSecond) })
  const seen: string[] = []
  const { plan } = await createEngine()
    .add(module3D({ looks: [plainLook()] }))
    .observers(observe(clipMarker3D, (_, event) => seen.push(event.marker)))
    .build()
  using simulation = createSimulation(plan, snapshotOf([last, animation], { wave: last, gesture: animation }, 0), {
    players: 1,
    seed: 2,
  })
  giveFigures(new Map([['bendy', figure]]), hostOf(simulation.state))
  playAnimation3D(simulation, spawnFigure(simulation.entities, 'bendy'), 'gesture')
  step(simulation, [])
  step(simulation, [])
  expect(seen).toEqual(['zero', 'a', 'z', 'zero'])
})

test('direct playback matches the GLB clip on this model before another model', async () => {
  const otherModel = { ...wave, id: 'other', source: { model: 'other', clip: 'Wave' } }
  const seen: string[] = []
  const { plan } = await createEngine()
    .add(module3D({ looks: [plainLook()] }))
    .observers(observe(clipMarker3D, (_, event) => seen.push(event.clip + ' ' + event.marker)))
    .build()
  using simulation = createSimulation(plan, snapshotOf([otherModel, wave], { other: otherModel, wave }, 0), {
    players: 1,
    seed: 2,
  })
  const { clips: _aliases, ...raw } = bendyFigure
  giveFigures(
    new Map([['bendy', checked(readFigure(raw, { body: model }, { body: 'body.glb' }))]]),
    hostOf(simulation.state),
  )
  const actor = spawnFigure(simulation.entities, 'bendy')
  playClip3D(simulation.entities, actor, 'Wave')
  step(simulation, [])
  step(simulation, [])
  expect(seen).toEqual(['wave zero', 'wave one'])
})

test('the walk and the current clip reach the joint and its socket together', async () => {
  const socket = {
    id: 'belt',
    joint: figure.rig.joints[0]!.name,
    position3D: { x: 0, y: 0, z: 0 },
    rotation3D: { x: 0, y: 0, z: 0, w: 1 },
  }
  const seen: string[] = []
  const walkLayer: PoseLayer = ({ positions }) => {
    positions[0] = 4
    seen.push('walk')
  }
  const { plan } = await createEngine()
    .add(module3D({ looks: [plainLook()] }))
    .systems({
      onTick: [
        group('walk', [(simulation: Simulation) => stepFigures(simulation.entities, () => [walkLayer])], {
          phase: 'update',
        }),
      ],
    })
    .observers(observe(clipMarker3D, (_, event) => seen.push(event.marker)))
    .build()
  using simulation = createSimulation(plan, content, { players: 1, seed: 2 })
  giveFigures(new Map([['bendy', { ...figure, sockets: [socket] }]]), hostOf(simulation.state))
  const actor = spawnFigure(simulation.entities, 'bendy')
  const item = simulation.spawn(subjectName({ name: 'pouch' }))
  attachTo(simulation, item, actor, 'belt')
  playAnimation3D(simulation, actor, 'gesture')
  setAnimation3D(simulation, actor, 'rate', ticksPerSecond / 4)
  setAnimation3D(simulation, actor, 'go', true)
  for (let tick = 0; tick < 3; tick++) step(simulation, [])
  const joint = jointWorld(figure.rig, actor.get(poseComponent)!.matrices, socket.joint, new Float32Array(16))
  expect(joint[12]).toBeCloseTo(4)
  expect(joint[5]).toBeCloseTo(0.5625)
  expect(item.get(poseComponent)!.root).toEqual(Array.from(joint))
  expect(seen).toEqual(['walk', 'zero', 'walk', 'one', 'a', 'b', 'walk'])
})

test.each([0, 3])('a fading clip keeps its outgoing speed of %i', async (speed) => {
  const { plan } = await createEngine()
    .add(module3D({ looks: [plainLook()] }))
    .build()
  using simulation = createSimulation(plan, content, { players: 1, seed: 2 })
  giveFigures(new Map([['bendy', figure]]), hostOf(simulation.state))
  const actor = spawnFigure(simulation.entities, 'bendy')
  playAnimation3D(simulation, actor, 'gesture')
  setAnimation3D(simulation, actor, 'rate', speed)
  setAnimation3D(simulation, actor, 'go', true)
  step(simulation, [])
  setAnimation3D(simulation, actor, 'go', true)
  setAnimation3D(simulation, actor, 'rate', 1)
  step(simulation, [])
  step(simulation, [])
  expect(actor.get(clipComponent)!.layers[0]!.previous?.ticks).toBe(speed)
})

const walk: PoseLayer = ({ positions }) => {
  positions[0] = 0.25
}

test('a walk composes with blend corrections before tracks and final markers arrive in late', async () => {
  const seen: string[] = []
  const { plan } = await createEngine()
    .add(module3D({ looks: [plainLook()] }))
    .systems({
      onTick: [
        group(
          'walk',
          [
            (simulation: Simulation) => {
              stepFigures(simulation.entities, () => [walk])
              seen.push('walk ' + simulation.query(position2D)[0]!.get(position2D)!.x)
            },
          ],
          { phase: 'update' },
        ),
      ],
    })
    .observers(observe(clipMarker3D, (_, event) => seen.push(event.marker)))
    .build()
  const source = {
    ...wave,
    markers: [
      { id: 'end', frame: ticksPerSecond, name: 'step' },
      { id: 'start', frame: 0, name: 'step' },
    ],
    propertyTracks: [{ id: 'step', target: { trait: 'position2D', field: 'x' }, keys: [{ id: 'a', at: 0, value: 3 }] }],
  }
  const animation = animation3D.schema.parse({
    ...deep,
    layers: finishing('stride', ticksPerSecond),
    blendSpaces: [line],
    modifiers: [reach],
  })
  const slow = { ...wave, id: 'slow' }
  const snapshot = snapshotOf([source, slow, animation], { wave: source, slow, gesture: animation }, 0)
  using simulation = createSimulation(plan, snapshot, { players: 1, seed: 2 })
  const clips = new Map(figure.clips)
  clips.set('slow', clips.get('wave')!)
  giveFigures(new Map([['bendy', { ...figure, clips }]]), hostOf(simulation.state))
  const actor = spawnFigure(simulation.entities, 'bendy')
  actor.add(position2D)
  playAnimation3D(simulation, actor, 'gesture')
  step(simulation, [])
  step(simulation, [])
  const { matrices } = actor.get(poseComponent)!
  expect(jointWorld(figure.rig, matrices, 'hips', new Float32Array(16))[12]).toBeCloseTo(0.25)
  expect(jointWorld(figure.rig, matrices, 'handLeft', new Float32Array(16))[12]).toBeCloseTo(-1, 4)
  expect(seen).toEqual(['walk 0', 'start', 'walk 3', 'end', 'start'])
})
