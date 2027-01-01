import { scene as sceneShader } from '../../src/shaders/forward/programs.ts'
import { depthPicture, picture } from '../features/shaders/modern-fixture.ts'
import { fogComposite } from '../../src/shaders/film/meter/bloom.ts'
import { rays } from './fog-reference.ts'
import { memory } from '../lib/render-memory.ts'
import { createLook, modern as modernPreset } from '../../src/look.ts'
import { drawScreen, evaluate, withOwner, type Api } from '../../../core/tests/lib/shader-fixture.ts'
import { frame } from '../features/render-graph/frame.ts'
import { roomBox } from '../fixtures/room.ts'
import { projection } from '../../src/cameras/camera.ts'
import { physicalStages } from '../../src/look-engine/physical/nodes.ts'
import { filmFromLook } from '../../src/look-engine/surface/grade.ts'
import { adaptLook3D } from '../../src/look/adapter.ts'
import { lookPresets } from '../../src/look/appearance-settings.ts'
import { qualityPresets } from '../../src/appearance/passes.ts'
import { retroDefaults } from '../../src/look-engine/grid/settings.ts'
import { createRenderGraph3D } from '../../src/render-graph/execution/graph.ts'
import { lantern } from '../../src/light/lamps.ts'

import { analytic, fogSample, sliceDepth, sliceAt } from '../../src/shaders/fog/sample.ts'
import { float, vec3 } from 'three/tsl'

import { bindings, geometryFor, drawData } from '../features/shaders/modern-draw.ts'
import { filmStages } from '../../src/render-graph/stages/nodes.ts'
import { lights3D } from '../../src/physical/lights/lights.ts'
import { cameraFrame3D } from '../../src/look-engine/surface/frame.ts'
import { referenceEV } from '../../src/look-engine/quality/meter.ts'
import { probeBinding3D } from '../../src/look-engine/baked-light/field.ts'
import { filmOffset, lightOffset } from '../../src/shaders/physical/frame/layout.ts'

export const staticFog = (api: Api) =>
  withOwner(api, async (owner) => {
    const view = frame(64, 64)
    owner.renderer.setSize(64, 64, false)
    owner.targets.resize(64, 64)
    const passes = { ...qualityPresets.low, volumetricFog: 'froxel', shadowCascades: 1, antiAliasing: 'off' } as const
    const fog = { colour: [0.6, 0, 0] as const, density: 12, falloff: 0, scatter: 1, forward: 0, reach: 20 }
    const lights = lights3D(passes, { sun: { direction: { x: 0, y: 1, z: 0 }, lux: 0, ambient: 1 } }).data
    const inputs = { ...bindings(owner), draw: drawData(sceneShader, 1) }
    const camera = { ...view.camera, projection: { type: 'perspective' as const, fieldOfView: 70 } }
    const matrix = projection(camera, [64, 64], { left: 0, top: 0, right: 64, bottom: 64 })
    const film = cameraFrame3D(
      { film: { fog, toneMap: 'none', manualEV100: referenceEV } },
      passes,
      64,
      64,
    )(matrix, camera.position3D).data
    const geometry = geometryFor(sceneShader)
    const nodes = filmStages(
      owner,
      passes,
      {
        film,
        lights,
        surfaces: [{ geometry, inputs, id: 513 }],
        shadowViews: [new Float32Array(inputs.lightView)],
        fog: () => fog,
        probe: probeBinding3D(),
      },
      false,
      32 / passes.shadowSize,
    )
    const graph = createRenderGraph3D(owner, nodes)
    async function red() {
      graph.run({ ...view, camera })
      const bytes = await owner.read(owner.targets.get('colour'))
      return bytes[4 * (32 * 64 + 32)]!
    }
    const day = await red()
    lights[lightOffset.ambientStrength] = 0.26
    const night = await red()
    film[filmOffset.hasPreviousFrame] = 1
    fog.scatter = 0
    const unlit = await red()
    graph.destroy()
    geometry.dispose()
    return { day, night, unlit }
  })

