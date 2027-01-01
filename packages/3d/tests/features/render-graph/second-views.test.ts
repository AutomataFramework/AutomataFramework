import { expect, test } from 'bun:test'
import type { RenderOwner, RenderTexture } from '@automataframework/core/render'
import { createRenderGraph3D } from '../../../src/render-graph/execution/graph.ts'
import { plainLook } from '../../../src/look-definition/definition.ts'
import { createLook, modern as modernPreset } from '../../../src/look.ts'
import * as stages from '../../../src/look-engine/physical/nodes.ts'
import { lookState } from '../../../src/look-engine/state/state.ts'
import { lookNodes } from '../../../src/look-engine/graph/graph.ts'
import { filmFromLook } from '../../../src/look-engine/surface/grade.ts'
import { graphView } from '../../../src/stage/frame/view.ts'
import { selectLook3D } from '../../../src/stage/pipeline-select/select.ts'
import type { Surface } from '../../../src/stage/stage.ts'
import { installViews } from '../../../src/views/view.ts'
import { visibleVolume } from '../../../src/light-volumes/node.ts'
import { createRenderTexture, lightVolume, releaseView, renderView } from '../../../src/index.ts'
import { frame } from './frame.ts'

test('a view request inside build identifies the node and clears the guard after failure', () => {
  const owner = {
    targets: { stencil() {} },
    gpu: { api: 'webgpu', features: new Set() },
  } as unknown as RenderOwner
  const request = () => renderView(owner, {} as RenderTexture, frame(32, 32))
  expect(() =>
    createRenderGraph3D(owner, [
      {
        name: 'gate monitor',
        reads: [],
        writes: [],
        build() {
          expect(() => renderView({ ...owner }, {} as RenderTexture, frame(32, 32))).toThrow('live texture')
          request()
          return {}
        },
      },
    ]),
  ).toThrow('Cannot call renderView inside build of "gate monitor".')
  expect(request).toThrow('live texture')
})

test('a rejected display filter leaves the view slot for a valid request', () => {
  let destroyed = 0
  const owner = { renderTexture: () => ({ destroy: () => destroyed++ }) } as unknown as RenderOwner
  const stage = {
    views: { owner, pipelines: { passes: () => ({ views: 1 }) }, filters: [{ name: 'screen', space: 'display' }] },
    trace3D: () => [],
    release() {},
  } as unknown as Surface
  installViews(stage, {} as Parameters<typeof installViews>[1])
  const into = createRenderTexture(owner, 'Monitor', { width: 32, height: 32, colour: 'rgba8unorm' })
  const { camera } = frame(32, 32)
  const filters = [{ id: 'display', name: 'screen', settings: {}, on: true }]
  expect(() => renderView(owner, into, { camera, filters })).toThrow('scene filter')
  renderView(owner, into, { camera })
  expect(stage.trace3D()).toEqual([])
  renderView(owner, into, { camera })
  expect(stage.trace3D()).toMatchObject([{ reason: 'views' }])
  into.destroy()
  into.destroy()
  expect(destroyed).toBe(1)
  stage.release()
})

test('closed doors affect existing and later camera pictures until release', () => {
  const owners: RenderOwner[] = []
  const look = plainLook()
  look.nodes = (view) => {
    owners.push(view)
    view.targets.add('screen', { format: 'rgba8unorm' })
    return []
  }
  const pipelines = selectLook3D([look], new Map(), look.name)
  const passes = { ...pipelines.passes(), views: 1 }
  pipelines.passes = () => passes
  const owner = {
    gpu: { api: 'webgl2' },
    programs: {},
    renderer: { getRenderTarget() {}, setRenderTarget() {}, render() {} },
    texture: () => ({ destroy() {} }),
    renderTexture: (name: string) => ({ name, width: 32, height: 32, target: { textures: [] }, destroy() {} }),
  } as unknown as RenderOwner
  const { camera, draws } = frame(32, 32)
  const stage = {
    views: { owner, pipelines, filters: [], list: () => draws, now: () => 0 },
    begin() {},
    present() {},
    release() {},
  } as unknown as Surface
  const parts = new Map<symbol, (ids: Iterable<string>) => void>()
  installViews(stage, { host: { parts } } as Parameters<typeof installViews>[1])
  const boxes = parts.get(Symbol.for('@automataframework/3d/closed-boxes'))!
  const cone = lightVolume.parse({ shape: 'cone', length: 4, radius: 1, colour: [1, 1, 1], strength: 1, door: 'arch' })
  function picture(name: string) {
    const into = createRenderTexture(owner, name, { width: 32, height: 32, colour: 'rgba8unorm' })
    stage.begin()
    renderView(owner, into, { camera })
    stage.present()
    return into
  }
  const first = picture('first')
  const visible = () => owners.map((view) => !!visibleVolume(view, cone))
  expect(visible()).toEqual([true])
  boxes(['arch'].values())
  expect(visibleVolume(owner, cone)).toBeUndefined()
  expect(visible()).toEqual([false])
  const second = picture('second')
  expect(visible()).toEqual([false, false])
  boxes([])
  expect(visible()).toEqual([true, true])
  releaseView(owner, first)
  boxes(['arch'])
  expect(visible()).toEqual([true, false])
  releaseView(owner, second)
  stage.release()
})

for (const api of ['webgpu', 'webgl2'] as const)
  test(api + ' keeps two graphs for one inactive look at mixed qualities', () => {
    const gpu: RenderOwner['gpu'] = {
      api,
      name: api,
      features: new Set(),
      limits: { maxTextureSize: 4096, maxColourTargets: 4, storageBuffers: 0 },
    }
    const plain = plainLook()
    const modern = createLook(modernPreset)
    const state = lookState({ stages, physical: {}, build: lookNodes })
    const revision = state.revision!()
    const builds: boolean[] = []
    state.secondaryNodes = (_, current) => {
      builds.push(filmFromLook(current()).jitter!)
      return []
    }
    const main = selectLook3D([plain, modern], new Map([[modern, state]]), plain.name, undefined, gpu)
    const views = (['low', 'medium'] as const).map((quality) => {
      const owner = {
        gpu,
        targets: { get: () => ({}), resize() {}, destroy() {}, stencil() {} },
        renderer: { setSize() {} },
      } as unknown as RenderOwner
      const graph = graphView(owner, [], () => 0, [], undefined, true)
      return { quality, graph }
    })
    for (let tick = 0; tick < 3; tick++)
      for (const { quality, graph } of views) {
        graph.sync({ ...main, ...main.forView('modern', quality, []) }, quality)
        graph.controls.resize(32, 32)
      }
    for (const { graph } of views) graph.controls.close()
    expect(state.revision!()).toBe(revision)
    expect(builds).toEqual([false, api === 'webgpu'])
  })
