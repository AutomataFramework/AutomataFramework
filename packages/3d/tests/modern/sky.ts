import { memory } from '../lib/render-memory.ts'
import { createLook, modern as modernPreset } from '../../src/look.ts'
import { withOwner, type Api } from '../../../core/tests/lib/shader-fixture.ts'
import { frame } from '../features/render-graph/frame.ts'
import { roomBox } from '../fixtures/room.ts'
import { projection } from '../../src/cameras/camera.ts'
import { physicalStages } from '../../src/look-engine/physical/nodes.ts'
import { filmFromLook } from '../../src/look-engine/surface/grade.ts'
import { adaptLook3D } from '../../src/look/adapter.ts'
import { atmospherePresets, lookPresets } from '../../src/look/appearance-settings.ts'
import { qualityPresets } from '../../src/appearance/passes.ts'
import { retroStages } from '../../src/look-engine/retro/nodes.ts'
import { retroDefaults } from '../../src/look-engine/grid/settings.ts'
import { createRenderGraph3D } from '../../src/render-graph/execution/graph.ts'
import type { RenderOwner } from '@automataframework/core/render'

const width = 160,
  height = 90
export function setup(
  owner: RenderOwner,
  atmosphere: string,
  sky: 'gradient' | 'scattering' | 'original',
  extra: boolean | 'screen' = false,
  clouds: 'off' | 'layer' | 'volume' = 'off',
  quality: 'high' | 'ultra' = 'high',
  vintage = false,
) {
  owner.renderer.setSize(width, height, false)
  owner.targets.destroy()
  owner.targets.resize(width, height)
  const view = frame(width, height)
  const camera = { ...view.camera, projection: { type: 'perspective' as const, fieldOfView: 70 } }
  view.draws.projection.set(projection(camera, [width, height], { left: 0, top: 0, right: width, bottom: height }))
  const look = adaptLook3D({ ...lookPresets.modern, atmosphere }, 'low', false)
  if (sky === 'original') {
    const { colour, density, height: base, falloff } = look.air.fog
    look.air = { ...look.air, fog: { colour, density, height: base, falloff } }
  }
  const { sun } = look.air
  const settings = {
    splatLod: retroDefaults.splatLod,
    film: filmFromLook(look),
    sun:
      sky === 'scattering' || !sun
        ? { direction: { x: 0, y: 0.25, z: -1 }, lux: 100000 }
        : { ...sun, direction: sun.direction3D },
  }
  const meshes = [roomBox('plaster', { x: 0, y: -0.65, z: 0 }, { x: 4, y: 0.2, z: 3 }, 1)]
  const fitted = createLook(modernPreset).fit(owner.gpu, { ...qualityPresets.medium, sky: 'scattering', clouds })
  const passes = { ...qualityPresets.low, shadowCascades: 0, clouds: fitted.passes.clouds }
  if (sky === 'original') Reflect.deleteProperty(passes, 'volumetricFog')
  if (sky === 'scattering') {
    passes.sky = fitted.passes.sky
    passes.hdr = !extra && fitted.passes.hdr
    if (extra === 'screen') {
      passes.post = 'screen'
      passes.ambientOcclusion = 'half'
      passes.antiAliasing = 'off'
    } else if (extra) {
      passes.antiAliasing = 'temporal'
      passes.ambientOcclusion = 'half'
      passes.contactShadows = 8
    }
    passes.skyCubeSize = fitted.passes.skyCubeSize
  }
  const nodes = vintage
    ? retroStages(
        owner,
        {
          ...retroDefaults,
          get atmosphere() {
            return look.air
          },
        },
        { meshes },
        passes,
      )
    : physicalStages(owner, passes, settings, { meshes }, false, undefined, false, false, () => look)
  const graph = createRenderGraph3D(owner, nodes)
  async function draw() {
    graph.run({ ...view, camera, quality })
    return owner.read(owner.targets.get('screen'))
  }
  return { draw, graph, settings, look, passes, camera }
}