export const movingFog = (api: Api) =>
  withOwner(api, async (owner) => {
    const width = 160,
      height = 90
    owner.renderer.setSize(width, height, false)
    const view = frame(width, height)
    const camera = { ...view.camera, projection: { type: 'perspective' as const, fieldOfView: 70 } }
    const meshes = [roomBox('plaster', { x: 0, y: 0, z: 0 }, { x: 1, y: 1, z: 0.2 }, 1)]
    async function capture(hdr: boolean) {
      owner.targets.destroy()
      owner.targets.resize(width, height)
      const look = adaptLook3D({ ...lookPresets.modern, atmosphere: 'fog' }, 'medium', true)
      const passes = {
        ...qualityPresets.medium,
        hdr,
        ambientOcclusion: 'half',
        contactShadows: 8,
        antiAliasing: 'temporal',
        volumetricFog: 'froxel',
        bloom: 0,
        refraction: false,
        shadowCascades: 0,
        clusteredLights: false,
      } as const
      look.passes = passes
      const settings = {
        splatLod: retroDefaults.splatLod,
        film: filmFromLook(look),
        materials: { plaster: { albedo: [0.04, 0.04, 0.04] } },
        sun: { direction: { x: 0, y: 1, z: 0 }, lux: 8400, ambient: 0.12 },
      }
      const graph = createRenderGraph3D(
        owner,
        physicalStages(owner, passes, settings, { meshes }, false, undefined, false, false, () => look),
      )
      async function draw(x: number) {
        camera.target3D = { x, y: 0, z: 0 }
        view.draws.projection.set(
          projection(camera, [width, height], { left: 0, top: 0, right: width, bottom: height }),
        )
        graph.run({ ...view, camera })
        const bytes = await owner.read(owner.targets.get('screen'))
        // The turn moves the box out of the centre, revealing the same sky as the left sample.
        return [20, 80].map((column) => bytes[4 * (45 * width + column)]!)
      }
      const still = await draw(0)
      const turned = await draw(1)
      graph.destroy()
      return { still, turned }
    }
    return { hdr: await capture(true), ldr: await capture(false) }
  })

export const skyFog = (api: Api) =>
  withOwner(api, async (owner) => {
    const view = frame(160, 90)
    owner.renderer.setSize(160, 90, false)
    const camera = { ...view.camera, projection: { type: 'perspective' as const, fieldOfView: 70 } }
    view.draws.projection.set(projection(camera, [160, 90], { left: 0, top: 0, right: 160, bottom: 90 }))
    const results = []
    for (const extra of [false, true]) {
      owner.targets.destroy()
      owner.targets.resize(160, 90)
      const look = adaptLook3D(lookPresets.modern, 'medium', false)
      const fog = { colour: [0.6, 0, 0] as const, density: 0, height: 0, falloff: 0, scatter: 0 }
      look.air = { ...look.air, fog }
      const settings = {
        splatLod: retroDefaults.splatLod,
        film: { fog, toneMap: 'none' as const, manualEV100: referenceEV },
      }
      const passes = {
        ...qualityPresets.low,
        shadowCascades: 0,
        sky: 'scattering',
        hdr: false,
        volumetricFog: 'froxel',
        ...(extra && ({ antiAliasing: 'temporal', contactShadows: 8, ambientOcclusion: 'half' } as const)),
      } as const
      const nodes = physicalStages(owner, passes, settings, null, false, undefined, false, false, () => look)
      const graph = createRenderGraph3D(owner, nodes)
      for (const density of [0, 2]) {
        fog.density = density
        graph.run({ ...view, camera })
        // oxlint-disable-next-line no-await-in-loop -- read the same sky before changing its fog
        const bytes = await owner.read(owner.targets.get('screen'))
        const offset = (10 * 160 + 80) * 4
        results.push(Array.from(bytes.slice(offset, offset + 3)))
      }
      graph.destroy()
    }
    return results
  })

