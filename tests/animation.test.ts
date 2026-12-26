import { expect, test } from 'bun:test'
import {
  animation2D,
  animation3D,
  clipMarker2D,
  clipMarker3D,
  clipPicture2D,
  createEngine,
  createSimulation,
  createRuleManager,
  gameTick,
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
import { module3D, plainLook3D, sprite3D } from '@automataframework/3d'
import { clips3D, giveFigures3D, pose3D, readFigure3D, readGlb3D, spawnFigure3D } from '@automataframework/3d/scene'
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
  expect(heard).toEqual(Array(6).fill('zero'))
})
