import { scene as sceneShader } from '../../../src/shaders/forward/programs.ts'
import { pipelineEntry } from '@automataframework/core/render'
import { forwardChoice } from '../../../src/render-graph/stages/lighting/lighting.ts'
import { waterChoice } from '../../../src/render-graph/stages/nodes.ts'
import { physicalWater } from '../../../src/shaders/water/surface.ts'
import { createLook, modern } from '../../../src/look.ts'
import { physicalStages } from '../../../src/look-engine/physical/nodes.ts'
import { calibrationBox } from '../../fixtures/calibration/box.ts'
import { retroDefaults } from '../../../src/look-engine/grid/settings.ts'
import type { PassSettings } from '../../../src/appearance/types.ts'
import { unpackOwner } from '@automataframework/core/render'
import { withOwner, type Api } from '../../../../core/tests/lib/shader-fixture.ts'
import { createRenderGraph3D } from '../../../src/render-graph/execution/graph.ts'
import { qualityPresets } from '../../../src/appearance/passes.ts'
import { filmStages } from '../../../src/render-graph/stages/nodes.ts'
import { bindings, lamps, geometryFor, drawData } from '../shaders/modern-draw.ts'
import { frame } from './frame.ts'

export const tiers = (api: Api) =>
  withOwner(api, async (owner) => {
    const { targets } = owner
    const resources = bindings(owner)
    const geometry = geometryFor(sceneShader)
    const surface = { geometry, id: 513, inputs: { ...resources, draw: drawData(sceneShader, 1) } }
    const results = []
    for (const [tier, preset] of Object.entries(qualityPresets)) {
      const { passes: settings } = createLook(modern).fit(owner.gpu, preset)
      const lights = lamps(settings.lights)
      const view = {
        film: resources.film,
        lights,
        surfaces: [surface],
        shadowViews: Array.from({ length: settings.shadowCascades + 6 }, () => new Float32Array(resources.lightView)),
      }
      for (const library of [false, true]) {
        targets.destroy()
        targets.resize(64, 64)
        const nodes = filmStages(owner, settings, view, library, 32 / settings.shadowSize)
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
    const changes: Record<string, Partial<PassSettings>> = {
      disabled: { ambientOcclusion: 'off', contactShadows: 0 },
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
      const settings = { ...qualityPresets.high, ...values }
      const view = {
        film: resources.film,
        lights: lamps(settings.lights),
        surfaces: [surface],
        shadowViews: Array.from({ length: 3 }, () => new Float32Array(resources.lightView)),
      }
      const nodes = filmStages(owner, settings, view, true, 32 / settings.shadowSize)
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
    const programs = owner.programs
    programs.add([sceneShader, physicalWater])
    async function text(water: boolean, change: Partial<PassSettings>) {
      const settings = { ...qualityPresets.high, ...change }
      const entry = pipelineEntry(
        water ? physicalWater : sceneShader,
        water
          ? {
              choice: waterChoice(settings),
              geometry: 'screen',
              targets: ['rgba8unorm'],
              state: { depth: { test: false, write: false } },
            }
          : {
              choice: forwardChoice(settings, sceneShader),
              geometry: 'mesh',
              targets: ['rgba16float', 'rg16float', 'rgba16float', 'rgba8unorm', 'depth24plus'],
            },
      )
      await programs.build(entry)
      return programs.text(entry.id)!.fragment
    }
    const forward = await text(false, {})
    const water = await text(true, {})
    const changed = {
      lights: forward !== (await text(false, { lights: 16 })),
      specularOcclusion: forward !== (await text(false, { specularOcclusion: false })),
      waves: water !== (await text(true, { waves: 4 })),
      caustics: water !== (await text(true, { caustics: false })),
    }
    return { results, options, changed }
  })

export const restart = (api: Api) =>
  withOwner(api, async (owner) => {
    const { targets, renderer } = owner
    renderer.setSize(64, 64, false)
    targets.resize(64, 64)
    const scene = { meshes: [calibrationBox({ x: 0, y: 0, z: 0.45 }, 0.5, 'brick', 7)] }
    const settings = { splatLod: retroDefaults.splatLod, film: { jitter: false } }
    const nodes = physicalStages(owner, qualityPresets.medium, settings, scene)
    const graph = createRenderGraph3D(owner, nodes)
    const view = frame(64, 64)
    view.draws.projection.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])
    async function draw() {
      await new Promise(requestAnimationFrame)
      graph.run(view)
      return owner.read(targets.get('screen'))
    }
    const first = await draw()
    await draw()
    targets.forget()
    const restarted = await draw()
    graph.destroy()
    return { colours: new Set(first).size, changed: first.filter((value, i) => value !== restarted[i]).length }
  })