export const fieldFog = (api: Api) =>
  withOwner(api, async (owner) => {
    const view = frame(64, 64)
    owner.renderer.setSize(64, 64, false)
    owner.targets.resize(64, 64)
    view.draws.projection.set(projection(view.camera, [64, 64], { left: 0, top: 0, right: 64, bottom: 64 }))
    const coefficients = new Float32Array(54)
    coefficients[0] = 3
    coefficients[29] = 3
    const lightField = {
      coefficients,
      positions3D: [
        { x: -0.5, y: 0, z: 1.8 },
        { x: 0.5, y: 0, z: 1.8 },
      ],
      sunKeys: ['day'],
      hash: new Uint8Array(),
      sky: new Uint8Array(),
      bentNormals: new Int8Array(),
    }
    const look = adaptLook3D(lookPresets.modern, 'medium', false)
    const fog = { colour: [1, 1, 1] as const, density: 5, height: 0, falloff: 0, scatter: 1, reach: 20 }
    look.air = { ...look.air, fog }
    const settings = {
      lightField,
      splatLod: retroDefaults.splatLod,
      sun: { direction: { x: 0, y: 1, z: 0 }, lux: 0, ambient: 1 },
      film: { fog, toneMap: 'none' as const, manualEV100: referenceEV },
    }
    const passes = { ...qualityPresets.low, hdr: true, shadowCascades: 0, volumetricFog: 'froxel' } as const
    const nodes = physicalStages(owner, passes, settings, null, false, undefined, true, false, () => look)
    const graph = createRenderGraph3D(owner, nodes)
    graph.run(view)
    const bytes = await owner.read(owner.targets.get('screen'))
    const pixel = (x: number) => Array.from(bytes.slice(4 * (32 * 64 + x), 4 * (32 * 64 + x) + 3))
    graph.destroy()
    return [pixel(16), pixel(48)]
  })

export const parallelSky = (api: Api) =>
  withOwner(api, async (owner) => {
    const { camera } = frame(4, 4)
    const matrix = projection(camera, [4, 4], { left: 0, top: 0, right: 4, bottom: 4 })
    const fog = { colour: [0, 0, 1] as const, density: 0.01, falloff: 2 }
    const film = cameraFrame3D(
      { film: { fog, toneMap: 'none', manualEV100: referenceEV } },
      { hdr: true, antiAliasing: 'off' },
      4,
      4,
    )(matrix, camera.position3D).data
    const solid = (name: string, red: number) =>
      picture(owner, name, Array.from({ length: 16 }, () => [red, 0, 0, 255]).flat())
    const inputs = {
      film,
      image: solid('scene', 0),
      glow: solid('bloom', 150),
      meter: solid('meter', 255),
      depth: depthPicture(
        owner,
        Array.from({ length: 16 }, (_, index) => (index % 4 ? 1 : 0.5)),
      ),
    }
    const source = fogComposite(true)
    const { apply } = fogSample()
    const pixels = await drawScreen(
      owner,
      {
        ...source,
        build(context) {
          const scoped = { ...context, fog: apply }
          return source.build(scoped)
        },
      },
      { width: 4, height: 4 },
      { inputs, choice: { features: ['ORTHOGRAPHIC'] } },
    )
    return Array.from(pixels)
  })

export const formula = (api: Api) =>
  withOwner(api, (owner) =>
    evaluate(owner, 'fog math', rays, 3, (read) => {
      const { x, y } = read(0)
      const depth = sliceDepth(x.abs(), float(160))
      const film = { fogDensity: float(0.2), fogFalloff: float(0.6), fogColour: vec3(0) }
      const through = analytic(film, y, vec3(0, 2, 0), vec3(0, x.mul(4).add(2), 0), float(4)).w
      return [through, depth, sliceAt(depth, float(160))]
    }),
  )

