import { unpackOwner } from '@automataframework/core/render'
import { withOwner, type Api } from '../../../../core/tests/lib/shader-fixture.ts'
import { createRenderGraph3D } from '../../../src/render-graph/graph.ts'
import { modernNodes, type PassSettings3D } from '../../../src/render-graph/modern/nodes.ts'
import { modernScene } from '../../../src/shaders/modern/forward/scene.ts'
import { bindings, lamps, geometryFor, drawData } from '../shaders/modern-draw.ts'
import { frame } from './frame.ts'

const low: PassSettings3D = {
  lights: 4,
  clusteredLights: false,
  shadowCascades: 1,
  localShadows: 0,
  shadowSize: 32,
  hdr: false,
  specularOcclusion: false,
  ambientOcclusion: 'off',
  antiAliasing: 'fast',
  bloom: 0,
  refraction: false,
  caustics: false,
  waves: 2,
  exposure: 'areas',
}
const medium: PassSettings3D = {
  ...low,
  lights: 16,
  clusteredLights: true,
  shadowCascades: 2,
  hdr: true,
  antiAliasing: 'temporal',
  bloom: 3,
  refraction: true,
  waves: 4,
  exposure: 'reduction',
}
const high: PassSettings3D = {
  ...medium,
  lights: 64,
  shadowCascades: 3,
  localShadows: 4,
  specularOcclusion: true,
  ambientOcclusion: 'half',
  bloom: 4,
  caustics: true,
  waves: 6,
  exposure: 'bloom-histogram',
}
const ultra: PassSettings3D = {
  ...high,
  lights: 256,
  shadowCascades: 4,
  localShadows: 8,
  ambientOcclusion: 'full',
  bloom: 6,
  waves: 8,
}
export const tiers = (api: Api) =>
  withOwner(api, async (owner) => {
    const { targets } = owner
    const resources = bindings(owner)
    const geometry = geometryFor(modernScene)
    const surface = { geometry, id: 513, inputs: { ...resources, draw: drawData(modernScene, 1) } }
    const results = []
    for (const [tier, preset] of Object.entries({ low, medium, high, ultra })) {
      const settings = api === 'webgl2' ? low : preset
      const lights = lamps(settings.lights)
      lights.set([settings.shadowCascades, settings.shadowSize], 12)
      const view = {
        film: resources.film,
        lights,
        surfaces: [surface],
        shadowViews: Array.from({ length: settings.shadowCascades + 6 }, () => new Float32Array(resources.lightView)),
      }
      for (const library of [false, true]) {
        targets.destroy()
        targets.resize(64, 64)
        const nodes = modernNodes(owner, settings, view, library)
        const graph = createRenderGraph3D(owner, nodes)
        for (const photo of [true, false])
          for (const fading of [true, false]) {
            graph.run({ ...frame(64, 64), photo, fading })
            if (graph.trace().some((line) => line.skipped || line.passes === 0)) throw Error('Missing pass ' + tier)
          }
        // oxlint-disable-next-line no-await-in-loop -- the next graph replaces the view
        const ids = unpackOwner(await owner.read(targets.get('owner')))
        // oxlint-disable-next-line no-await-in-loop -- the next graph replaces the view
        const screen = await owner.read(targets.get('screen'))
        const ao = settings.ambientOcclusion === 'off' ? 0 : targets.get('occlusion').description.width
        results.push({
          tier,
          library,
          ao,
          picked: ids.includes(513),
          visible: screen.some((v, i) => i % 4 !== 3 && v > 0),
          names: graph.trace().map((row) => row.node),
          rows: nodes.map(({ name, reads, writes }) => ({ name, reads, writes })),
        })
        graph.destroy()
      }
    }
    const changes: Record<string, Partial<PassSettings3D>> = {
      disabled: { ambientOcclusion: 'off' },
      full: { ambientOcclusion: 'full' },
      withoutAA: { antiAliasing: 'off' },
      fast: { antiAliasing: 'fast' },
      noBloom: { bloom: 0 },
      oneLevel: { bloom: 1 },
      sixLevels: { bloom: 6 },
      unmetered: { exposure: 'off' },
      reduction: { exposure: 'reduction' },
      ldr: { hdr: false },
    }
    const options = Object.entries(changes).map(([change, values]) => {
      targets.destroy()
      const settings = { ...high, ...values }
      const view = {
        film: resources.film,
        lights: lamps(settings.lights),
        surfaces: [surface],
        shadowViews: Array.from({ length: 3 }, () => new Float32Array(resources.lightView)),
      }
      const nodes = modernNodes(owner, settings, view, true)
      const graph = createRenderGraph3D(owner, nodes)
      const widths = ['ambient', 'horizontal', 'occlusion'].map((name) =>
        graph.names.includes('blur-y') ? targets.get(name).description.width : 0,
      )
      const { format } = targets.get('colour').description
      const meter = nodes.find((node) => node.writes.includes('meter'))?.name
      graph.destroy()
      return { change, names: graph.names, format, widths, meter }
    })
    geometry.dispose()
    return { results, options }
  })
