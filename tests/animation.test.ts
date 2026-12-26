import { expect, test } from 'bun:test'
import {
  animation2D,
  animationPlayback,
  trait,
  type SkeletonModifier3D,
  animation3D,
  clipMarker2D,
  clipMarker3D,
  clipPicture2D,
  createEngine,
  createSimulation,
  createRuleManager,
  gameTick,
  findSubject,
  playClip2D,
  hashState,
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
import { blendWeights3D, module3D, plainLook3D, sprite3D } from '@automataframework/3d'
import {
  jointWorld3D,
  playClip3D,
  clips3D,
  giveFigures3D,
  pose3D,
  readFigure3D,
  readGlb3D,
  spawnFigure3D,
} from '@automataframework/3d/scene'
import { snapshotOf } from '../packages/core/src/content-set/snapshot.ts'
import { bendyFigure } from '../packages/3d/tests/fixtures/figures/bendy.ts'
import { bendy, checked } from '../packages/3d/tests/lib/figure-fixture.ts'
import { glb } from '../packages/3d/tests/lib/glb.ts'
import { drawEntities3D } from '../packages/3d/src/module/module.ts'
import { fixtureRenderer } from '../packages/3d/tests/lib/renderer.ts'
import { commands3D } from '../packages/3d/src/draw/commands.ts'
import { createSequenceRunner } from '../packages/extensions/src/entries/sequences.ts'

const model = checked(readGlb3D('body.glb', glb(bendy())))
const figure = checked(readFigure3D(bendyFigure, { body: model }, { body: 'body.glb' }))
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
    .add(mode === 'stage' ? module2D() : module3D({ looks: [plainLook3D()] }))
    .observers(observe(clipMarker2D, hear), observe(clipMarker3D, hear))
    .build()
  using simulation = createSimulation(plan, content, { players: 1, seed: 2 })
  const host = hostOf(simulation.state)
  giveFigures3D(new Map([['bendy', figure]]), host)
  const actor =
    mode === 'figure'
      ? spawnFigure3D(simulation.entities, 'bendy')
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
    const at = actor.get(clips3D)?.layers[0]?.ticks
    if (mode === 'figure') {
      expect(actor.get(pose3D)?.matrices.length).toBeGreaterThan(0)
      trace.push(at! % ticksPerSecond)
    } else trace.push(clipPicture2D(simulation, actor) === 'picture-0' ? 0 : ticksPerSecond / 2)
    while (drawn * ticksPerSecond < (index + 1) * fps) {
      if (mode === 'world') {
        drawEntities3D(simulation, renderer)
        const commands = renderer.shared(commands3D)
        expect(commands.pool[commands.count - 1]?.shape).toMatchObject({ picture: clipPicture2D(simulation, actor) })
      } else if (mode === 'stage') clipPicture2D(simulation, actor)
      else actor.get(pose3D)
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
    .add(module3D({ looks: [plainLook3D()] }))
    .observers(observe(clipMarker3D, (_, event) => heard.push(event.marker)))
    .build()
  using simulation = createSimulation(plan, content, { players: 1, seed: 2 })
  giveFigures3D(new Map([['bendy', figure]]), hostOf(simulation.state))
  const actor = spawnFigure3D(simulation.entities, 'bendy')
  playAnimation3D(simulation, actor, 'gesture')
  setAnimation3D(simulation, actor, 'rate', 1)
  step(simulation, [])
  for (let count = 0; count < 5; count++) {
    setAnimation3D(simulation, actor, 'go', true)
    step(simulation, [])
    const layer = actor.get(clips3D)!.layers[0]!
    expect(layer.previous?.weight).toBe(1)
    expect(layer.previous?.previous).toBeUndefined()
  }
  expect(hashState(simulation)).toBe('d13a4d2bcc2f7b27')
  expect(Bun.hash(JSON.stringify(actor.get(pose3D)))).toBe(321796315453857869n)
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
test('blend shares cover a line, a field and degenerate hulls', () => {
  expect(blendWeights3D(line, 0.5)).toEqual({ a: 0.75, b: 0.25 })
  expect(blendWeights3D(line, 4)).toEqual({ a: 0, b: 1 })
  expect(blendWeights3D(field, 0.5, 0.5)).toEqual({ a: 0.5, b: 0.25, c: 0.25 })
  expect(blendWeights3D(field, 2, 2)).toEqual({ a: 0, b: 0.5, c: 0.5 })
  expect(blendWeights3D(field, -1, 3)).toEqual({ a: 0, b: 0, c: 1 })
  const long = { ...line, points: [...line.points, { id: 'c', x: 4, clip: 'side' }] }
  expect(blendWeights3D(long, Number.MAX_VALUE)).toEqual({ a: 0, b: 0, c: 1 })
  expect(blendWeights3D(long, 3)).toEqual({ a: 0, b: 0.5, c: 0.5 })
  const diagonal = { ...field, points: [0, 1, 2, 2].map((x, index) => ({ id: String(index), clip: 'wave', x, y: x })) }
  expect(blendWeights3D(diagonal, 1, 2)).toEqual({ '0': 0, '1': 0.5, '2': 0.5, '3': 0 })
  const grid = {
    ...field,
    points: [...field.points, { id: 'd', x: 2, y: 2, clip: 'wave' }, { id: 'e', x: 1, y: 1, clip: 'wave' }],
  }
  expect(blendWeights3D(grid, 1, 1).e).toBe(1)
  for (const space of [line, field, grid, diagonal, { ...line, points: line.points.slice(0, 1) }]) {
    for (let x = -1; x <= 3; x += 0.25)
      for (let y = -1; y <= 3; y += 0.25) {
        const values = Object.values(blendWeights3D(space, x, y))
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
async function pose(modifiers: readonly SkeletonModifier3D[], mix = false, rate = 1) {
  const { plan } = await createEngine()
    .add(module3D({ looks: [plainLook3D()] }))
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
  giveFigures3D(new Map([['bendy', { ...figure, clips, sockets }]]), hostOf(simulation.state))
  simulation.spawn(subjectName({ name: 'goal' }), position3D(other.target.position3D))
  const actor = spawnFigure3D(simulation.entities, 'bendy')
  playAnimation3D(simulation, actor, 'gesture')
  setAnimation3D(simulation, actor, 'rate', rate)
  step(simulation, [])
  if (mix) step(simulation, [])
  const matrices = actor.get(pose3D)!.matrices
  const hand = jointWorld3D(figure.rig, matrices, 'handLeft', new Float32Array(16))
  return { matrices, hand: Array.from(hand.slice(12, 15)), samples: actor.get(clips3D)!.layers[0]!.samples }
}
test('synchronized samples share phase across unequal clip lengths', async () => {
  const { samples, matrices } = await pose([], true)
  expect(jointWorld3D(figure.rig, matrices, 'hips', new Float32Array(16))[12]).toBeCloseTo(2)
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
  expect(await pose([{ id: 'later', type: 'aim', joint: 'head', target: reach.target }])).toEqual(rest)
})

async function trackRun(spatial: boolean, fps: number) {
  const { plan } = await createEngine()
    .add(spatial ? module3D({ looks: [plainLook3D()] }) : module2D())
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
  giveFigures3D(new Map([['bendy', figure]]), hostOf(simulation.state))
  const actor = spatial ? spawnFigure3D(simulation.entities, 'bendy') : simulation.spawn(sprite2D)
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
      if (spatial) actor.get(pose3D)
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
    .add(module3D({ looks: [plainLook3D()] }))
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
  giveFigures3D(new Map([['bendy', figure]]), hostOf(simulation.state))
  const actor = spawnFigure3D(simulation.entities, 'bendy')
  actor.add(position2D)
  playClip3D(simulation.entities, actor, 'wave', { ticks: 4, speed: 2 })
  step(simulation, [])
  expect(actor.get(position2D)!.x).toBe(8)
  actor.get(clips3D)!.layers[0]!.ticks = 1
  step(simulation, [])
  expect(actor.get(position2D)!.x).toBe(2)
})