export const shadow = async (api: Api) => {
  const clear = await render(api, false)
  const blocked = await render(api, true)
  return [clear.results[0]!.pixel, blocked.results[0]!.pixel]
}
export const capture = (api: Api) => render(api)
const render = (api: Api, roof?: boolean) =>
  withOwner(api, async (owner) => {
    const view = frame(160, 90)
    owner.renderer.setSize(view.width, view.height, false)
    owner.targets.resize(view.width, view.height)
    const camera = { ...view.camera, projection: { type: 'perspective' as const, fieldOfView: 70 } }
    const look = adaptLook3D({ ...lookPresets.modern, atmosphere: 'fog' }, 'medium', false)
    const fog = { ...look.air.fog, scatter: 0.8, forward: 0.4, reach: 20 }
    look.air = { ...look.air, fog }
    const lamp = lantern({ x: 0, y: 0, z: 1 }, 'none', 4800, 1.45)
    const settings = {
      splatLod: retroDefaults.splatLod,
      film: filmFromLook(look),
      sun: { direction: { x: 0.1, y: 1, z: -0.2 }, lux: 100000 },
      points: [lamp],
    }
    const meshes = [
      roomBox('plaster', { x: 0, y: 0, z: -1 }, { x: 6, y: 4, z: 0.2 }, 1),
      roomBox('plaster', { x: 0.1, y: 1, z: 0.2 }, { x: 1, y: 0.2, z: 1 }, 2),
    ]
    if (roof !== undefined) {
      settings.points = []
      settings.sun.lux = 500000
      settings.sun.direction = { x: 0, y: 1, z: 0 }
      fog.scatter = 1
      fog.forward = 0
      meshes.length = 0
      if (roof) meshes.push(roomBox('plaster', { x: 0, y: 4, z: -1 }, { x: 6, y: 0.2, z: 8 }, 3))
    }
    const passes = createLook(modernPreset).fit(owner.gpu, {
      ...qualityPresets.medium,
      volumetricFog: 'froxel',
      antiAliasing: 'off',
      bloom: 0,
      exposure: 'off',
      refraction: false,
      shadowCascades: 1,
    }).passes
    const graph = createRenderGraph3D(
      owner,
      physicalStages(owner, passes, settings, { meshes }, false, undefined, false, false, () => look),
    )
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

    const results = []
    const sizes = [
      [90, 160],
      [200, 150],
      [150, 200],
      [256, 144],
      [160, 90],
    ] as const
    for (let index = 0; index < (roof === undefined ? 22 : 1); index++) {
      if (index === 2) fog.height = 1
      if (index === 4) settings.points = []
      if (index === 7) camera.target3D = { x: 1.4, y: 0, z: 0 }
      if (index === 8) camera.target3D = { x: 0, y: 0, z: 0 }
      if (index >= 12 && index % 2 === 0) {
        const size = sizes[(index - 12) / 2]!
        owner.targets.resize(size[0], size[1])
      }
      const { width, height } = owner.targets
      view.draws.projection.set(projection(camera, [width, height], { left: 0, top: 0, right: width, bottom: height }))
      graph.run({ ...view, camera, width, height })
      // oxlint-disable-next-line no-await-in-loop -- one history per view
      const bytes = await owner.read(owner.targets.get('screen'))
      for (const rendered of _objects['_renderObjects']) {
        const { name } = rendered.material
        if (name.includes('froxel') || name.includes('height fog') || name === 'screen') {
          const { vertexShader, fragmentShader } = rendered.getNodeBuilderState()
          shaders.set('fog ' + name, [vertexShader, fragmentShader])
        }
      }
      const screen = owner.targets.get('screen').description
      const centre = 4 * (Math.floor(screen.height / 2) * screen.width + Math.floor(screen.width / 2))
      const dispatches = graph.trace().find((row) => row.node === 'atmosphere')?.passes ?? 0
      results.push({
        width,
        height,
        passes: dispatches,
        memory: memory(owner),
        pixel: Array.from(bytes.slice(centre, centre + 4)),
        // oxlint-disable-next-line no-await-in-loop -- record the presented pixels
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

    return { results, lines: lines.filter((line) => line.includes('fog')) }
  })
