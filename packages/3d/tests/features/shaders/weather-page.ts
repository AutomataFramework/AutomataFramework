import { float, vec2, vec3, vec4 } from 'three/tsl'
import { evaluate, withOwner, type Api } from '../../../../core/tests/lib/shader-fixture.ts'
import { frame } from '../render-graph/frame.ts'
import { createRenderGraph3D } from '../../../src/render-graph/execution/graph.ts'
import { physicalNodes } from '../../../src/modern/look/nodes.ts'
import { vintageNodes } from '../../../src/vintage/look/nodes.ts'
import { vintageDefaults } from '../../../src/vintage/settings/settings.ts'
import { qualityPresets } from '../../../src/appearance/passes.ts'
import { atmospherePresets } from '../../../src/look/appearance-settings.ts'
import { stockMaterial } from '../../../src/look/stock.ts'
import { surfaceWeather } from '../../../src/look/weather/uniforms.ts'
import { calibrationBox } from '../../fixtures/calibration/box.ts'
import { glassSurface, paneReflectance } from '../../../src/shaders/surface/glass.ts'
import { puddleMask, rippleHeight, wetSurface } from '../../../src/shaders/surface/puddles.ts'
import { identity } from './modern-screen.ts'

export const weatherSamples = (api: Api) =>
  withOwner(api, async (owner) => {
    const panes = await evaluate(
      owner,
      'two sided reflection',
      [
        [1, 0, 0, 0],
        [-1, 0, 0, 0],
        [1, 1, 0, 0],
        [0, 0, 0, 0],
      ],
      3,
      (given) => {
        const row = given(0)
        const colour = glassSurface(vec3(0.5), vec3(0.5), vec3(0), row.yz, row.x, float(0.4))
        return [paneReflectance(row.x), colour.r, colour.a]
      },
    )
    const points = Array.from({ length: 300 }, (_, i) => [i / 60, 0, 0, 0])
    const rings = await evaluate(owner, 'overlapping raindrops', points, 8, (given) =>
      Array.from({ length: 8 }, (_, i) => rippleHeight(vec2(i * 0.13 - 0.4, i * 0.17 - 0.5), given(0).x, float(1))),
    )
    const weather = surfaceWeather(owner)
    const rain = atmospherePresets['vintage-rain']!
    const positions = Array.from({ length: 128 }, (_, i) => [i * 0.13 - 4, i * 0.09 - 3, 0, 0])
    async function capture(seconds: number, grown?: number, frozen = false) {
      weather(rain, seconds, grown, frozen)
      return evaluate(owner, 'settled puddles', positions, 4, (given) => {
        const p = given(0).xy
        const wet = wetSurface(owner.globalUniforms.node, vec3(p.x, 0, p.y), vec3(0, 1, 0), float(0.003), () =>
          float(1),
        ).toVar()
        return [wet.x, wet.z, wet.w, puddleMask(p, float(0.003), float(0), vec4(1, 0, 0, 0), float(1))]
      })
    }
    const settled = await capture(0)
    const early = await capture(10, 0.1)
    const repeat = await capture(0)
    const frozen = await capture(1, 1, true)
    return { panes, rings, settled, early, repeat, frozen }
  })

async function glassBox(api: Api, physical: boolean, both: boolean) {
  return withOwner(api, async (owner) => {
    const size = 64
    owner.renderer.setSize(size, size, false)
    owner.targets.resize(size, size)
    const box = calibrationBox({ x: 0, y: 0, z: 0.5 }, 0.8, 'resin', 3)
    box.sky.fill(255)
    // The two Z faces are the last twelve vertices. Collapse just the hidden face for the control.
    if (!both) box.positions.fill(0, 24 * 3, 30 * 3)
    const file = { ...stockMaterial('glass'), id: 'resin', opacity: 0.42 }
    const scene = { meshes: [box], surfaces: { materials: { resin: file }, pictures: {} } }
    const nodes = physical
      ? physicalNodes(owner, qualityPresets.low, { splatLod: vintageDefaults.splatLod }, scene)
      : vintageNodes(owner, { ...vintageDefaults, edges: false }, scene, qualityPresets.low)
    const graph = createRenderGraph3D(owner, nodes)
    try {
      const view = frame(size, size)
      view.draws.projection.set(identity)
      graph.run(view)
      const bytes = await owner.read(owner.targets.get('colour'))
      const centre = (size * 32 + 32) * 4
      return Array.from(bytes.slice(centre, centre + 3))
    } finally {
      graph.destroy()
    }
  })
}

export const glassBoxes = async (api: Api) => ({
  modern: [await glassBox(api, true, false), await glassBox(api, true, true)],
  vintage: [await glassBox(api, false, false), await glassBox(api, false, true)],
})
