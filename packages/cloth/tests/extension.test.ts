import { expect, test } from 'bun:test'
import { join } from 'node:path'
import { mkdirSync, mkdtempDisposableSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import {
  developModule,
  hostOf,
  rendererHost,
  createEngine,
  createSimulation,
  drawFrame,
  hashState,
  openRenderer,
  projectKinds,
  step,
  type Manifest,
  type ReferenceGraph,
} from '@automataframework/core'
import { debugSession } from '../../core/src/develop/module.ts'
import { pose as objectPose } from '@automataframework/3d/scene'
import { sceneColliders } from '../src/colliders.ts'
import { outfit } from '../../characters/src/author.ts'
import { forTarget } from '../../tools/src/extensions/target.ts'
import { inspectorProblems } from '../../tools/src/extension-checks/inspector.ts'
import { monitorProblems } from '../../tools/src/extension-checks/monitors.ts'
import { extensionKind } from '../../tools/src/extensions/manifest.ts'
import { beginDeformation } from '../../3d/src/figure-draw/deform/deformers.ts'
import { stepSecondary } from '../../3d/src/figure-draw/deform/secondary.ts'
import { secondaryRows } from '../../3d/src/draw/figure.ts'
import { bindCloth } from '../../3d/src/figure-draw/cloth/binding.ts'
import { boneRows, type Geometry, module3D, plainLook } from '@automataframework/3d'
import { crate, glb } from '../../3d/tests/lib/glb.ts'
import { pose, rig } from '../../3d/tests/features/figure-live/parts.ts'
import { figure, skirt } from './panels.ts'
import module, { cloth, clothCollider, clothSheet } from '../src/index.ts'
import tools from '../tools.ts'
import description from '../extension.json' with { type: 'json' }

const key = '@automataframework/cloth'
const cwd = join(import.meta.dir, '../../examples-3d')
const on = new Map([[key, extensionKind.schema.parse(description)]])

test('inspector and monitors resolve the installed cloth extension and list a baked chain', async () => {
  const sink: string[] = []
  const command = tools.commands[0]!
  expect(
    inspectorProblems(
      {
        cwd,
        env: {},
        say: () => {},
        command: (name) => (name === command.name ? async () => ({ ok: true, value: null }) : undefined),
      },
      on,
      projectKinds({ outfit3D: outfit }),
    ),
  ).toEqual([])
  expect(monitorProblems(cwd, on, [], [module])).toEqual([])
  expect<unknown>(module.monitors).toEqual(description.monitors)
  expect(module.presentationFlags).toEqual(description.flags)
  using game = mkdtempDisposableSync(join(tmpdir(), 'cloth-'))
  const folder = game.path
  const save = (path: string, data: unknown) => writeFileSync(join(folder, 'public', path), JSON.stringify(data))
  mkdirSync(join(folder, 'public/built'), { recursive: true })
  save('coat.json', { kind: 'outfit3D', id: 'coat' })
  save('automata.json', { content: [{ kind: 'appearance3D', id: 'guide', path: 'guide.json' }] })
  save('guide.json', { outfit: 'coat' })
  const model = crate(true)
  Object.assign(model.source, {
    extras: {
      automataCloth: [
        { kind: 'flexion' },
        { kind: 'spring', pinned: true, parent: -1, region: 'soft' },
        { kind: 'spring', pinned: false, parent: 1, region: 'hem' },
      ],
    },
  })
  writeFileSync(join(folder, 'public/built/guide.glb'), glb(model))
  const result = await command.run(command.input.parse({ key: 'coat.json', path: [] }), {
    folder,
    say: (line) => sink.push(line),
  })
  expect(result.data).toEqual([{ appearance: 'guide', region: 'hem', chain: [1, 2] }])
  expect(sink).toHaveLength(1)
})
test('extensionTargets strips cloth, rejects component references and honors refuse', () => {
  const graph: ReferenceGraph = { format: 1, nodes: [], edges: [], code: [] }
  const manifest = {
    extensions: [key],
    assets: [],
    content: [],
    extensionTargets: { web: { cloth: 'strip' }, mobile: { cloth: 'refuse' } },
  } as unknown as Manifest
  const target = (name: string, files = new Map()) => forTarget(name, manifest, graph, on, new Map(), files)
  expect(target('desktop').index).toContain(key)
  expect(target('web').index).not.toContain(key)
  expect(() => target('web', new Map([['scene.json', { components: { clothSheet: { panel: 'skirt' } } }]]))).toThrow(
    'clothSheet',
  )
  expect(target('web').stripped).toEqual([key])
  expect(() => target('mobile')).toThrow('cloth refuses')
  expect(() =>
    target('web', new Map([['scene.json', { components: { clothCollider: { shape: 'ball', radius: 1 } } }]])),
  ).toThrow('clothCollider')
})
async function play(source: 'off' | 'module' | 'renderer', quiet = false) {
  let clock = 0
  const engine = createEngine().add(developModule())
  const now = () => ++clock
  if (source !== 'off') engine.add(cloth({ wind: () => 4, ...(source === 'module' && { now }) }))
  const surface = {} as Geometry
  const prepared = { parts: [surface], rig, order: [0], layerMask: 1 }
  bindCloth(surface, {
    rig,
    order: [0],
    attributes: new Float32Array(8),
    particles: [
      {
        kind: 'spring',
        parent: -1,
        pinned: true,
        position: [0, 0, 0],
        joints: [0, 0, 0, 0],
        weights: [1, 0, 0, 0],
        region: 'hair',
      },
      {
        kind: 'spring',
        parent: 0,
        pinned: false,
        position: [0, -0.2, 0],
        joints: [0, 0, 0, 0],
        weights: [1, 0, 0, 0],
        region: 'hair',
      },
    ],
  })
  const frames: number[] = []
  const { plan, content } = await engine
    .systems({
      onPrepare: [
        (view, renderer) => {
          beginDeformation(engine, renderer, view.state.tick, view)
          const rows = boneRows([0], pose.matrices)
          stepSecondary(renderer, prepared, 1, rows)
          frames.push(secondaryRows.get(rows)?.[4] ?? 0)
        },
      ],
    })
    .build()
  using simulation = createSimulation(plan, content, { players: 1, seed: 7 })
  using renderer = await openRenderer(plan, { parent: {} as HTMLElement, now: source === 'renderer' ? now : () => 0 })
  const samples: unknown[] = []
  debugSession(hostOf(simulation.state)).samples.listeners.add((sample) => samples.push(sample.values))
  rendererHost(renderer).flags = { 'cloth:motion': !quiet }
  for (let tick = 0; tick < 8; tick++) {
    step(simulation, [])
    drawFrame(simulation, renderer)
  }
  return { hash: hashState(simulation), frames, clock, samples }
}
test('the same seed and ticks hash equally while the drawing provider moves hair', async () => {
  const without = await play('off'),
    withCloth = await play('module')
  expect(withCloth.hash).toEqual(without.hash)
  expect(withCloth.frames).not.toEqual(without.frames)
  expect(withCloth.clock).toBe(16)
  expect(withCloth.samples).toContainEqual({ 'cloth:step': 1, 'cloth:chains': 1 })
  const reduced = await play('module', true)
  expect(reduced.hash).toBe(without.hash)
  expect(Math.abs(reduced.frames[4]!)).toBeLessThan(Math.abs(withCloth.frames[4]!))
  expect(await play('module')).toEqual(withCloth)
  expect(await play('renderer')).toEqual(withCloth)
})

test('a collider component follows the pose root written by a figure socket', async () => {
  const { plan, content } = await createEngine()
    .add(cloth(), module3D({ looks: [plainLook()] }))
    .build()
  using simulation = createSimulation(plan, content, { players: 1, seed: 7 })
  const item = simulation.spawn(
    objectPose,
    clothCollider({ shape: 'capsule', radius: 0.1, tail3D: { x: 0, y: 1, z: 0 } }),
  )
  const transform = item.get(objectPose)!
  transform.root = [...pose.matrices]
  transform.root[12] = 2
  expect(sceneColliders(simulation)).toMatchObject([
    { shape: 'capsule', radius: 0.1, offset3D: { x: 2, y: 0, z: 0 }, tail3D: { x: 2, y: 1, z: 0 } },
  ])
})

test('drawing a skirt on an entity leaves every simulation hash unchanged', async () => {
  const surface = {} as Geometry
  const prepared = { parts: [surface], rig, order: [0], layerMask: 1 }
  bindCloth(surface, { rig, order: [0], attributes: new Float32Array(8), particles: [...figure(skirt).springs] })
  const engine = createEngine().add(cloth({ wind: () => 4 }))
  const frames: number[] = []
  const { plan, content } = await engine
    .systems({
      onPrepare: [
        (view, renderer) => {
          beginDeformation(engine, renderer, view.state.tick, view)
          for (const entity of view.query(clothSheet)) {
            const rows = boneRows([0], pose.matrices)
            stepSecondary(renderer, prepared, 1, rows, entity)
            frames.push(secondaryRows.get(rows)!.at((skirt.rows * skirt.columns - 1) * 4)!)
          }
        },
      ],
    })
    .build()
  using simulation = createSimulation(plan, content, { players: 1, seed: 7 })
  simulation.spawn(clothSheet(skirt))
  using renderer = await openRenderer(plan, { parent: {} as HTMLElement, now: () => 0 })
  for (let tick = 0; tick < 12; tick++) {
    step(simulation, [])
    const without = hashState(simulation)
    drawFrame(simulation, renderer)
    expect(hashState(simulation)).toBe(without)
  }
  expect(frames.some(Boolean)).toBe(true)
  rendererHost(renderer).flags = { 'cloth:motion': false }
  step(simulation, [])
  const before = hashState(simulation)
  drawFrame(simulation, renderer)
  expect(frames.at(-1)).toBe(0)
  expect(hashState(simulation)).toBe(before)
})
