import { expect, mock, spyOn, test } from 'bun:test'
import type { RenderType } from '@automataframework/core'
import { extendLook, plainLook, type LookDefinition, type LookExtension, type RenderNode } from '@automataframework/3d'
import { createLook, extendLook as derive, modern, vintage } from '@automataframework/3d/look'
import { definitionOf, type LookState, type ViewControls } from '../../src/look-definition/definition.ts'
import { stockMaterial } from '../../src/look/stock.ts'
import { selectLook3D } from '../../src/stage/pipeline-select/select.ts'
import { loadLooks } from '../../src/stage/look/load.ts'
import { meadowView } from '../../src/foliage/grass/meadow.ts'
import { manifest } from '../lib/blockout/game.ts'
import example from '../../../../docs/examples/sectors3D.json' with { type: 'json' }
import * as stageOpen from '../../src/stage/open.ts'
import { openView } from '../lib/reference-view.ts'
import { fixtureStage, type FixtureStage } from '../lib/stage.ts'
import type { Surface } from '../../src/stage/stage.ts'
import type { LightField } from '../../src/light/field.ts'

const controls = {} as ViewControls
const gpu: RenderType<'gpu'> = {
  api: 'webgl2',
  name: 'WebGL2',
  features: new Set(),
  limits: { maxTextureSize: 8192, maxColourTargets: 4, storageBuffers: 0 },
}
const edge: RenderNode = { name: 'sample.edge', reads: [], writes: [], build: () => ({}) }
const sample: LookExtension = { name: 'sample', nodes: (nodes) => [...nodes, edge] }

for (const api of ['webgl2', 'webgpu'] as const)
  test(api + ' fits the base passes before lowering the main and second views', () => {
    const device = { ...gpu, api }
    const scene = { meshes: [] }
    const base = createLook(modern, { scene })
    const look = derive(base, {
      name: 'sample',
      fit(adapter, requested, result) {
        const line = { pass: 'sample.edge', from: requested.lineScale, to: 0, reason: adapter.api }
        return { passes: { ...result.passes, lineScale: 0 }, lowered: [...result.lowered, line] }
      },
    })
    expect(definitionOf(look)?.scene).toBe(scene)
    expect(look.start).toEqual({ ...base.start, id: 'sample' })
    const main = selectLook3D([look, base], new Map(), 'sample', undefined, device)
    const monitor = main.forView('sample', 'high', [])
    for (const view of [main, monitor]) {
      const requested = base.start.passes[view.quality()]
      const fitted = base.fit(device, requested)
      expect(view.passes()).toEqual({ ...fitted.passes, lineScale: 0 })
      expect(view.lowered()).toEqual([
        ...fitted.lowered,
        { pass: 'sample.edge', from: requested.lineScale, to: 0, reason: api },
      ])
      expect(look.fit(device, requested)).toEqual({ passes: view.passes(), lowered: view.lowered() })
    }
    main.setLook3D({ lighting: 'painted' })
    expect(main.selected()).toBe(look)
    expect(main.passes().lights).toBe(modern.passes.medium.lights)
  })

function renderOwner() {
  return {
    gpu: { ...gpu, api: 'webgpu' },
    globalUniforms: { declare() {}, set() {} },
    renderer: { domElement: { width: 320, height: 180 } },
    texture: () => ({ write() {}, destroy() {} }),
    buffer: () => ({ write() {}, destroy() {} }),
    targets: { width: 320, height: 180, add() {}, get: () => ({ description: { width: 320, height: 180 } }) },
  } as unknown as RenderType<'owner'>
}

const names = (nodes: readonly RenderNode[]) => {
  for (const node of nodes) node.destroy?.()
  return nodes.map((node) => node.name)
}

test('derived looks keep custom nodes local to the main or second view', async () => {
  const owner = renderOwner()
  const base = createLook(vintage)
  const other = createLook(modern)
  const contexts: Parameters<NonNullable<LookExtension['nodes']>>[1][] = []
  const look = extendLook(extendLook(base, sample), {
    name: 'monitor',
    nodes(nodes, context) {
      contexts.push(context)
      return nodes.map((node) => (node === edge ? { ...node, name: 'monitor.edge' } : node))
    },
  })
  const states = new Map<LookDefinition, LookState>()
  await loadLooks(states, [other, look], owner, controls, undefined, null, async () => new Blob())
  const main = selectLook3D([other, look], states, 'modern', undefined, owner.gpu)
  const second = main.forView('monitor', 'low', [])
  const state = second.state()!
  const secondNodes = names(state.secondaryNodes!(owner, second.frameLook, true, false))
  expect(secondNodes.at(-1)).toBe('monitor.edge')
  expect(contexts[0]?.settings).toBe(second.frameLook().look)
  expect(contexts[0]?.passes).toBe(second.passes())
  expect(contexts[0]?.orthographic).toBe(true)
  const lamps = state.lampFrame
  expect(state.lighting).toBe('physical')
  main.setLook3D('monitor')
  expect(state.lighting).toBe('retro')
  expect(state.lampFrame).not.toBe(lamps)
  const settings = main.look3D()
  const original = names(base.nodes(owner, settings, main.passes()))
  expect(original).not.toContain('sample.edge')
  expect(names(look.nodes(owner, settings, main.passes()))).toEqual([...original, 'monitor.edge'])
  expect(contexts[1]).toEqual({ owner, settings, passes: main.passes(), orthographic: false })
  const otherView = main.forView('modern', 'low', [])
  expect(names(otherView.state()!.secondaryNodes!(owner, otherView.frameLook, false, false))).not.toContain(
    'sample.edge',
  )
  expect(contexts).toHaveLength(2)
})

