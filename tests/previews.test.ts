import { expect, test } from 'bun:test'
import {
  animationPlayback,
  clipPictures2D,
  connectRemote,
  createEngine,
  createFeel,
  createSimulation,
  developModule,
  drawFrame,
  feelTarget,
  hashState,
  hostOf,
  memoryPorts,
  openRenderer,
  playAnimation2D,
  position2D,
  rendererHost,
  serveRemote,
  setSoundOcclusion,
  step,
  subjectName,
  takeFeedback,
  takeSounds,
  stepClips2D,
} from '@automataframework/core'
import { hears } from '@automataframework/worlds'
import { previewPage } from '@automataframework/core/browser'
import {
  clips,
  giveFigures,
  pose as poseComponent,
  readFigure,
  readGlb,
  rig,
  spawnFigure,
} from '@automataframework/3d/scene'
import { enablePoses, previewPose } from '../packages/3d/src/figure-draw/preview.ts'
import { bendyFigure } from '../packages/3d/tests/fixtures/figures/bendy.ts'
import { bendy, checked } from '../packages/3d/tests/lib/figure-fixture.ts'
import { glb } from '../packages/3d/tests/lib/glb.ts'
import { snapshotOf } from '../packages/core/src/content-set/snapshot.ts'

const session = { origin: 'http://localhost', token: 'test' }
const machine = {
  id: 'walk',
  kind: 'animation2D',
  parameters: { moving: 'boolean' },
  layers: [
    {
      start: 'idle',
      states: [
        { id: 'idle', clip: 'still' },
        { id: 'run', clip: 'stride' },
      ],
      transitions: [{ from: 'idle', to: 'run', when: [{ parameter: 'moving', is: '==', value: true }] }],
    },
  ],
}
function clip(id: string) {
  return {
    id,
    kind: 'clip2D',
    loop: true,
    markers: [],
    frames: [
      { picture: id, ticks: 2 },
      { picture: id + '-two', ticks: 3 },
    ],
  }
}
const files = [machine, clip('still'), clip('stride')]
const content = snapshotOf(files, Object.fromEntries(files.map((item) => [item.id, item])), 0)
test('A-30c disconnect restores the stage pose, feel row and access without simulation events', async () => {
  const feel = createFeel({
    format: 1,
    id: 'feel',
    kind: 'feel',
    entries: [
      { id: 'strong', event: 'hit', fromStrength: 0.8, flash: { strength: 1 } },
      {
        id: 'soft',
        event: 'hit',
        scaleByStrength: true,
        flash: { strength: 0.8 },
        camera: { trauma: 0.6 },
        hitstopTicks: 4,
        squash: { amount: 0.5, ticks: 10 },
      },
    ],
  })
  const { plan } = await createEngine().add(feel, developModule()).build()
  using simulation = createSimulation(plan, content, { players: 1, seed: 21 })
  const entity = simulation.spawn(subjectName({ name: 'player' }), position2D)
  playAnimation2D(simulation, entity, 'walk')
  stepClips2D(simulation)
  const read = () => structuredClone(entity.get(animationPlayback))
  const pose = read()
  using renderer = await openRenderer(plan, { parent: {} as HTMLElement, now: () => 1000 })
  drawFrame(simulation, renderer)
  const page = previewPage(rendererHost(renderer))
  let trauma = 0,
    motion = 0
  page.feel = (moment) => {
    trauma = moment.trauma
    return () => {
      trauma = 0
    }
  }
  page.access = (settings) => {
    motion = settings.motion!
    return () => {
      motion = 0
    }
  }
  const [tool, server] = memoryPorts(session)
  serveRemote(renderer, server)
  const client = connectRemote(tool)
  const { call } = client
  const hash = hashState(simulation)
  await call('access.preview', { motion: 2 })
  await call('feel.preview', { event: 'hit', strength: 0.5 })
  await call('animation.preview', { entity, parameters: { moving: true }, frame: 1 })
  drawFrame(simulation, renderer)
  expect(clipPictures2D(simulation, entity, '', renderer)).toEqual(['stride-two'])
  expect(clipPictures2D(simulation, entity, '')).toEqual(['still'])
  expect(read()).toEqual(pose)
  expect(trauma).toBe(0.3)
  expect(motion).toBe(2)
  expect(feelTarget(renderer, entity)).toMatchObject({ squash: 0.5, flash: 0.4 })
  expect(takeFeedback(simulation)).toEqual([])
  expect(takeSounds(simulation)).toEqual([])
  expect(hashState(simulation)).toBe(hash)
  await call('animation.preview', { entity, clip: 'still', frame: 1 })
  expect(clipPictures2D(simulation, entity, '', renderer)).toEqual(['still-two'])
  client.close()
  drawFrame(simulation, renderer)
  expect(clipPictures2D(simulation, entity, '', renderer)).toEqual(['still'])
  expect(feelTarget(renderer, entity)).toBeUndefined()
  expect([trauma, motion]).toEqual([0, 0])
  expect(hashState(simulation)).toBe(hash)
})
test('A-30c a figure samples a clip into separate joint matrices until disconnect', async () => {
  const model = checked(readGlb('body.glb', glb(bendy())))
  const figure = checked(readFigure(bendyFigure, { body: model }, { body: 'body.glb' }))
  const { plan, content: empty } = await createEngine().add(developModule()).traits(rig, poseComponent, clips).build()
  using simulation = createSimulation(plan, empty, { players: 1, seed: 22 })
  giveFigures(new Map([['bendy', figure]]), hostOf(simulation.state))
  const entity = spawnFigure(simulation.entities, 'bendy')
  using renderer = await openRenderer(plan, { parent: {} as HTMLElement })
  enablePoses(renderer)
  drawFrame(simulation, renderer)
  const before = hashState(simulation)
  const [tool, server] = memoryPorts(session)
  serveRemote(renderer, server)
  const client = connectRemote(tool)
  await client.call('animation.preview', { figure: 'bendy', clip: 'wave', frame: 0 })
  const first = previewPose(renderer, 'bendy', entity)!.matrices
  await client.call('animation.preview', { entity, clip: 'wave', frame: 30 })
  expect(previewPose(renderer, 'bendy', entity)!.matrices).not.toEqual(first)
  expect(entity.get(poseComponent)!.matrices).toEqual([])
  expect(hashState(simulation)).toBe(before)
  client.close()
  expect(previewPose(renderer, 'bendy', entity)).toBeUndefined()
})

test('simulation hearing uses the sight query even when presentation blocks all sound', async () => {
  const ear = { x: 0, y: 0, z: 0 }
  const sound = { x: 3, y: 0, z: 0 }
  const query = { sight: () => null }
  const results: boolean[] = []
  const engine = createEngine().systems({
    onTick: [
      () => {
        results.push(hears(query, ear, sound, 4), hears(query, ear, sound, 2))
      },
    ],
  })
  const built = await engine.build()
  using simulation = createSimulation(built.plan, built.content, { players: 1, seed: 1 })
  step(simulation, [])
  let calls = 0
  setSoundOcclusion(engine, () => {
    calls++
    return 0
  })
  step(simulation, [])
  expect(results).toEqual([true, false, true, false])
  expect(calls).toBe(0)
})