export const presets = (api: Api) =>
  withOwner(api, async (owner) => {
    async function capture(id: string, mode: 'gradient' | 'original') {
      const { draw, graph } = setup(owner, id, mode)
      const bytes = await draw()
      if (graph.names.includes('atmosphere')) throw Error('Unexpected sky tables')
      graph.destroy()
      return new Uint8Array(await crypto.subtle.digest('SHA-256', bytes.slice())).toHex()
    }
    const results = []
    for (const id of Object.keys(atmospherePresets)) {
      // oxlint-disable-next-line no-await-in-loop -- compare consecutive renders on one GPU
      const original = await capture(id, 'original')
      // oxlint-disable-next-line no-await-in-loop -- targets belong to one graph at a time
      const gradient = await capture(id, 'gradient')
      results.push({ id, original, gradient })
    }
    return results
  })

export const scatter = (api: Api) => captureSky(api, false)
export const extraTargets = (api: Api) => captureSky(api, true)

const captureSky = (api: Api, extra: boolean) =>
  withOwner(api, async (owner) => {
    const { draw, graph, settings, look, passes } = setup(owner, 'day', 'scattering', extra)
    const results = []
    const shaders = new Map<string, string[]>()
    const { _nodes, _objects } = owner.renderer as unknown as {
      _nodes: { getForCompute(step: unknown): { computeShader: string } }
      _objects: {
        _renderObjects: Set<{
          material: { name: string }
          getNodeBuilderState(): { vertexShader: string; fragmentShader: string }
        }>
      }
    }
    const compute = owner.renderer.compute.bind(owner.renderer)
    owner.renderer.compute = (step, ...args) => {
      const result = compute(step, ...args)
      if (!Array.isArray(step)) shaders.set(step.name, [_nodes.getForCompute(step).computeShader])
      return result
    }
    for (let index = 0; index < (extra ? 2 : 6); index++) {
      if (index === (extra ? 1 : 2)) {
        if (extra) owner.targets.resize(width * 2, height * 2)
        settings.sun.direction.x = 0.5
      }
      if (index === 4)
        look.air = {
          ...look.air,
          scattering: {
            rayleigh: [0.02, 0.01, 0.005],
            mie: 0.005,
            mieDirection: 0.75,
            ozone: 1,
            ground: [0.1, 0.2, 0.3],
          },
        }
      // oxlint-disable-next-line no-await-in-loop -- each frame sees the previous frame's tables
      const bytes = await draw()
      for (const rendered of _objects['_renderObjects']) {
        const { name } = rendered.material
        if (['sky-backdrop', 'transmittance', 'sky-faces'].includes(name)) {
          const { vertexShader, fragmentShader } = rendered.getNodeBuilderState()
          shaders.set(extra && name === 'sky-backdrop' ? 'sky-backdrop EXTRA' : name, [vertexShader, fragmentShader])
        }
      }
      const row = graph.trace().find(({ node }) => node === 'atmosphere')!
      const pixel = (x: number, y: number) => Array.from(bytes.subarray((y * width + x) * 4, (y * width + x) * 4 + 3))
      results.push({
        api: owner.gpu.api,
        builds: row.skyRebuilds,
        passes: row.passes,
        memory: memory(owner),
        sky: passes.sky,
        hdr: passes.hdr,
        size: passes.skyCubeSize,
        zenith: pixel(80, 4),
        halo: pixel(80, 29),
        side: pixel(16, 29),
        horizon: pixel(80, 45),
        floor: pixel(80, 83),
        // oxlint-disable-next-line no-await-in-loop -- hash this frame before changing the sun
        hash: new Uint8Array(await crypto.subtle.digest('SHA-256', bytes.slice())).toHex(),
      })
    }
    graph.destroy()
    const lines = await Promise.all(
      [...shaders].map(async ([name, texts]) => {
        const hashes = await Promise.all(
          texts.map(async (text) =>
            new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))).toHex(),
          ),
        )
        return [api, name, hashes.join(' ')].join(' | ')
      }),
    )
    return { results, lines }
  })

export const fallback = (api: Api) =>
  withOwner(api, async (owner) => {
    const { draw, graph, passes } = setup(owner, 'day', 'scattering')
    await draw()
    const names = graph.names
    graph.destroy()
    return { sky: passes.sky, names }
  })