test('a base registered alongside its extensions opens once for each owner', async () => {
  const ready = mock(() => {})
  const base = createLook(vintage, { ready })
  const looks = [base, extendLook(base, sample), extendLook(base, { name: 'copy' })]
  await Promise.all(
    [renderOwner(), renderOwner()].map((owner) =>
      loadLooks(new Map(), looks, owner, controls, undefined, null, async () => new Blob()),
    ),
  )
  expect(ready).toHaveBeenCalledTimes(2)
})

test('a derived modern look sees settings installed during preparation', async () => {
  const owner = renderOwner()
  const look = extendLook(createLook(modern), sample)
  const state = await definitionOf(look)!.load(owner, controls, null)
  expect(Reflect.get(state, 'settings')).toBeUndefined()
  await state.prepare!(null, async () => new Blob())
  expect(Reflect.get(state, 'settings')).toBeDefined()
})

test('a plain look delegates materials only after opening and keeps its base nodes', async () => {
  const base = plainLook()
  const owner = renderOwner()
  const wall = stockMaterial('brick')
  const look = extendLook(base, {
    ...sample,
    material(material, renderer, bound) {
      expect(material).toBe(wall)
      expect(renderer).toBe(owner)
      return { ...bound, solid: false }
    },
  })
  expect(() => look.material(wall, owner)).toThrow('Open sample')
  const state = await definitionOf(look)!.load(owner, controls, null)
  expect(() => look.material(wall, renderOwner())).toThrow('Open sample')
  const bound = base.material(wall, owner)
  expect(bound.solid).toBe(true)
  expect(look.material(wall, owner)).toEqual({ ...bound, solid: false })
  const view = selectLook3D([look], new Map(), look.name).forView(look.name, 'low', [])
  const nodes = state.secondaryNodes!(owner, view.frameLook, false, false)
  expect(nodes[0]?.name).toBe('forward')
  expect(nodes.at(-1)).toBe(edge)
  for (const node of nodes) node.destroy?.()
})

test('a custom definition can supply its own nodes, fit and starting lighting', async () => {
  const owner = renderOwner()
  const base: LookDefinition = {
    ...plainLook(),
    nodes() {
      return [{ ...edge, name: this.name }]
    },
    fit: (_device, passes) => ({ passes: { ...passes, views: 0 }, lowered: [] }),
  }
  const look = extendLook(base, { ...sample, start: vintage })
  expect(look.start).toBe(vintage)
  expect(definitionOf(look)?.lightings).toEqual(['retro'])
  await definitionOf(look)!.load(owner, controls, null)
  expect(look.fit(gpu, vintage.passes.medium).passes.views).toBe(0)
  expect(look.nodes(owner, vintage, vintage.passes.medium).map((node) => node.name)).toEqual(['plain', 'sample.edge'])
})

test('paired presets share one lifecycle while both states can draw the meadow', async () => {
  const base = createLook(modern)
  const look = extendLook(extendLook(createLook(vintage), sample), { name: 'monitor', nodes: (nodes) => nodes })
  const record = definitionOf(base)!
  const load = record.load
  const environment = mock(() => {})
  const prepare = mock(async () => {})
  const shutdown = mock(() => {})
  const destroy = mock(() => {})
  record.load = async (...args) => Object.assign(await load(...args), { environment, prepare, shutdown, destroy })
  const view = await openView({} as HTMLCanvasElement)
  const owner = renderOwner()
  Object.assign(view.owner, { gpu: owner.gpu, globalUniforms: owner.globalUniforms })
  const open = spyOn(stageOpen, 'openView').mockResolvedValue(
    view as unknown as Awaited<ReturnType<typeof stageOpen.openView>>,
  )
  const field = {
    ...example,
    sectors: [{ ...example.sectors[0], components: { foliage3D: { model: 'grass', density: 1, seed: 1 } } }],
  }
  try {
    const stage = (await fixtureStage({ looks: [base, look], look: base.name, light: {} as LightField })({
      manifest: { ...manifest, content: [{ kind: 'sectors3D', id: 'yard', path: 'field.json' }] },
      parent: {} as HTMLElement,
      canvas: { style: {} } as HTMLCanvasElement,
      pixelArt: false,
      read: async () => new Blob([JSON.stringify(field)]),
    })) as FixtureStage & Surface
    for (const name of [base.name, look.name]) {
      const meadow = meadowView(stage.views.pipelines.forView(name, 'low', []).state(), 'low', 1)
      expect(meadow).toBeDefined()
      meadow!.destroy()
    }
    stage.shutdown()
    stage.release()
    for (const call of [environment, prepare, shutdown, destroy]) expect(call).toHaveBeenCalledTimes(1)
  } finally {
    open.mockRestore()
  }
})
