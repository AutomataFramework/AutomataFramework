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
import { createRenderTexture, renderView } from '../../../src/index.ts'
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
